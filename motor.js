// Los importes se guardan en centavos. Una cantidad vacía indica venta sin límite fijo.
const motor = (() => {
 const consulta = v => !v.price || /a medida/i.test(v.label)
 const disponible = v => v.stock === null || v.stock > 0
 const asegurar = (ok, msj) => {if (!ok) throw Error(msj)}
 function revisar(data,items) {
   const lines=[], ids=new Set()
   let total=0
   for(const [id,n] of Object.entries(items)){
     const p=data.products.find(p=>!p.hidden && p.variants.some(v=>v.id===id))
     const v=p?.variants.find(v=>v.id===id)
     asegurar(v && !consulta(v) && Number.isSafeInteger(n) && n>0 && n<=999 && (v.stock===null || n<=v.stock),'Cambió la disponibilidad. Revisá las cantidades de tu bolsa.')
     total+=v.price*n
     lines.push([p.name,v.label,n,v.price,v.id])
   }
   asegurar(lines.length && Number.isSafeInteger(total),'Revisá tu bolsa antes de continuar.')
   return {total,transfer:Math.round(total*(100-data.discount)/100),lines}
 }
 function aplicar(state,change) {
   const {data,prev}=state
   asegurar(change.rev===data.rev,'Hay cambios en otra ventana. Actualizá la página antes de seguir.')
   if(change.action==='undo'){
     asegurar(prev,'No hay un cambio para deshacer.')
     return {data:{...prev,rev:data.rev+1},prev:null}
   }
   let next=structuredClone(data)
   if(change.action==='discount'){
     asegurar(Number.isInteger(change.value)&&change.value>=0&&change.value<=90,'Usá un porcentaje entero entre 0 y 90.')
     next.discount=change.value
   }else if(change.action==='prices'){
     const n=change.percent
     asegurar(Number.isFinite(n)&&n!==0&&n>=-90&&n<=300,'Indicá una variación entre −90% y 300%.')
     for(const p of next.products) if(!change.cat||p.cat===change.cat)
       for(const v of p.variants) if(!consulta(v)) v.price=Math.round(v.price*(100+n)/100)
   }else if(change.action==='save'){
     const p=change.product
     const index=next.products.findIndex(k=>k.id===p.id)
     const old=next.products[index]
     const valid=text=>typeof text==='string' && text.trim().length>0 && text.length<=160
     asegurar(valid(p.name)&&valid(p.cat)&&p.variants.length>0,'Completá el nombre, la categoría y al menos una opción.')
     asegurar(!p.description || (typeof p.description==='string' && p.description.length<2001),'Acortá la descripción a 2000 caracteres.')
     asegurar(p.photos.length>0 && p.photos.every(x=>Number.isInteger(x)&&x>=0&&x<=296||typeof x==='string'&&x.length<5600000&&/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(x)),'Revisá las fotos. Usá JPG, WebP o PNG de hasta 4 MB.')
     const labels=new Set()
     for(const v of p.variants){
       asegurar(valid(v.label) && !labels.has(v.label.trim().toLowerCase()),'Cada opción debe tener un nombre diferente.')
       labels.add(v.label.trim().toLowerCase())
       asegurar(v.stock===null || Number.isInteger(v.stock)&&v.stock>=0&&v.stock<=999999,'Revisá las cantidades.')
       asegurar(p.photos.includes(v.pic),'Falta la foto de una opción.')
     }
     p.href=old?.href||''
     if(old) next.products[index]=p
     else next.products.unshift(p)
   }else throw Error('No se pudo aplicar el cambio.')
   const ids=new Set()
   for(const p of next.products) for(const item of [p,...p.variants]){
     asegurar(/^[a-zA-Z0-9_-]{1,64}$/.test(item.id)&&!ids.has(item.id),'Hay dos códigos iguales.')
     ids.add(item.id)
     if(item!==p) asegurar(item.price===null||Number.isSafeInteger(item.price)&&item.price>0&&item.price<=1e12,'Ingresá un precio válido o dejalo vacío para consultas.')
   }
   next.rev++
   return {data:next,prev:data}
 }
 return {aplicar,revisar,consulta,disponible}
})()
if(typeof module!=='undefined') module.exports=motor;
