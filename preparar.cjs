const fs = require('node:fs')
const path = require('node:path')
const {images, logo}=require('./fotos.json')
const out=path.join(process.cwd(),'dist')
const assets=path.join(out,'fotos')
fs.mkdirSync(assets,{recursive:true})
for(const name of ['index.html','catalogo.js','estilo.css','motor.js','panel.js','tienda.js'])
 fs.copyFileSync(path.join(__dirname,name),path.join(out,name))
fs.writeFileSync(path.join(assets,'logo.webp'),Buffer.from(logo,'base64'))
const queue=images.map((url,i)=>({url,i}))
const paths=images.slice()
let failed=0,ok=0
const end=Date.now()+120000
async function copy(){
 while(queue.length && Date.now()<end && (failed<12||ok>0)){
   const {url,i}=queue.shift()
   if(!url.startsWith('https://dcdn-us.mitiendanube.com/stores/006/719/582/'))throw Error('URL fuera del catálogo')
   try{
     const file=i+'.webp'
     const res=await fetch(url,{signal:AbortSignal.timeout(9500)})
     if(!res.ok)throw Error('Foto pendiente')
     const img=Buffer.from(await res.arrayBuffer())
     if(img.subarray(8,12).toString()!=='WEBP')throw Error('Formato no válido')
     fs.writeFileSync(path.join(assets,file),img)
     paths[i]='fotos/'+file
     ok++
   }catch{failed++}
 }
}
Promise.all(Array.from({length:5},copy)).then(()=>{
 const app=path.join(out,'tienda.js')
 const body=fs.readFileSync(app,'utf8').replace("'fotos/'+n+'.webp'","fotosBec[n]")
  .replaceAll('src="fotos/1.webp"','src="'+paths[1]+'"').replaceAll('src="fotos/2.webp"','src="'+paths[2]+'"')
 fs.writeFileSync(app,"'use strict'\nconst fotosBec="+JSON.stringify(paths)+"\n"+body)
 console.log('Casa Bec · imágenes locales',ok,'· imágenes desde el catálogo original',images.length-ok)
})
