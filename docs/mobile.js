const installButton=document.getElementById('install')
const help=document.getElementById('installHelp')
const standalone=matchMedia('(display-mode: standalone)')
let promptEvent
function installed(){
 installButton.hidden=true
 help.hidden=true
 promptEvent=null
}
if(standalone.matches||navigator.standalone)installed()
standalone.addEventListener?.('change',e=>{if(e.matches)installed()})
window.addEventListener('beforeinstallprompt',e=>{
 e.preventDefault()
 promptEvent=e
 installButton.hidden=false
 help.hidden=true
})
window.addEventListener('appinstalled',installed)
installButton.onclick=async()=>{
 if(!promptEvent){help.hidden=!help.hidden;return}
 const event=promptEvent
 promptEvent=null
 try{
  await event.prompt()
  if((await event.userChoice).outcome==='accepted')installed()
 }catch{help.hidden=false}
}
if('serviceWorker' in navigator){
 navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'})
 .catch(()=>{help.hidden=false})
}

// Only encrypted per-device overrides are stored in IndexedDB.
const editsDB=new Promise((resolve,reject)=>{
 const open=indexedDB.open('spain2026-family',1)
 open.onupgradeneeded=()=>open.result.createObjectStore('edits')
 open.onsuccess=()=>resolve(open.result)
 open.onerror=()=>reject(open.error)
 open.onblocked=()=>reject(Error('blocked'))
}).catch(()=>null)
async function editRecord(id,value){
 const db=await editsDB
 if(!db)throw Error('No database')
 return new Promise((resolve,reject)=>{
  const store=db.transaction('edits',value?'readwrite':'readonly')
  const records=store.objectStore('edits')
  const req=value?records.put(value,id):records.get(id)
  store.oncomplete=()=>resolve(req.result)
  store.onabort=()=>reject(store.error)
 })
}
