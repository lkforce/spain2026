const shell=['./','app.js','style.css','icon192.png','icon512.png','manifest.webmanifest'].map(p=>new URL(p,self.location.href).href)
self.oninstall=e=>e.waitUntil(caches.open('spain-shell-1').then(c=>c.addAll(shell)))
self.onfetch=e=>{
 if(shell.includes(e.request.url))e.respondWith(fetch(e.request).catch(()=>caches.match(e.request)))
}
