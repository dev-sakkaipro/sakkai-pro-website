import test from 'node:test'
import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {mkdtempSync,readFileSync,writeFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {randomUUID,createHash} from 'node:crypto'
import {setTimeout as sleep} from 'node:timers/promises'
test('Snap, rate check, notifications, booking, delivery and email with mock providers',{timeout:15000},async t=>{
 const dir=mkdtempSync(join(tmpdir(),'sakkai-'))
 const key='SB-Mid-server-'+randomUUID(),password=randomUUID()
 const port=41000+Math.floor(Math.random()*4000)
 const child=spawn(process.execPath,['--import','./tests/mock.js','server.js'],{env:{
  SAKKAI_SKIP_ENV:'1',PORT:port,DATA_DIR:dir,ADMIN_PASSWORD:password,MIDTRANS_SERVER_KEY:key,
  BITESHIP_API_KEY:'biteship_test.'+randomUUID(),ORIGIN_NAME:'Test',ORIGIN_PHONE:'081234567890',ORIGIN_ADDRESS:'Test warehouse',ORIGIN_POSTAL_CODE:'12440',
  GMAIL_USER:'store@example.org',GMAIL_APP_PASSWORD:'x'.repeat(16)
 }})
 t.after(async()=>{if(child.exitCode===null){child.kill();await once(child,'exit')}rmSync(dir,{recursive:true,force:true})})
 child.stderr.pipe(process.stderr)
 await once(child.stdout,'data')
 let cookie=''
 async function api(path,data={},status=200){
 const r=await fetch('http://127.0.0.1:'+port+'/api/'+path,{method:'POST',headers:{'Content-Type':'application/json',...(!path.includes('notification')?{'X-Shop':'1',cookie}:{})},body:JSON.stringify(data)})
 if(r.headers.has('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0]
 const out=await r.json()
 assert.equal(r.status,status,JSON.stringify(out).slice(0,160))
 return out
 }
 const events=()=>readFileSync(dir+'/events','utf8').trim().split('\n').map(x=>JSON.parse(x))
 const data={request:randomUUID(),version:1,items:[{s:'AA-501',q:1}],city:'Jakarta',postal:'12950',courier:'jne:reg',total:116000,name:'Example',address:'Test address',hp:'081234567890',email:'buyer@example.org'}
 assert.equal((await api('rates',data))[0].price,16000)
 await api('checkout',{...data,total:115000},409)
 const o=await api('checkout',data)
 assert.ok(o.payURL.endsWith('/mock'))
 const snap=events().find(e=>e.url.endsWith('/transactions')).body
 assert.ok(snap.enabled_payments.includes('other_qris')&&snap.enabled_payments.includes('bca_va'))
 assert.equal(snap.transaction_details.gross_amount,data.total)
 const notify=async(id,state)=>{
 writeFileSync(dir+'/status',state)
 const signature_key=createHash('sha512').update(id+'200116000.00'+key).digest('hex')
 return api('midtrans/notification',{order_id:id,status_code:'200',gross_amount:'116000.00',signature_key})
 }
 const id=o.id
 await notify(id,'settlement');await notify(id,'settlement')
 await api('login',{email:'admin',password})
 const packed=await api('status',{id,status:'packed'})
 assert.equal(packed.history.length,3)
 assert.equal((await api('book',{id})).resi,'TEST123')
 const done=await api('book',{id})
 assert.equal(done.status,'done')
 assert.equal(events().filter(x=>x.url?.endsWith('/orders')).length,1)
 const shipment=events().find(x=>x.url?.endsWith('/orders')).body
 assert.equal(shipment.items[0].weight,1000)
 assert.equal(shipment.destination_postal_code,12950)
 const second=await api('checkout',{...data,request:randomUUID()})
 await notify(second.id,'expire')
 assert.equal((await api('store')).products.find(p=>p.slug==='AA-501').stock,9)
 for(let n=0;n<40&&(await api('admin')).mail;n++)await sleep(50)
 const mails=events().filter(x=>x.message)
 assert.equal(mails.length,7)
 assert.ok(mails.every(x=>x.host==='smtp.gmail.com'&&x.port===465&&x.message.includes('To: store@example.org')))
})
