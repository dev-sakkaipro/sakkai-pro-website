// Daily backup of the shop's data folder, safe to run while the shop is open.
// The database is copied with VACUUM INTO, so a copy taken mid-order is still consistent.
// Everything else in the folder (integrations.key, uploads/) is copied as it is.
// One .tar.gz per run lands in BACKUP_DIR; only the newest BACKUP_KEEP archives are kept.
//
//   DATA_DIR=/var/lib/sakkai-pro BACKUP_DIR=/var/backups/sakkai-pro BACKUP_KEEP=14 node deploy/backup.js
//
// To restore: stop the shop, unpack the archive into an empty DATA_DIR, give it to the shop's user, start.
import {DatabaseSync} from 'node:sqlite'
import {execFileSync} from 'node:child_process'
import {mkdirSync,readdirSync,cpSync,rmSync,existsSync,chmodSync,statSync} from 'node:fs'
import {join,resolve} from 'node:path'

const data=resolve(process.env.DATA_DIR||'data')
const out=resolve(process.env.BACKUP_DIR||'backups')
const keep=Math.max(1,Number(process.env.BACKUP_KEEP)||14)
const db=join(data,'shop.sqlite')
if(!existsSync(db))throw Error('Tidak ada database di '+db+'. Periksa DATA_DIR.')

mkdirSync(out,{recursive:true,mode:0o700})
const name='sakkai-'+new Date().toISOString().replace(/[:.]/g,'-')
const stage=join(out,'.'+name)
mkdirSync(stage,{mode:0o700})
try{
 const source=new DatabaseSync(db,{readOnly:true})
 source.exec(`VACUUM INTO '${join(stage,'shop.sqlite').replaceAll("'","''")}'`)
 source.close()
 for(const entry of readdirSync(data))
  if(!/^shop\.sqlite(-wal|-shm|-journal)?$/.test(entry))cpSync(join(data,entry),join(stage,entry),{recursive:true})
 const file=join(out,name+'.tar.gz')
 execFileSync('tar',['-czf',file,'-C',stage,'.'])
 chmodSync(file,0o600)
 const old=readdirSync(out).filter(f=>/^sakkai-.*\.tar\.gz$/.test(f)).sort().slice(0,-keep)
 for(const f of old)rmSync(join(out,f))
 console.log('Backup selesai:',file,Math.round(statSync(file).size/1024)+' KB','| dihapus:',old.length,'| disimpan:',keep,'terbaru')
}finally{
 rmSync(stage,{recursive:true,force:true})
}
