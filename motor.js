// Los importes se guardan en centavos. Una cantidad vacía indica venta sin límite fijo.
const motor = (() => {
 const consulta = v => !v.price || /a medida/i.test(v.label)
 const disponible = v => v.stock === null || v.stock > 0
 const asegurar = (ok, msj) => {if (!ok) throw Error(msj)}
 const defaultHero=[
   {id:'hero-1',title:'La mesa',subtitle:'está servida',cat:'Manteles',photo:0,alt:'Cerezas y copas sobre un mantel a rayas con flores',products:['385288838','385282993','385282477']},
   {id:'hero-2',title:'El placer de',subtitle:'recibir',cat:'Servilletas',photo:2,alt:'Servilleta estampada sobre un plato verde',products:['352048639','373858375','340173067']},
   {id:'hero-3',title:'Un rato',subtitle:'para vos',cat:'Almohadones',photo:165,alt:'Almohadones en el jardín',products:['335047834','334309233','334289013']}
 ]
 const portadas=data=>data.hero??defaultHero.map(h=>({...h,products:h.products.filter(id=>data.products.some(p=>p.id===id))}))
 const validPhoto=x=>Number.isInteger(x)&&x>=0&&x<=296||typeof x==='string'&&x.length<5600000&&/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(x)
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
   if(change.action==='delete'){
     asegurar(next.products.some(p=>p.id===change.id),'El producto ya no existe.')
     next.hero=structuredClone(portadas(next)).map(h=>({...h,products:h.products.filter(id=>id!==change.id)}))
     next.products=next.products.filter(p=>p.id!==change.id)
   }else if(change.action==='hero'){
     const h=change.slides
     asegurar(Array.isArray(h)&&h.length>=1&&h.length<=6,'La portada debe tener entre 1 y 6 imágenes.')
     const keys=new Set(),productIds=new Set(next.products.map(p=>p.id))
     const valid=(s,max,required=false)=>typeof s==='string'&&s.length<=max&&(!required||s.trim().length>0)
     for(const s of h){
       asegurar(s&&typeof s.id==='string'&&/^[a-zA-Z0-9_-]{1,64}$/.test(s.id)&&!keys.has(s.id),'Hay dos portadas con el mismo código.')
       keys.add(s.id)
       asegurar(valid(s.title,70,true)&&valid(s.subtitle,70)&&valid(s.cat,160)&&valid(s.alt,160,true),'Revisá los textos de la portada.')
       asegurar(validPhoto(s.photo),'Elegí una foto JPG, PNG o WebP de hasta 4 MB.')
       asegurar(Array.isArray(s.products)&&new Set(s.products).size===s.products.length&&s.products.every(id=>productIds.has(id)),'Revisá los productos del conjunto.')
     }
     next.hero=structuredClone(h)
   }else if(change.action==='discount'){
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
 return {aplicar,revisar,consulta,disponible,portadas}
})()
if(typeof module!=='undefined') module.exports=motor;
