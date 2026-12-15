import {test} from 'node:test'
import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {randomUUID} from 'node:crypto'

test('Catalog, account, checkout, inventory, fulfillment and restart',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'shop-'))
 const password=randomUUID()
 const port=32000+Math.floor(Math.random()*8000)
 let child
 async function start(){
 child=spawn(process.execPath,['server.js'],{env:{SAKKAI_SKIP_ENV:'1',HOST:'127.0.0.1',PORT:port,DATA_DIR:dir,ADMIN_PASSWORD:password}})
 child.stderr.pipe(process.stderr)
 await once(child.stdout,'data')
 }
 async function stop(){child.kill();await once(child,'exit')}
 t.after(async()=>{await stop();rmSync(dir,{recursive:true,force:true})})
 await start()
 const base='http://127.0.0.1:'+port
 function client(){
 let cookie=''
 return async(path,b={},code=200)=>{
 const r=await fetch(base+'/api/'+path,{method:'POST',headers:{'Content-Type':'application/json','X-Shop':'1',cookie},body:JSON.stringify(b)})
 if(r.headers.has('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0]
 const out=await r.json()
 assert.equal(r.status,code,JSON.stringify(out).slice(0,200))
 return out
 }
 }
 const admin=client(),buyer=client(),guest=client()
 const store=await buyer('store')
 assert.equal(store.products.length,30)
 for(const path of ['/','/admin','/admin.js','/store.js','/shop.css',...store.products.map(p=>p.photo).filter(Boolean)])assert.equal((await fetch(base+path)).status,200)
 await admin('login',{email:'admin',password})
 const email='buyer@example.org'
 await buyer('register',{email,password})
 const stock=async()=> (await buyer('store')).products.find(p=>p.slug==='AA-501').stock
 const data={request:randomUUID(),version:1,items:[{s:'AA-501',q:1}],total:110000,city:'Jakarta',courier:'jne-reg',email,name:'Customer',address:'Jl. Test 12',hp:'081234567891'}
 const order=await buyer('checkout',data)
 assert.equal(order.id,(await buyer('checkout',data)).id)
 assert.equal(await stock(),9)
 assert.equal((await buyer('history'))[0].id,order.id)
 await admin('status',{id:order.id,status:'cancelled'})
 assert.equal(await stock(),10)
 const {shop}=await admin('admin')
 await admin('settings',{...shop,live:true,bank:'Test bank',wa:'628123456789',contact:'Toko',rates:shop.couriers.map(c=>c.r)})
 const product=await admin('product',{slug:'P-123',card:'Pompa',stock:15,grams:500,sim:50000,sub:'Air',c:'pompa',version:0,spec:'25W',photo:''})
 await admin('product',{...product,grams:500,sim:60000})
 const {id,live}=await guest('checkout',{...data,version:2,request:randomUUID(),items:[{s:'P-123',q:2}],total:130000})
 assert.equal(live,true)
 for(const status of ['paid','packed','shipped','done'])await admin('status',{id,status,resi:'RESI123'})
 await stop();await start()
 const final=await guest('track',{id,email})
 assert.equal(final.resi,'RESI123');assert.equal(final.status,'done')
 assert.equal(final.history.length,5)
 await buyer('logout')
})
