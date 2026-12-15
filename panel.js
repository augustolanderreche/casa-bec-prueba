let search='',kind='',categoryAdmin='',dirty=false
function panel(){
 document.title='Administrar · Casa Bec'
 app.innerHTML=`<div id="panel"><header><a href="#tienda">${logo}</a><span>Administración</span><a class="outline" href="#tienda">Ver tienda ${icon('arrow')}</a></header>
 <main><div class="heading"><h1>Mis productos</h1><button class="main" data-a="new">${icon('plus')} Nuevo producto</button></div>
 <p>Los cambios y las fotos de prueba quedan solo en este navegador. Podés verlos en la tienda sin afectar Tiendanube.</p>
 <section class="hero-admin"><div class="hero-admin-head"><div><small>DISEÑO DE LA TIENDA</small><h2>Portada y conjuntos</h2><p>Cambiá las imágenes principales y elegí qué productos aparecen en cada selección.</p></div><button data-a="hero-new" class="outline" ${motor.portadas(data).length>=6?'disabled':''}>${icon('plus')} Agregar portada</button></div>
 <div class="hero-admin-grid">${motor.portadas(data).map((h,i,all)=>`<article class="hero-admin-card"><button class="hero-admin-preview" data-a="hero-edit" data-id="${esc(h.id)}"><img src="${esc(photo(h.photo))}" alt=""><span><small>Portada ${i+1}</small><strong>${esc(h.title)} ${esc(h.subtitle)}</strong><small>${h.products.filter(id=>item(id)&&!item(id).hidden).length} productos visibles · Editar</small></span></button><div class="hero-admin-actions"><button data-a="hero-up" data-id="${esc(h.id)}" class="ib" aria-label="Mover portada hacia atrás" ${i===0?'disabled':''}>${icon('left')}</button><button data-a="hero-down" data-id="${esc(h.id)}" class="ib" aria-label="Mover portada hacia adelante" ${i===all.length-1?'disabled':''}>${icon('arrow')}</button><button data-a="hero-delete" data-id="${esc(h.id)}" class="danger-text" ${all.length===1?'disabled':''}>Eliminar</button></div></article>`).join('')}</div></section>
 <div class="adminTools"><button data-a="prices" class="outline">Cambiar varios precios</button><button data-a="discount" class="outline">Transferencia · ${data.discount}% OFF</button><button data-a="undo" class="text" ${data.undo?'':'disabled'}>${icon('undo')} Deshacer último cambio</button></div>
 <section class="inventory"><div class="filters"><input id="find" type="search" aria-label="Buscar producto" placeholder="Buscar por nombre o medida" value="${esc(search)}"><select id="group" aria-label="Categoría"><option value="">Todas las categorías</option>${options(cats(),categoryAdmin)}</select><select id="kind" aria-label="Estado"><option value="">Todos los estados</option><option value="low">Quedan 1 o 2 unidades</option><option value="out">Con opciones agotadas</option><option value="hide">Ocultos</option><option value="star">Destacados</option><option value="ask">Con precio a consultar</option></select></div>
 <div id="items"></div></section></main></div>`
 $('#kind').value=kind
 $('#kind').onchange=e=>{kind=e.target.value;list()}
 $('#group').onchange=e=>{categoryAdmin=e.target.value;list()}
 $('#find').oninput=e=>{search=e.target.value;list()}
 list()
}
function list(){
 const ps=data.products.filter(p=>(!categoryAdmin||categoryAdmin===p.cat)&&norm([p.name,p.cat,...p.variants.map(v=>v.label)].join(' ')).includes(norm(search))&&(!kind||{low:low(p),out:p.variants.some(v=>!disponible(v)),star:p.featured,hide:p.hidden,ask:p.variants.some(consulta)}[kind]))
 $('#items').innerHTML=`<p role="status">${ps.length} de ${data.products.length} productos</p>`+ps.map(p=>{
   const z=p.variants.filter(v=>!disponible(v)).length
   return `<div class="inventory-row"><button class="entry" data-a="edit" data-id="${p.id}"><img src="${photo(p.photos[0])}" loading="lazy" alt=""><span><b>${esc(p.name)}</b>${p.featured?' ✦':''}<small>${esc(p.cat)} · ${p.variants.length===1?'1 opción':p.variants.length+' opciones'}</small></span><span>${price(p)}</span><span class="${z||p.hidden?'warn':'ok'}">${p.hidden?'Oculto':!stock(p)?'Agotado':z?z+' sin stock':'Disponible'}</span><span>${icon('edit')} Editar</span></button><button class="danger-text inventory-delete" data-a="delete" data-id="${p.id}" aria-label="Eliminar ${esc(p.name)}">Eliminar</button></div>`
 }).join('')+(!ps.length?'<p>No hay coincidencias. <button data-a="reset" class="text">Limpiar filtros</button></p>':'')
}
function reset(){kind=categoryAdmin=search='';panel()}
async function save(change,b,success){
 b.disabled=true
 try{
   const fresh=await api('guardar',{...change,rev:data.rev})
   data=fresh;dirty=false;modal.close()
   if(change.action==='save'||change.action==='undo')reset()
   else panel()
   note(success)
 }catch(e){note(e.name==='QuotaExceededError'?'Se llenó el espacio del navegador. Usá una foto más chica.':e.message);b.disabled=false}
}
const uid=()=>crypto.randomUUID()
function deleteProduct(id){
 const p=item(id);if(!p)return
 const count=motor.portadas(data).filter(h=>h.products.includes(id)).length
 openBox('Eliminar producto',`<div class="delete-preview"><img src="${esc(photo(p.photos[0]))}" alt=""><div><h3>${esc(p.name)}</h3><small>${esc(p.cat)}</small></div></div><p>Se eliminará del catálogo y de la tienda, incluidas sus opciones de precio y stock.${count?` También se quitará de ${count} conjunto(s) de la portada.`:''}</p><p>Si querés conservarlo para otra temporada, podés ocultarlo en lugar de eliminarlo. Podés deshacer la eliminación mientras sea el último cambio.</p><div class="save"><button id="confirm-delete" class="main danger-main">Sí, eliminar producto</button><button class="text" data-do="close">Cancelar</button></div>`)
 $('#confirm-delete').onclick=e=>save({action:'delete',id},e.currentTarget,'Producto eliminado del catálogo de prueba.')
}
function heroChange(id,action,b){
 const slides=structuredClone(motor.portadas(data)),i=slides.findIndex(h=>h.id===id)
 if(i<0)return
 if(action==='delete'){
   if(slides.length===1)return
   openBox('Eliminar portada',`<p>Se quitará la portada <strong>${esc(slides[i].title)} ${esc(slides[i].subtitle)}</strong> y su selección. Los productos seguirán en el catálogo.</p><div class="save"><button id="confirm-hero-delete" class="main danger-main">Sí, eliminar portada</button><button data-do="close" class="text">Cancelar</button></div>`)
   slides.splice(i,1)
   $('#confirm-hero-delete').onclick=e=>save({action:'hero',slides},e.currentTarget,'Portada eliminada.')
 }else{
   const j=i+(action==='up'?-1:1);if(j<0||j>=slides.length)return
   ;[slides[i],slides[j]]=[slides[j],slides[i]]
   save({action:'hero',slides},b,'Orden de portadas actualizado.')
 }
}
function heroEditor(id){
 const slides=structuredClone(motor.portadas(data)),i=slides.findIndex(h=>h.id===id)
 if(id&&i<0||!id&&slides.length>=6)return
 const h=i>=0?slides[i]:{id:uid(),title:'',subtitle:'',cat:'',photo:null,alt:'',products:[]}
 let currentPhoto=h.photo,reading=0
 const categories=[...new Set([...cats(),h.cat])].filter(Boolean)
 const products=[...data.products].sort((a,b)=>a.name.localeCompare(b.name,'es'))
 openBox(id?'Editar portada':'Nueva portada',`<form id="hero-editor"><div class="hero-photo"><img id="hero-preview" alt="Vista previa de portada" ${currentPhoto==null?'hidden':`src="${esc(photo(currentPhoto))}"`}><label>Foto del conjunto<input id="hero-upload" type="file" accept="image/jpeg,image/webp,image/png"><small>JPG, PNG o WebP de hasta 4 MB. Preferentemente horizontal.</small></label></div>
 <label>Título principal<input name="title" required maxlength="70" value="${esc(h.title)}" placeholder="La mesa"></label><label>Segunda línea (opcional)<input name="subtitle" maxlength="70" value="${esc(h.subtitle)}" placeholder="está servida"></label><label>Descripción de la foto (opcional)<input name="alt" maxlength="160" value="${esc(h.alt)}" placeholder="Mesa con mantel y servilletas"></label><label>Botón de la portada<select name="cat"><option value="">Ver todos los productos</option>${categories.map(c=>`<option value="${esc(c)}" ${h.cat===c?'selected':''}>Ver ${esc(c.toLowerCase())}</option>`).join('')}</select></label>
 <h3>Productos del conjunto</h3><p>Marcá las piezas que aparecen en la foto. Los clientes podrán abrirlas desde «Ver selección»; las ocultas no se mostrarán en la tienda.</p><label>Buscar productos<input type="search" id="hero-find" placeholder="Nombre o categoría"></label><small id="hero-selected" role="status"></small><div class="hero-choices">${products.map(p=>`<label class="hero-choice" data-search="${esc(norm(p.name+' '+p.cat))}"><input type="checkbox" name="product" value="${esc(p.id)}" ${h.products.includes(p.id)?'checked':''}><img src="${esc(photo(p.photos[0]))}" loading="lazy" alt=""><span>${esc(p.name)}<small>${esc(p.cat)}${p.hidden?' · Oculto':''}</small></span></label>`).join('')}</div><p id="hero-no-results" hidden>No encontramos productos.</p><div class="save"><button type="submit" class="main">Guardar portada</button><button type="button" class="text" data-do="close">Cancelar</button></div></form>`,'edit')
 const form=$('#hero-editor'),upload=$('#hero-upload'),submit=form.querySelector('[type=submit]')
 const updateCount=()=>{form.querySelector('#hero-selected').textContent=form.querySelectorAll('[name=product]:checked').length+' productos seleccionados'}
 updateCount()
 form.oninput=e=>{if(e.target.id!=='hero-find')dirty=true;updateCount()}
 form.querySelector('#hero-find').oninput=e=>{
   const q=norm(e.target.value);let matches=0
   form.querySelectorAll('.hero-choice').forEach(el=>{el.hidden=!el.dataset.search.includes(q);if(!el.hidden)matches++})
   form.querySelector('#hero-no-results').hidden=matches>0
 }
 upload.onchange=()=>{
   const f=upload.files[0],token=++reading
   submit.disabled=false
   if(!f)return
   if(!['image/jpeg','image/png','image/webp'].includes(f.type)||f.size>4*1024*1024){upload.value='';return note('Usá una foto JPG, PNG o WebP de hasta 4 MB.')}
   const reader=new FileReader();submit.disabled=true
   const active=()=>form.isConnected&&reading===token
   reader.onload=async()=>{
     const image=new Image();image.src=reader.result
     try{await image.decode();if(active()){currentPhoto=reader.result;const preview=form.querySelector('#hero-preview');preview.src=currentPhoto;preview.hidden=false;dirty=true}}
     catch{if(active()){upload.value='';note('No pudimos leer la imagen. Probá con otra.')}}
     finally{if(active())submit.disabled=false}
   }
   reader.onerror=()=>{if(active()){upload.value='';submit.disabled=false;note('No se pudo leer la foto.')}}
   reader.readAsDataURL(f)
 }
 form.onsubmit=e=>{
   e.preventDefault();if(submit.disabled)return
   if(currentPhoto==null)return note('Elegí una foto de portada.')
   const d=new FormData(form),title=d.get('title').trim(),subtitle=d.get('subtitle').trim()
   const selected=d.getAll('product'),chosen=[...h.products.filter(id=>selected.includes(id)),...selected.filter(id=>!h.products.includes(id))]
   const next={id:h.id,title,subtitle,cat:d.get('cat'),alt:d.get('alt').trim()||[title,subtitle].filter(Boolean).join(' '),photo:currentPhoto,products:chosen}
   if(i>=0)slides[i]=next;else slides.push(next)
   save({action:'hero',slides},submit,'Portada guardada. Ya podés verla en la tienda de prueba.')
 }
}
function editor(id){
 const p=id?structuredClone(item(id)):{id:uid(),name:'',cat:categoryAdmin||'Manteles',photos:[],variants:[{id:uid(),label:'Única',price:null,stock:1}]}
 const variant=(v,i)=>`<fieldset data-key="${v.id}"><div class="varname"><label>Medida, color o modelo<input name="label" required maxlength="160" value="${esc(v.label)}"></label>${btn('del','Quitar opción','close')}</div><div class="duo"><label>Precio en pesos<input type="number" inputmode="decimal" min="0.01" max="10000000000" step=".01" name="price" placeholder="Consultar" value="${v.price?v.price/100:''}"></label><label>Unidades disponibles<input name="stock" type="number" inputmode="numeric" min="0" max="999999" placeholder="Sin límite" value="${v.stock??''}"></label></div></fieldset>`
 openBox(id?'Editar producto':'Nuevo producto',`<form id="editor">
 <div class="upload"><img alt="Portada" ${p.photos.length?'src="'+photo(p.photos[0])+'"':'hidden'}><label>Foto de portada<input type="file" accept="image/jpeg,image/webp,image/png" id="upload"><small>JPG, PNG o WebP de hasta 4 MB</small></label></div>
 <label>Nombre del producto<input name="title" required maxlength="110" value="${esc(p.name)}" placeholder="Ej. Mantel de lino"></label>
 <details ${id?'':'open'}><summary>Categoría, descripción y visibilidad</summary>
 <label>Categoría<input name="category" list="categories" required maxlength="70" value="${esc(p.cat)}"><datalist id="categories">${options(cats())}</datalist></label>
 <label>Descripción <small>(opcional)</small><textarea name="desc" maxlength="2000" rows="2">${esc(p.description)}</textarea></label>
 <label><input type="checkbox" name="visible" ${p.hidden?'':'checked'}> Mostrar en la tienda</label>
 <label><input type="checkbox" name="featured" ${p.featured?'checked':''}> Destacar en la portada</label>
 </details><h3>Precio y stock</h3><p>Con 0 unidades se muestra «Agotado». Sin cantidad, se vende sin límite. Si falta el precio o es a medida, se consulta por WhatsApp.</p>
 <div id="vars">${p.variants.map(variant).join('')}</div>
 <button type="button" class="text" id="another">${icon('plus')} Agregar otra opción</button>
 <div class="save"><button class="main" type="submit">Guardar cambios</button><button class="text" type="button" data-do="close">Cancelar</button></div></form>`,'edit')
 const form=$('#editor')
 form.oninput=()=>dirty=true
 const fileInput=$('#upload')
 fileInput.onchange=()=>{
   const f=fileInput.files[0];if(!f)return
   if(!['image/jpeg','image/png','image/webp'].includes(f.type)||f.size>4*1024*1024){fileInput.value='';return note('Usá una foto JPG, PNG o WebP de hasta 4 MB.')}
   const reader=new FileReader()
   const submit=form.querySelector('[type=submit]')
   submit.disabled=true
   reader.onload=async()=>{
     const image=new Image();image.src=reader.result
     try{await image.decode();const img=form.querySelector('img');img.src=reader.result;img.hidden=false}
     catch{note('No pudimos leer la imagen. Probá con otra.');fileInput.value=''}
     submit.disabled=false
   }
   reader.onerror=()=>{submit.disabled=false;note('No se pudo leer la foto.')}
   reader.readAsDataURL(f)
 }
 const controls=()=>{form.querySelectorAll('[data-do=del]').forEach(b=>{b.type='button';b.disabled=$('#vars').children.length===1;b.onclick=()=>{dirty=true;b.closest('fieldset').remove();controls()}})}
 controls()
 $('#another').onclick=()=>{
   $('#vars').insertAdjacentHTML('beforeend',variant({id:uid(),label:'',stock:1}))
   dirty=true;controls();$('#vars fieldset:last-child input').focus()
 }
 form.onsubmit=e=>{
   e.preventDefault()
   const d=new FormData(form),next=structuredClone(p)
   if(!p.photos.length&&!fileInput.files.length)return note('Elegí una foto de portada.')
   Object.assign(next,{name:d.get('title').trim(),cat:d.get('category').trim(),description:d.get('desc').trim(),hidden:!d.has('visible'),featured:d.has('featured')})
   if(fileInput.files.length)next.photos=[form.querySelector('img').src,...p.photos.filter(n=>typeof n==='number')]
   next.variants=[...form.querySelectorAll('fieldset')].map(el=>{
     const id=el.dataset.key,old=p.variants.find(v=>v.id===id)
     const val=n=>el.querySelector('[name='+n+']').value.trim()
     return {id,label:val('label'),price:val('price')?Math.round(Number(val('price'))*100):null,stock:val('stock')===''?null:Number(val('stock')),pic:old&&old.pic!==p.photos[0]?old.pic:next.photos[0]}
   })
   save({action:'save',product:next},e.submitter,'Producto guardado. Ya podés verlo en la tienda de prueba.')
 }
}
function pricing(){
 openBox('Cambiar varios precios',`<form id="bulk"><label>¿Qué productos querés actualizar?<select name="group"><option value="">Todo el catálogo</option>${options(cats(),categoryAdmin)}</select></label><label>Aumento o rebaja en porcentaje<input type="number" name="percent" step=".01" min="-90" max="300" required placeholder="10 o −10"></label><p>Usá un valor negativo para una rebaja. Los productos a consultar conservan su precio.</p><button class="main">Revisar cambios</button><div id="preview"></div></form>`)
 const f=$('#bulk')
 f.oninput=()=>$('#preview').innerHTML=''
 f.onsubmit=e=>{
   e.preventDefault()
   const change={action:'prices',cat:f.elements.group.value,percent:Number(f.elements.percent.value)}
   try{
     const result=motor.aplicar({data},{...change,rev:data.rev})
     const rows=[]
     result.data.products.forEach((p,i)=>p.variants.forEach((v,j)=>{
        const old=data.products[i].variants[j]
        if(old.price!==v.price)rows.push(`<p>${esc(p.name)} · ${esc(v.label)}<br>${money(old.price)} → <b>${money(v.price)}</b></p>`)
     }))
     $('#preview').innerHTML=rows.length?`<h3>${rows.length} precios por cambiar</h3><div>${rows.join('')}</div><button type="button" class="main" id="apply">Confirmar ${rows.length} cambios</button>`:'<p>No hay cambios para aplicar.</p>'
     if(rows.length)$('#apply').onclick=e=>save(change,e.currentTarget,'Se actualizaron los precios.')
     $('#preview').scrollIntoView({block:'nearest'})
   }catch(err){note(err.message)}
 }
}
function discard(e){
 if(dirty&&modal.open&&!confirm('¿Cerrar sin guardar los cambios?')){e.preventDefault();e.stopImmediatePropagation()}
}
modal.addEventListener('cancel',discard)
modal.addEventListener('close',()=>dirty=false)
modal.addEventListener('click',e=>{if(e.target.closest('[data-do="close"]')||e.target===modal&&e.clientX<modal.getBoundingClientRect().left)discard(e)},true)
window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=''}})
app.addEventListener('click',e=>{
 const b=e.target.closest('[data-a]');if(!b)return
 switch(b.dataset.a){
  case 'reset':reset();break
  case 'new':case 'edit':editor(b.dataset.id);break
  case 'delete':deleteProduct(b.dataset.id);break
  case 'hero-new':case 'hero-edit':heroEditor(b.dataset.id);break
  case 'hero-up':case 'hero-down':case 'hero-delete':heroChange(b.dataset.id,b.dataset.a.slice(5),b);break
  case 'prices':pricing();break
  case 'undo':
    openBox('Deshacer último cambio','<p>Se recuperará el estado anterior al último guardado, incluidos los productos, precios, cantidades y portadas.</p><button id="restore" class="main">Sí, deshacer</button>')
    $('#restore').onclick=e=>save({action:'undo'},e.currentTarget,'Se recuperó la versión anterior.');break
  case 'discount':
    openBox('Descuento por transferencia',`<form id="dto"><label>Porcentaje de descuento<input type="number" name="pct" value="${data.discount}" min="0" max="90" required></label><p>Usá 0 para desactivar la promoción.</p><button class="main">Guardar descuento</button></form>`)
    $('#dto').onsubmit=e=>{e.preventDefault();save({action:'discount',value:Number($('#dto input').value)},e.submitter,'Descuento actualizado.')};break
 }
})

