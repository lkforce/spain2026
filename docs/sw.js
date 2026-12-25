const prefix='spain2026-shell-'
const current=prefix+'4'
const files=['./','app.js?v=3','vault.js?v=3','mobile.js?v=3','style.css?v=3','manifest.webmanifest?v=4','icon192.png?v=4','icon512.png?v=4','icon-maskable.png?v=4','icon-maskable192.png?v=4','cover.webp']
const paths=new Set(files.map(file=>new URL(file,self.registration.scope).href))
self.oninstall=e=>e.waitUntil((async()=>{
 const cache=await caches.open(current)
 await cache.addAll([...paths].map(url=>new Request(url,{cache:'reload'})))
 await self.skipWaiting()
})())
self.onactivate=e=>e.waitUntil((async()=>{
 for(const key of await caches.keys())if(key.startsWith(prefix)&&key!==current)await caches.delete(key)
 await self.clients.claim()
})())
self.onfetch=e=>{
 const r=e.request
 if(r.method!=='GET'||!paths.has(r.url))return
 e.respondWith((async()=>{
  const cache=await caches.open(current)
  if(r.mode!=='navigate'){
   const hit=await cache.match(r)
   if(hit)return hit
  }
  try{return await fetch(r)}
  catch{return (await cache.match(r))||Response.error()}
 })())
}
