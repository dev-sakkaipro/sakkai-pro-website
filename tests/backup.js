// deploy/backup.js copies a running shop's data folder into a .tar.gz that restores to a working shop.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {spawn,execFileSync} from 'node:child_process'
import {once} from 'node:events'
import {mkdtempSync,rmSync,readdirSync,readFileSync,mkdirSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {randomUUID} from 'node:crypto'
import {DatabaseSync} from 'node:sqlite'

test('Backup of a running shop restores, and old archives are pruned',async t=>{
 const root=mkdtempSync(join(tmpdir(),'shop-backup-'))
 const data=join(root,'data'),out=join(root,'backups'),restored=join(root,'restored')
 const password=randomUUID(),port=String(48000+Math.floor(Math.random()*8000))
 const env={SAKKAI_SKIP_ENV:'1',HOST:'127.0.0.1',PORT:port,DATA_DIR:data,ADMIN_PASSWORD:password,PATH:process.env.PATH}
 let child
 const start=async dir=>{
  child=spawn(process.execPath,['server.js'],{env:{...env,DATA_DIR:dir}})
  child.stderr.pipe(process.stderr)
  await once(child.stdout,'data')
 }
 const stop=async()=>{if(child.exitCode===null){child.kill();await once(child,'exit')}}
 t.after(async()=>{await stop();rmSync(root,{recursive:true,force:true})})
 await start(data)
 // A photo upload puts a file in uploads/, next to integrations.key.
 let cookie=''
 const post=async(path,body,type='application/json')=>{
  const r=await fetch('http://127.0.0.1:'+port+'/api/'+path,{method:'POST',headers:{'Content-Type':type,'X-Shop':'1',cookie},body})
  if(r.headers.has('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0]
  assert.equal(r.status,200)
  return r.json()
 }
 await post('login',JSON.stringify({email:'admin',password}))
 const png=Buffer.from('89504e470d0a1a0a0000000d4948445200000001000000010806000000'+'1f15c4890000000d4944415478da63f8cfc0f01f0005000201a5dd8d6f0000000049454e44ae426082','hex')
 const {url}=await post('upload',png,'image/png')

 const backup=()=>execFileSync(process.execPath,['deploy/backup.js'],{env:{PATH:process.env.PATH,DATA_DIR:data,BACKUP_DIR:out,BACKUP_KEEP:'2'},encoding:'utf8'})
 assert.match(backup(),/Backup selesai/)
 backup();backup()
 const archives=readdirSync(out)
 assert.equal(archives.length,2,'only the newest two are kept: '+archives)
 assert.ok(archives.every(f=>/^sakkai-.*\.tar\.gz$/.test(f)),'no staging folder is left behind')

 // Unpack the newest archive into an empty folder and start a shop on it.
 await stop()
 mkdirSync(restored)
 execFileSync('tar',['-xzf',join(out,archives.sort().at(-1)),'-C',restored])
 assert.deepEqual(readFileSync(join(restored,'integrations.key')),readFileSync(join(data,'integrations.key')))
 assert.deepEqual(readFileSync(join(restored,url)),png)
 const db=new DatabaseSync(join(restored,'shop.sqlite'),{readOnly:true})
 assert.equal(db.prepare("select count(*) n from docs where kind='product'").get().n,30)
 db.close()
 await start(restored)
 cookie=''
 await post('login',JSON.stringify({email:'admin',password}))
 assert.equal((await fetch('http://127.0.0.1:'+port+url)).status,200)
})
