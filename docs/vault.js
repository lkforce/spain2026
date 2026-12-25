const enc=new TextEncoder()
const decode=b=>new TextDecoder().decode(b)
const vault=async name=>{
 const res=await fetch('vault/'+name+'.bin?v=2')
 if(!res.ok)throw Error('download')
 return new Uint8Array(await res.arrayBuffer())
}
const decrypt=(key,name,b)=>crypto.subtle.decrypt({name:'AES-GCM',iv:b.slice(0,12),additionalData:enc.encode(name)},key,b.slice(12))
async function unlock(password,bytes){
 const secret=await crypto.subtle.importKey('raw',enc.encode(password.trim().toLowerCase().replace(/[-\s]/g,'')),'PBKDF2',false,['deriveKey'])
 const key=await crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',iterations:600000,salt:bytes.slice(0,16)},secret,{name:'AES-GCM',length:256},false,['decrypt','encrypt'])
 return [key,JSON.parse(decode(await decrypt(key,'index',bytes.slice(16))))]
}
let albumKey
async function loadPhoto(img,id){
 try{
  const bytes=await decrypt(albumKey,id,await vault(id))
  if(!img.isConnected)return
  const url=URL.createObjectURL(new Blob([bytes],{type:'image/webp'}))
  img.onload=img.onerror=()=>URL.revokeObjectURL(url)
  img.src=url
 }catch{img.alt='사진을 불러오지 못했습니다. 네트워크를 확인하세요.'}
}
async function saveEdit(id,data){
 const iv=crypto.getRandomValues(new Uint8Array(12))
 const bytes=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:enc.encode(id+'-edit')},albumKey,enc.encode(JSON.stringify(data)))
 const payload=JSON.stringify([...iv,...new Uint8Array(bytes)])
 try{await editRecord(id,payload)}catch{localStorage.setItem('spain-'+id,payload);return}
 localStorage.removeItem('spain-'+id)
}
async function restore(p){
 try{
  const legacy=localStorage.getItem('spain-'+p.id)
  const entry=legacy||await editRecord(p.id)
  if(entry)Object.assign(p,JSON.parse(decode(await decrypt(albumKey,p.id+'-edit',new Uint8Array(JSON.parse(entry))))))
  if(legacy){
   await editRecord(p.id,legacy)
   if(localStorage.getItem('spain-'+p.id)===legacy)localStorage.removeItem('spain-'+p.id)
  }
 }catch{}
 return p
}
$('gate').onsubmit=async e=>{
 e.preventDefault()
 if(!navigator.onLine){$('message').textContent='사진을 열려면 인터넷에 연결해 주세요.';return}
 const submit=$('enter')
 submit.disabled=true
 $('message').textContent='앨범을 여는 중입니다…'
 try{
  const [key,[rows,schedule,names]]=await unlock($('secret').value,await vault('index'))
  albumKey=key
  $('secret').value=''
  plan=schedule
  familyNames=names
  all=await Promise.all(rows.map(restore))
  $('album').hidden=false
  prepare()
  $('entry').hidden=true
  window.scrollTo(0,0)
 }catch(err){
  $('album').hidden=true
  $('message').textContent=err.name==='OperationError'?'가족 암호를 확인해 주세요.':'앨범을 열 수 없습니다. 연결을 확인하고 다시 시도하세요.'
 }finally{submit.disabled=false}
}
$('lock').onclick=()=>location.reload()
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()})
