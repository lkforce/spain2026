import {readFileSync as read,writeFileSync as write,existsSync} from 'node:fs'
import {randomBytes,pbkdf2Sync,createCipheriv} from 'node:crypto'
const source='spain-host/dist/private/'
const get=name=>JSON.parse(read(source+name+'.json'))
const filename='Spain-family-password.txt'
if(!existsSync(filename)) write(filename,randomBytes(16).toString('hex').match(/.{4}/g).join('-'),{flag:'wx'})
const password=read(filename,'utf8').trim().replace(/[-\s]/g,'').toLowerCase()
if(!/^(?:[a-f0-9]{32}|[0-9]{4})$/.test(password))throw Error('Invalid family secret')
const salt=randomBytes(16)
const key=pbkdf2Sync(password,salt,600000,32,'sha256')
function encrypt(name,bytes){
 const iv=randomBytes(12)
 const c=createCipheriv('aes-256-gcm',key,iv)
 c.setAAD(Buffer.from(name))
 const result=Buffer.concat([iv,c.update(bytes),c.final(),c.getAuthTag()])
 write('docs/vault/'+name+'.bin',name==='index'?Buffer.concat([salt,result]):result)
}
const rows=get('album')
for(const row of rows){
 const old=row.id
 row.id=randomBytes(16).toString('hex')
 row.thumb=read(source+old+'-sm.webp').toString('base64')
 encrypt(row.id,read(source+old+'.webp'))
}
encrypt('index',Buffer.from(JSON.stringify([rows,get('plan'),get('names')])))
console.log(rows.length,'images encrypted')
