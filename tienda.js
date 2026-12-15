'use strict'
const $=s=>document.querySelector(s),app=$('#app'),modal=$('dialog')
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const norm=s=>s.normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase().trim()
const money=n=>n==null?'Consultar':new Intl.NumberFormat('es-AR',{style:'currency',currency:'ARS',minimumFractionDigits:n%100?2:0}).format(n/100)
const photo=n=>typeof n==='number'?'fotos/'+n+'.webp':n
const paths={
 menu:'M2 6h20M2 12h20M2 18h20',search:'M16.5 16.5 22 22 M18.5 10.5a8 8 0 1 1-16 0 8 8 0 1 1 16 0',
 heart:'M12 21 3.4 12.3C-2.7 5.1 6.6-1 12 6.1 17.4-1 26.7 5.1 20.6 12.3Z',
 bag:'M4 7h16l1 15H3L4 7ZM8 9V6a4 4 0 1 1 8 0v3',
 arrow:'M2 12h20m-7-7 7 7-7 7',left:'M22 12H2m7-7-7 7 7 7',down:'m5 9 7 7 7-7',
 close:'m5 5 14 14M19 5 5 19',plus:'M4 12h16M12 4v16',minus:'M4 12h16',
 truck:'M2 17V5h12v12H8m6-9h4l4 5v4h-2m-6 0h2M8 17a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0m13 0a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0',
 edit:'m4 16 13-13 4 4-13 13-5 1zM14 6l4 4',undo:'M10 4 3 11l7 7M3 11h11q7 0 7 8'
}
const icon=k=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[k]}"/></svg>`
const logo=`<img class="logo" width="480" height="101" src="fotos/logo.webp" alt="Casa Bec">`
const cherry=`<svg class="cherry" viewBox="0 0 88 70" aria-hidden="true">
<path d="M23 43Q39 35 53 6M24 44Q42 33 53 6Q46 26 55 44M53 6Q49 29 57 43M49 14C33 4 18 14 6 24Q18 20 23 22Q39 25 49 14ZM48 14Q26 14 9 23M20 19l11-6m-5 5 9 2M49 15Q65 9 77 28Q58 30 49 15Zm1 0 22 11M24 42C10 34 4 54 17 62C35 72 47 43 31 42Q28 41 24 42ZM56 43C46 36 39 48 43 57C48 70 66 70 70 56Q74 40 56 43ZM18 45q-6 4-3 10m33-8q-4 4 0 10M20 43q3 3 7 1m25 0q5 3 9 0M52 8l2-5 2 1-2 5"/></svg>`
const btn=(name,title,ic,x='')=>`<button data-do="${name}" aria-label="${esc(title)}" class="ib ${x}">${icon(ic)}</button>`
const {consulta,disponible}=motor
const file=true
const read=(k,d)=>{try{return JSON.parse(localStorage.getItem('bec-'+k))??d}catch{return d}}
const write=(k,v)=>localStorage.setItem('bec-'+k,JSON.stringify(v))
let data,bag=read('bag',{}),likes=read('likes',[]),timer,slide=0
const publicList=()=>data.products.filter(p=>!p.hidden)
const cats=()=>[...new Set(data.products.map(p=>p.cat))].sort((a,b)=>a.localeCompare(b,'es'))
const item=id=>data.products.find(p=>p.id===id)
const wa=msg=>msg
const link=(url,text,cl='text')=>text.includes('WhatsApp')&&cl?'<'+'button class="'+cl+'" data-do="demo">Simular consulta</button>':''
const stock=p=>p.variants.some(disponible)
const low=p=>p.variants.some(v=>v.stock>0&&v.stock<=2)
function price(p){
 const vs=p.variants.filter(v=>!consulta(v)&&(!stock(p)||disponible(v))).map(v=>v.price)
 return vs.length?(new Set(vs).size>1?'Desde ':'')+money(Math.min(...vs)):'Consultar'
}
function note(s){
 clearTimeout(timer)
 const n=$('#notice')
 if(modal.open) modal.append(n)
 n.textContent=s;n.className='show'
 timer=setTimeout(()=>{n.className='';document.body.append(n)},3800)
}
modal.addEventListener('close',()=>{if(modal.querySelector('#notice'))document.body.append($('#notice'))})
// Un único registro por proyecto. Leer la revisión y escribir en la misma transacción
// evita que dos pestañas se pisen y permite guardar fotos sin el límite de localStorage.
function localAPI(path,input){
 return new Promise((resolve,reject)=>{
   const req=indexedDB.open('casa-bec',1)
   req.onupgradeneeded=()=>req.result.createObjectStore('catalogo')
   req.onerror=()=>reject(req.error)
   req.onsuccess=()=>{
     const db=req.result
     const tx=db.transaction('catalogo',path==='guardar'?'readwrite':'readonly')
     const store=tx.objectStore('catalogo'),key='prueba-movil'
     const get=store.get(key)
     let result
     tx.oncomplete=()=>{db.close();resolve(result)}
     tx.onabort=()=>{db.close();reject(tx.error)}
     get.onsuccess=()=>{
       try{
         const state=get.result||{data:inicial,prev:null}
         if(path==='revisar'){result=motor.revisar(state.data,input);return}
         const saved=input?motor.aplicar(state,input):state
         if(input)store.put(saved,key)
         result={...saved.data,undo:!!saved.prev}
       }catch(err){reject(err);tx.abort()}
     }
   }
 })
}
async function api(path,input){
 return localAPI(path,input)
}
const category=(c,label)=>`<button data-do="cat:${esc(c)}">${esc(label||c)}</button>`
// Las transiciones nunca controlan cuándo se puede comprar, navegar o cerrar.
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
const precise=matchMedia('(hover: hover) and (pointer: fine)')
const playing=new Map()
function motion(el,frames,duration,delay=0){
 if(!el||reduced.matches||!el.animate||!document.body.classList.contains('store'))return
 playing.get(el)?.cancel()
 const a=el.animate(frames,{duration,delay,fill:'backwards',easing:'cubic-bezier(.23,1,.32,1)'})
 playing.set(el,a)
 const done=()=>{if(playing.get(el)===a)playing.delete(el)}
 a.oncancel=a.onfinish=done
}
function lift(el,delay=0){
 motion(el,[{opacity:0,transform:'translateY(14px)'},{opacity:1,transform:'none'}],420,delay)
}
function pulse(el){
 motion(el,[{transform:'scale(.94)'},{transform:'scale(1.17)',offset:.45},{transform:'scale(1)'}],280)
}
const reveals='IntersectionObserver' in window?new IntersectionObserver(entries=>{
 let i=0
 for(const entry of entries)if(entry.isIntersecting){
   reveals.unobserve(entry.target)
   if(entry.target.contains(document.activeElement))continue
   const delay=Math.min(4,i++)*45
   // En pantallas táctiles la zona que recibe el toque se mantiene inmóvil.
   if(!precise.matches&&entry.target.querySelector('.pic')){
     const img=entry.target.querySelector('.pic img')
     motion(img,[{opacity:.25,transform:'scale(1.045)'},{opacity:1,transform:'none'}],420,delay)
   }else lift(entry.target,delay)
 }
},{threshold:.03}):null
function revealAll(selector){
 if(!reduced.matches)document.querySelectorAll(selector).forEach(el=>reveals?.observe(el))
}
reduced.addEventListener('change',()=>{
 if(reduced.matches){reveals?.disconnect();for(const a of playing.values())a.cancel()}
})
// Mantener la foto visible mientras se decodifica la siguiente. Un gesto nuevo
// invalida los pedidos anteriores, incluso si la descarga termina fuera de orden.
const pending=new WeakMap()
async function exchange(box,n,alt,direction=1){
 const src=photo(n)
 const old=box.querySelector('img')
 const next=new Image()
 next.className='loaded'
 pending.set(box,next)
 if(old?.getAttribute('src')===src)return
 next.alt=alt
 next.src=src
 if(old){
   try{await next.decode()}catch{if(box.isConnected&&pending.get(box)===next)note('No se pudo cargar la foto.');return}
   if(!box.isConnected||pending.get(box)!==next)return
 }
 box.prepend(next)
 if(!old)return
 box.querySelectorAll('img').forEach(img=>{if(img!==old&&img!==next)img.remove()})
 old.classList.add('previous')
 old.setAttribute('aria-hidden','true')
 playing.get(old)?.cancel()
 const hero=box.classList.contains('portada')
 const duration=hero?540:270
 motion(next,[{transform:'translateX('+(direction*1.5)+'%) scale(1.055)'},{transform:'none'}],duration)
 if(reduced.matches||!old.animate){old.remove();return}
 motion(old,[{opacity:1},{opacity:0}],duration)
 playing.get(old)?.finished.then(()=>old.remove(),()=>old.remove())
}
function swipe(el,action){
 let start
 el.addEventListener('touchstart',e=>{
   start=e.touches.length===1&&!e.target.closest('button')?e.touches[0]:null
 },{passive:true})
 el.addEventListener('touchcancel',()=>{start=null})
 el.addEventListener('touchend',e=>{
   if(!start)return
   const end=e.changedTouches[0],dx=end.clientX-start.clientX,dy=end.clientY-start.clientY
   start=null
   if(Math.abs(dx)>45&&Math.abs(dx)>Math.abs(dy)*1.6)action(dx<0?1:-1)
 },{passive:true})
}
function openBox(title,body,cl=''){
 if(modal.querySelector('#notice'))document.body.append($('#notice'))
 const same=modal.open,wasWide=modal.classList.contains('wide')
 modal.className=cl
 modal.innerHTML=`<div class="bar"><h2 id="titulo">${esc(title)}</h2>${btn('close','Cerrar','close')}</div>${body}`
 if(!same)modal.showModal()
 modal.scrollTop=0
 if(same)modal.querySelector('.ib')?.focus({preventScroll:true})
 if(same&&wasWide!==modal.classList.contains('wide')){
   motion(modal,[{opacity:.45,transform:wasWide?'translateX(14%)':'translateY(12px) scale(.98)'},{opacity:1,transform:'none'}],280)
 }
}
modal.addEventListener('click',e=>{
 if(e.target!==modal)return
 const r=modal.getBoundingClientRect()
 if(e.clientX<r.left||document.body.classList.contains('store')&&(e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))modal.close()
})
const sections=[['Manteles',21],['Servilletas',47],['Almohadones',90],['Repasadores',117],['Edredones',181]]
const heroSlides=()=>motor.portadas(data)
const heroProducts=h=>h.products.map(id=>item(id)).filter(p=>p&&!p.hidden)
const heroCategory=h=>publicList().some(p=>p.cat===h.cat)?h.cat:''
const heroButton=c=>`Ver ${c?esc(c.toLowerCase()):'productos'} ${icon('arrow')}`
const heroTitle=h=>`${esc(h.title)}${h.subtitle?`<br><i>${esc(h.subtitle)}</i>`:''}`
const heroNumber=n=>String(n).padStart(2,'0')
function feature(){
 const views=heroSlides()
 slide=Math.max(0,Math.min(slide,views.length-1))
 const h=views[slide],c=heroCategory(h)
 $('#hero').innerHTML=`<div class="portada"><img src="${esc(photo(h.photo))}" alt="${esc(h.alt)}" fetchpriority="high"><button data-do="look" class="look" ${heroProducts(h).length?'':'hidden'}>${icon('plus')} Ver selección</button></div>
 <div class="pano"><div>${cherry}<h1>${heroTitle(h)}</h1>
 <button class="main" data-do="cat:${esc(c)}">${heroButton(c)}</button></div>
 <div class="pager" ${views.length===1?'hidden':''}>${btn('prev','Portada anterior','left')}<span>${heroNumber(slide+1)}</span><div>${views.map((v,i)=>`<button data-do="slide:${i}" aria-label="Portada ${i+1}" class="${slide===i?'on':''}" aria-current="${slide===i}"></button>`).join('')}</div>${heroNumber(views.length)} ${btn('next','Portada siguiente','arrow')}</div></div>`
 if(views.length>1)swipe($('.portada'),dir=>changeSlide(slide+dir,dir))
}
function changeSlide(index,dir){
 const views=heroSlides(),next=(index+views.length)%views.length
 if(next===slide)return
 slide=next
 const h=views[next],c=heroCategory(h)
 exchange($('.portada'),h.photo,h.alt,dir)
 const title=$('.pano h1'),button=$('.pano .main')
 title.innerHTML=heroTitle(h)
 button.dataset.do='cat:'+c
 button.innerHTML=heroButton(c)
 $('.portada .look').hidden=!heroProducts(h).length
 $('.pager span').textContent=heroNumber(next+1)
 document.querySelectorAll('.pager div button').forEach((el,i)=>{
   el.classList.toggle('on',next===i)
   el.setAttribute('aria-current',String(next===i))
 })
 motion(title,[{opacity:0,transform:'translateX('+dir*12+'px)'},{opacity:1,transform:'none'}],360)
 motion(button,[{opacity:.65},{opacity:1}],230)
}
function productCards(){
 const products=publicList()
 const available=cats().filter(c=>products.some(p=>p.cat===c))
 return `<div class="menu-cards">${available.map(c=>{
   const first=products.find(p=>p.cat===c)
   const pic=sections.find(([name])=>name===c)?.[1]??first.photos[0]
   return `<button class="menu-card" data-do="cat:${esc(c)}"><img src="${esc(photo(pic))}" alt="" loading="lazy"><span>${esc(c)}</span>${icon('arrow')}</button>`
 }).join('')}</div><button class="menu-all" data-do="cat:">Ver todos los productos ${icon('arrow')}</button>`
}
function productMenu(open){
 const panel=$('#product-menu'),trigger=$('#products-trigger')
 if(!panel||!trigger)return
 panel.hidden=!open
 trigger.setAttribute('aria-expanded',String(open))
}
function menu(){
 openBox('Menú',`<section class="menu-catalog"><h3>Productos</h3>${productCards()}</section><section class="menu-services"><h3>Casa Bec</h3><button data-do="guide">Guía de medidas ${icon('arrow')}</button><button data-do="story">Nuestra historia ${icon('arrow')}</button><button data-do="likes">Favoritos ${icon('arrow')}</button></section>`,'mobile-menu')
}
function heart(p){
 const liked=likes.includes(p.id)
 return `<button class="ib like" data-do="like:${p.id}" aria-pressed="${liked}" aria-label="Favorito · ${esc(p.name)}">${icon('heart')}</button>`
}
function card(p){
 return `<article><button class="tile" data-do="item:${p.id}"><div class="pic"><img loading="lazy" src="${photo(p.photos[0])}" alt="${esc(p.name)}">${stock(p)?'':'<small>Agotado</small>'}</div><h3>${esc(p.name)}</h3>${price(p)}</button>${heart(p)}</article>`
}
function front(){
 reveals?.disconnect()
 document.title='Casa Bec · Textiles hechos a mano en Córdoba'
 app.innerHTML=`<div class="promo">${icon('truck')} Envíos a todo el país ${data.discount?`<span>✧</span> ${data.discount}% OFF por transferencia`:''}</div>
 <header><nav>${btn('menu','Menú','menu','mobile')}${btn('search','Buscar','search','mobile')}<button id="products-trigger" data-do="products" aria-expanded="false" aria-controls="product-menu">Productos ${icon('down')}</button><div id="product-menu" class="product-menu" hidden><div class="menu-heading"><span>Descubrí Casa Bec</span><h3>Textiles para tu hogar</h3></div>${productCards()}</div><button data-do="guide">Guía de medidas</button><button data-do="story">Nuestra historia</button></nav>
 <button data-do="home" aria-label="Casa Bec, inicio">${logo}</button>
 <div class="tools">${btn('search','Buscar','search','desktop')}${btn('likes','Favoritos','heart')}<button class="ib" data-do="bag" aria-label="Mi bolsa">${icon('bag')}<span id="count"></span></button></div></header>
 <main><div id="home"><section id="hero" aria-label="Colecciones" aria-live="polite"></section>
 <section class="space"><div class="heading"><h2>Comprá por <i>categoría</i></h2><button data-do="cat:" class="text">Ver todas ${icon('arrow')}</button></div>
 <div class="sections">${sections.map(([c,f])=>`<button data-do="cat:${c}"><div class="pic"><img src="${photo(f)}" alt=""></div>${c} ${icon('arrow')}</button>`).join('')}</div></section></div>
 <section class="space" id="catalog"></section>
 <section class="about"><img src="fotos/2.webp" loading="lazy" alt="Preparando la mesa con textiles de Casa Bec"><div>${cherry}<h2>De Córdoba <i>a tu casa</i></h2><p>Flores, hojas y colores que cambian con las estaciones. En Casa Bec confeccionamos cada pieza a mano, una por una.</p><button class="text" data-do="story">Conocé Casa Bec ${icon('arrow')}</button></div></section></main>
 <footer><div>${logo}<p>Córdoba, Argentina</p></div><div><button data-do="cat:">Productos</button><button data-do="guide">Guía de medidas</button><button data-do="story">Nuestra historia</button><button data-do="care">Cuidados</button></div><div>${link('https://instagram.com/casa_bec','Instagram','')}${link('https://wa.me/543516348080','WhatsApp','')}</div><div>${link('https://casabectextiles.mitiendanube.com/','Tienda en Tiendanube','')}<a href="#panel">Administrar</a></div></footer>`
 feature();count();catalog()
 revealAll('.sections button,.about>div')
}
const blank=()=>({mode:'home',cat:'',query:'',sort:'',only:false,limit:12,fit:null})
let filter=blank()
function go(patch={}){
 reveals?.disconnect()
 modal.close();filter={...blank(),mode:'all',...patch}
 $('#home').hidden=true;catalog();window.scrollTo(0,0)
 lift($('#catalog .heading'))
 revealAll('.grid article,.about>div')
}
function size(v){
 const m=v.label.replaceAll(',','.').match(/(\d+(?:\.\d+)?)\s*[x×]\s*(\d+(?:\.\d+)?)/i)
 return m?[+m[1],+m[2]].map(n=>Math.round(n<10?n*100:n)).sort((a,b)=>a-b):[]
}
const fits=v=>disponible(v)&&filter.fit.every((n,i)=>size(v)[i]>=n)
// El cálculo y los filtros siguen en centímetros; mostramos metros como en el catálogo.
const measureLabel=cm=>cm.map(n=>(n/100).toFixed(2)).join(' × ')+' m'
const options=(arr,v)=>arr.map(c=>`<option ${v===c?'selected':''}>${esc(c)}</option>`).join('')
function catalog(){
 const f=filter,home=f.mode==='home'
 $('#catalog').innerHTML=`<div class="heading"><h2>${home?'Elegidos de <i>Casa Bec</i>':f.mode==='likes'?'Mis favoritos':esc(f.cat||'Todos los productos')}</h2>${home?`<button class="text" data-do="cat:">Ver todo ${icon('arrow')}</button>`:`<button class="text" data-do="home">Volver al inicio</button>`}</div>
 ${home?'':`<div class="filters"><input type="search" aria-label="Buscar productos" id="q" placeholder="Buscá por nombre, tela o medida" value="${esc(f.query)}"><select id="cat" aria-label="Categoría"><option value="">Todas las categorías</option>${options(cats(),f.cat)}</select><select id="sort" aria-label="Ordenar"><option value="">Recomendados</option><option value="asc">Menor precio</option><option value="desc">Mayor precio</option></select><label><input type="checkbox" id="only" ${f.only?'checked':''}> Solo disponibles</label></div>${f.fit?`<button data-do="guide" class="text">Desde ${measureLabel(f.fit)} · Cambiar</button> <button data-do="cat:Manteles" class="text">Quitar medida</button>`:''}<p id="result" role="status"></p>`}
 <div class="grid"></div><div id="more"></div>`
 if(!home){
   $('#q').oninput=e=>{f.query=e.target.value;f.limit=12;grid()}
   $('#cat').onchange=e=>go({...f,cat:e.target.value,fit:null,limit:12})
   $('#sort').value=f.sort;$('#sort').onchange=e=>{f.sort=e.target.value;grid()}
   $('#only').onchange=e=>{f.only=e.target.checked;grid()}
 }
 grid()
 if(home)revealAll('.grid article')
}
function grid(append=false){
 const f=filter
 let ps=publicList().filter(p=>(f.mode!=='home'||p.featured)&&(f.mode!=='likes'||likes.includes(p.id))&&(!f.cat||p.cat===f.cat)&&(!f.only||stock(p))&&(!f.fit||p.variants.some(fits))&&norm([p.name,p.cat,...p.variants.map(v=>v.label)].join(' ')).includes(norm(f.query)))
 if(f.mode==='home'&&!ps.length)ps=publicList().slice(0,4)
 const val=p=>Math.min(...p.variants.filter(v=>!consulta(v)&&(!stock(p)||disponible(v))).map(v=>v.price))
 if(f.sort)ps.sort((a,b)=>(val(a)-val(b))*(f.sort==='asc'?1:-1))
 if($('#result'))$('#result').textContent=ps.length+' producto'+(ps.length===1?'':'s')
 const container=$('.grid')
 if(append){
   const start=container.childElementCount
   container.insertAdjacentHTML('beforeend',ps.slice(start,f.limit).map(card).join(''))
   revealAll('.grid article:nth-child(n+'+(start+1)+')')
 }else{
   for(const el of container.children)reveals?.unobserve(el)
   container.innerHTML=ps.slice(0,f.limit).map(card).join('')
 }
 $('#more').innerHTML=ps.length?(ps.length>f.limit?'<button class="outline" data-do="more">Ver más productos</button>':''):`<p>${f.mode==='likes'&&!likes.length?'Tocá el corazón de una pieza para guardarla acá.':'No encontramos productos con esos filtros.'}</p><button class="main" data-do="cat:">Ver todo</button>`
}
function guide(){
 openBox('Guía de manteles',`<p>Medí tu mesa rectangular o cuadrada sin el mantel. Sumamos 30 cm de caída a cada lado.</p>
 <form id="measure"><div class="duo"><label>Ancho en cm<input name="a" type="number" min="20" max="600" required placeholder="90"></label><label>Largo en cm<input name="b" type="number" min="20" max="600" required placeholder="180"></label></div><button class="main">Calcular medida</button></form><div id="answer" role="status"></div><p>¿Tenés una mesa redonda o una medida especial?</p>${link(wa('Hola Casa Bec, ¿me ayudan a elegir la medida de mi mantel?'),'Consultar por WhatsApp')}`)
 $('#measure').onsubmit=e=>{
   e.preventDefault();const a=[...new FormData(e.target).values()].map(n=>Number(n)+60).sort((a,b)=>a-b)
   $('#answer').innerHTML=`<h3>Buscá un mantel de al menos ${measureLabel(a)}.</h3><button class="text" id="fit">Ver manteles compatibles ${icon('arrow')}</button>`
   $('#fit').onclick=()=>go({cat:'Manteles',fit:a})
 }
}
function product(id){
 const p=item(id)
 if(!p||p.hidden)return
 let selected=(filter.fit&&p.variants.find(fits))||p.variants.find(v=>disponible(v)&&!consulta(v))||p.variants.find(disponible)||p.variants[0]
 const img=n=>`<img src="${photo(n)}" alt="${esc(p.name)}">`
 openBox(p.name,`<div class="product"><div><div id="big"></div><div id="thumbs">${p.photos.map((n,i)=>`<button data-pic="${i}" aria-label="Foto ${i+1}">${img(n)}</button>`).join('')}</div></div>
 <div class="detail"><div class="heading"><span>${esc(p.cat)}</span>${heart(p)}</div><div id="price"></div>
 ${p.description?`<p>${esc(p.description)}</p>`:''}<p>${p.variants.length>1?'Elegí una opción':'Detalle'}</p>
 <div class="variants">${p.variants.map((v,i)=>`<button data-var="${i}" ${!disponible(v)?'disabled':''}>${esc(v.label.replace(/(\d)[xX](\d)/g,'$1 × $2'))}${disponible(v)?'':' · Agotado'}</button>`).join('')}</div>
 ${p.cat==='Manteles'?'<button class="text" data-do="guide">¿Qué medida necesito?</button>':''}
 <div id="add"></div><p>Envíos a todo el país. Consultá el costo con tu código postal antes de pagar.</p>
 ${p.href?link(p.href,'Ver en Tiendanube'):''}</div></div>`,'wide')
 let photoIndex=0
 function show(n,dir){
   const index=p.photos.indexOf(n)
   exchange($('#big'),n,p.name,dir||Math.sign(index-photoIndex)||1)
   photoIndex=index
   const strip=$('#thumbs')
   strip.querySelectorAll('[data-pic]').forEach((b,i)=>{
     b.setAttribute('aria-pressed',index===i)
     if(i===index&&strip.scrollWidth>strip.clientWidth){
       strip.scrollTo({left:b.offsetLeft-(strip.clientWidth-b.clientWidth)/2,behavior:reduced.matches?'instant':'smooth'})
     }
   })
 }
 if(p.photos.length>1)swipe($('#big'),dir=>show(p.photos[(photoIndex+dir+p.photos.length)%p.photos.length],dir))
 function refresh(){
   const v=selected
   const prev=$('#price').textContent
   show(v.pic)
   modal.querySelectorAll('[data-var]').forEach((b,i)=>b.setAttribute('aria-pressed',v===p.variants[i]))
   $('#price').innerHTML=`<h3>${consulta(v)?'Precio a consultar':money(v.price)}</h3>${!consulta(v)&&data.discount?`${money(Math.round(v.price*(100-data.discount)/100))} por transferencia`:''}`
   $('#add').innerHTML=!disponible(v)?'<button class="main" disabled>Sin stock</button>':consulta(v)?link(wa(`Hola, quisiera consultar por ${p.name} (${v.label}).`),'Consultar por WhatsApp','main'):`<button class="main" data-do="add:${v.id}">Agregar a la bolsa ${icon('bag')}</button>`
   if(prev&&prev!==$('#price').textContent)motion($('#price'),[{opacity:.45,transform:'translateY(4px)'},{opacity:1,transform:'none'}],200)
 }
 modal.querySelectorAll('[data-var]').forEach((b,i)=>b.onclick=()=>{selected=p.variants[i];refresh()})
 modal.querySelectorAll('[data-pic]').forEach((b,i)=>b.onclick=()=>show(p.photos[i]))
 refresh()
}
function count(){
 write('bag',bag)
 if($('#count'))$('#count').textContent=Object.values(bag).reduce((a,b)=>a+b,0)
}
function change(id,n){
 const v=publicList().flatMap(p=>p.variants).find(v=>v.id===id)
 if(n>0&&(!v||consulta(v)||n>999||v.stock!==null&&n>v.stock))return note('No hay más unidades disponibles de esa opción.')
 if(n>0)bag[id]=n;else delete bag[id]
 const inBag=modal.open&&!!modal.querySelector('.qty')
 const scroll=modal.scrollTop,focused=document.activeElement?.dataset.do
 count();basket();pulse($('#count'))
 if(inBag){
   modal.scrollTop=scroll
   const buttons=[...modal.querySelectorAll('.qty button')]
   const active=buttons.find(b=>b.dataset.do===focused)
   active?.focus({preventScroll:true})
   const row=buttons.find(b=>b.dataset.do==='add:'+id)?.closest('.row')
   if(row)pulse(row.querySelector('.qty strong'))
   motion(modal.querySelector('.heading h3:last-child'),[{opacity:.45},{opacity:1}],180)
 }else{
   const row=[...modal.querySelectorAll('.row')].find(el=>el.querySelector('[data-do^="add:"]').dataset.do==='add:'+id)
   if(row){row.scrollIntoView({block:'nearest'});lift(row,60)}
 }
}
function basket(){
 let rows='',total=0,bad=false
 for(const [id,n] of Object.entries(bag)){
   const p=publicList().find(p=>p.variants.some(v=>v.id===id)),v=p?.variants.find(v=>v.id===id)
   const invalid=!v||consulta(v)||v.stock!==null&&n>v.stock
   bad||=invalid
   if(!invalid)total+=v.price*n
   rows+=`<div class="row">${v?`<img src="${photo(v.pic)}" alt="">`:''}<div><strong>${esc(p?.name||'Artículo no disponible')}</strong><small>${esc(v?.label)}</small>
   <div class="qty">${btn('less:'+id,'Restar','minus')}<strong aria-live="polite">${n}</strong>${btn('add:'+id,'Sumar','plus')}<button class="text" data-do="remove:${id}">Quitar</button></div></div><span>${invalid?'Revisá el stock':money(v.price*n)}</span></div>`
 }
 openBox('Mi bolsa',rows?rows+(bad?'<p>Actualizá las cantidades o quitá los artículos sin stock.</p>':`<div class="heading"><h3>Subtotal</h3><h3>${money(total)}</h3></div>${data.discount?`<b>${money(Math.round(total*(100-data.discount)/100))} por transferencia</b><small>Descuento del ${data.discount}% sobre los productos. No acumulable.</small>`:''}
 <p>Precios en pesos argentinos. Envío a cotizar según tu código postal.</p><div id="quote"><button class="main" data-do="check">Revisar mi pedido ${icon('arrow')}</button></div><small>Esta simulación no envía mensajes, reserva productos ni realiza cobros.</small>`):'<p>Tu bolsa está vacía.</p><button data-do="cat:" class="main">Descubrir productos</button>')
}
async function check(b){
 b.disabled=true
 try{
   const prior=motor.revisar(data,bag),q=await api('revisar',bag)
   if(!modal.open||!b.isConnected)return
   if(JSON.stringify(prior)!==JSON.stringify(q))throw Error('Se actualizaron los precios. Revisá tu bolsa.')
   const msg=['¡Hola, Casa Bec! ¿Me confirman disponibilidad y costo de envío?',...q.lines.map(([name,l,n,pr,id])=>`${n} × ${name} · ${l} (${id}) ${money(pr*n)}`),'Subtotal '+money(q.total),data.discount?'Por transferencia '+money(q.transfer):''].join('\n')
   $('#quote').innerHTML='<h3>Pedido de prueba</h3><p class="summary">'+esc(msg)+'</p><strong>No se envió ningún mensaje ni se realizó un cobro.</strong>'
 }catch(err){b.disabled=false;try{data=await api('datos');if(b.isConnected)basket()}catch{}note(err.message)}
}
// La foto alternativa sólo se descarga si el puntero se detiene en una pieza.
function previewPhoto(e){
 if(reduced.matches||!precise.matches||e.pointerType!=='mouse')return
 const tile=e.target.closest('.tile')
 if(!tile||tile.contains(e.relatedTarget)||tile.querySelector('.alternate'))return
 const next=item(tile.dataset.do.split(':')[1])?.photos[1]
 if(next==null)return
 const wait=setTimeout(async()=>{
   const img=new Image()
   img.className='alternate';img.alt='';img.src=photo(next)
   try{await img.decode()}catch{return}
   if(tile.isConnected&&tile.matches(':hover')&&!tile.querySelector('.alternate')&&!reduced.matches)
     tile.querySelector('.pic').append(img)
 },140)
 tile.addEventListener('pointerleave',()=>clearTimeout(wait),{once:true})
}
app.addEventListener('pointerover',previewPhoto)
modal.addEventListener('pointerover',previewPhoto)
function outsideProducts(e){
 if(!e.target.closest('#product-menu,#products-trigger'))productMenu(false)
}
document.addEventListener('focusin',outsideProducts)
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&$('#products-trigger')?.getAttribute('aria-expanded')==='true'){
   productMenu(false);$('#products-trigger')?.focus();e.preventDefault()
 }
})
matchMedia('(max-width:850px)').addEventListener('change',()=>productMenu(false))
document.addEventListener('click',e=>{
 outsideProducts(e)
 const b=e.target.closest('[data-do]');if(!b||b.disabled)return
 const [action,...rest]=b.dataset.do.split(':'),id=rest.join(':')
 if(action!=='products')productMenu(false)
 switch(action){
 case 'close':modal.close();break
 case 'products':productMenu(b.getAttribute('aria-expanded')!=='true');break
 case 'menu':menu();break
 case 'home':modal.close();filter=blank();front();window.scrollTo(0,0);break
 case 'cat':go({cat:id});break
 case 'search':go();$('#q').focus();break
 case 'guide':guide();break
 case 'item':product(id);break
 case 'more':filter.limit+=12;grid(true);break
 case 'likes':go({mode:'likes'});break
 case 'like':
   likes=likes.includes(id)?likes.filter(x=>x!==id):[...likes,id];write('likes',likes)
   document.querySelectorAll('[data-do="like:'+id+'"]').forEach(x=>x.setAttribute('aria-pressed',likes.includes(id)))
   pulse(b.querySelector('svg'))
   if(likes.includes(id))pulse($('.tools [data-do=likes] svg'))
   if(filter.mode==='likes')grid();break
 case 'next':case 'prev':case 'slide':{
   const dir=action==='slide'?Math.sign(+id-slide):action==='next'?1:-1
   changeSlide(action==='slide'?+id:slide+dir,dir)
   break
 }
 case 'look':{
   const h=heroSlides()[slide],ps=h?heroProducts(h):[]
   if(ps.length)openBox('La selección',`<div class="picks">${ps.map(card).join('')}</div>`)
   break
 }
 case 'story':openBox('Nuestra historia','<img class="story" src="fotos/1.webp" alt="Una mesa de Casa Bec"><h3>Textiles hechos a mano en Córdoba</h3><p>En Casa Bec nos inspiramos en las flores, las hojas y los colores de cada estación. Confeccionamos cada pieza una por una, desde los manteles que vestimos para una reunión hasta las servilletas de todos los días.</p>'+link('https://instagram.com/casa_bec','Seguinos en Instagram'));break
 case 'care':openBox('Cuidados','<p>Para tus textiles, elegí un lavado suave, evitá la lavandina y los productos abrasivos. Dejalos secar a la sombra.</p>'+link('https://casabectextiles.mitiendanube.com/cuidados/','Ver guía completa'));break
 case 'bag':basket();break
 case 'add':change(id,(bag[id]||0)+1);break
 case 'less':change(id,bag[id]-1);break
 case 'remove':change(id,0);break
 case 'check':check(b);break
 case 'demo':note('Consulta de prueba. No se envió ningún mensaje.');break
 }
})
async function init(){
 modal.close()
 reveals?.disconnect()
 document.body.classList.toggle('store',location.hash!=='#panel')
 try{
  data=await api('datos');filter=blank()
  if(location.hash==='#panel')panel()
  else front()
  window.scrollTo(0,0)
 }catch(err){app.innerHTML='<p class="loading">No se pudo abrir la tienda. '+esc(err.message)+' <a href="">Reintentar</a></p>';console.error(err)}
}
window.addEventListener('hashchange',init)
window.addEventListener('DOMContentLoaded',init)
window.addEventListener('focus',async()=>{
 if(!data||modal.open||location.hash==='#panel')return
 try{const d=await api('datos');if(d.rev!==data.rev){
   data=d;const start=filter.mode==='home',y=window.scrollY
   front();$('#home').hidden=!start;window.scrollTo(0,y);note('Catálogo actualizado')
 }}catch{}
})

