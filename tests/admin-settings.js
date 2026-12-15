import test from 'node:test'
import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {mkdtempSync,readFileSync,writeFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {randomUUID} from 'node:crypto'
import {panel} from '../public/admin.js'

test('Admin profiles, reload, masked fields, disabled services and test mail',{timeout:15000},async t=>{
 const dir=mkdtempSync(join(tmpdir(),'sakkai-admin-'))
 const password=randomUUID(),port=46000+Math.floor(Math.random()*4000)
 let child,cookie=''
 async function start(){
  child=spawn(process.execPath,['--import','./tests/mock.js','server.js'],{env:{
    SAKKAI_SKIP_ENV:'1',PORT:port,DATA_DIR:dir,ADMIN_PASSWORD:password
  }})
  child.stderr.pipe(process.stderr)
  await once(child.stdout,'data')
 }
 async function stop(){if(child.exitCode===null){child.kill();await once(child,'exit')}}
 t.after(async()=>{await stop();rmSync(dir,{recursive:true,force:true})})
 await start()
 async function api(path,data={},status=200){
  const response=await fetch('http://127.0.0.1:'+port+'/api/'+path,{method:'POST',headers:{'Content-Type':'application/json','X-Shop':'1',cookie},body:JSON.stringify(data)})
  if(response.headers.has('set-cookie'))cookie=response.headers.get('set-cookie').split(';')[0]
  const out=await response.json()
  assert.equal(response.status,status,out.error)
  return out
 }
 await api('login',{email:'admin',password})
 const initial=await api('integrations')
 const values={MIDTRANS_SERVER_KEY:'SB-Mid-server-'+randomUUID(),BITESHIP_API_KEY:'biteship_test.'+randomUUID(),
   GMAIL_USER:'store@example.org',GMAIL_APP_PASSWORD:randomUUID().replaceAll('-','').slice(0,16),
   ORIGIN_NAME:'Example',ORIGIN_PHONE:'081234567890',ORIGIN_ADDRESS:'Example address',ORIGIN_POSTAL_CODE:'12440',STORE_URL:'https://example.org'}
 const enabled={mid:true,bite:true,gmail:true}
 const save=(version,changes={},code=200)=>api('integrations/save',{live:false,version,enabled,values,...changes},code)
 await save(initial.version,{live:true},400)
 await save(initial.version)
 const configured=await api('integrations')
 assert.deepEqual(configured.profiles[0].stored,enabled)
 assert.equal(configured.profiles[1].enabled.mid,false)
 for(const key of ['MIDTRANS_SERVER_KEY','BITESHIP_API_KEY','GMAIL_APP_PASSWORD']){
  for(const view of [configured,await api('store'),await api('admin')])assert.equal(JSON.stringify(view).includes(values[key]),false)
 }
 assert.equal((await api('store')).settings.services.mid,true)
 await api('integrations/test-mail',{live:false,version:configured.version})
 assert.match(readFileSync(dir+'/events','utf8'),/To: store@example.org/)
 await save(initial.version,{},409)
 await save(configured.version,{values:{MIDTRANS_SERVER_KEY:'',ORIGIN_POSTAL_CODE:'12441'}})
 await stop()
 for(const file of ['shop.sqlite','shop.sqlite-wal']){
  let bytes
  try{bytes=readFileSync(dir+'/'+file)}catch{continue}
  assert.equal(bytes.includes(values.MIDTRANS_SERVER_KEY),false)
 }
 await start()
 const restored=await api('integrations')
 assert.equal(restored.profiles[0].visible.ORIGIN_POSTAL_CODE,'12441')
 assert.deepEqual(restored.profiles[0].enabled,enabled)
 const items=[{s:'AA-501',q:1}]
 assert.equal((await api('rates',{postal:'12950',items}))[0].price,16000)
 const order=await api('checkout',{request:randomUUID(),version:restored.version,items,city:'Jakarta',postal:'12950',courier:'jne:reg',total:116000,name:'Example',address:'Test address',hp:'081234567890',email:'buyer@example.org'})
 assert.ok(order.payURL.includes('sandbox.midtrans.com'))
 await save(restored.version,{values:{},enabled:{...enabled,mid:false}},409)
 await save(restored.version,{values:{},enabled:{...enabled,gmail:false},clear:{gmail:true}})
 const changed=await api('integrations')
 assert.equal(changed.profiles[0].stored.gmail,false)
 await save(changed.version,{live:true,values:{MIDTRANS_SERVER_KEY:'Mid-server-'+randomUUID()},enabled:{mid:true,bite:false,gmail:false}})
 const profiles=await api('integrations')
 assert.equal(profiles.active,false)
 assert.equal(profiles.profiles[1].enabled.mid,true)

 // Render the new tab using the admin API response, without a browser.
 const nodes=new Map()
 function find(s){
  if(!nodes.has(s))nodes.set(s,{querySelector:find,querySelectorAll:()=>[],classList:{toggle(){}},elements:{STORE_URL:{value:values.STORE_URL}}})
  return nodes.get(s)
 }
 globalThis.document={querySelector:find}
 globalThis.sessionStorage={getItem:()=>null,removeItem(){}}
 await panel({P:[],user:'admin',api,fmt:String,esc:String,logout(){}},'integrations')
 const view=find('#workspace').innerHTML||find('#panel').textContent
 assert.match(view,/App Password Google/)
 assert.match(view,/Server Key · Sandbox/)
 assert.match(view,/API Key · Sandbox/)
 assert.equal(find('#hook-url').textContent,'https://example.org/api/midtrans/notification')
 assert.ok(!view.includes(values.MIDTRANS_SERVER_KEY))
 writeFileSync(dir+'/status','expire')
 await api('verify',{id:order.id})
 const {shop}=await api('admin')
 const settings={...shop,contact:'Warehouse',wa:'628123456789',rates:shop.couriers.map(c=>c.r)}
 await api('settings',{...settings,live:true})
 const liveStore=await api('store')
 assert.deepEqual(liveStore.settings.services,{live:true,mid:true,bite:false,gmail:false})
 await api('settings',{...settings,version:liveStore.settings.version,live:false})
 assert.equal((await api('store')).settings.services.bite,true)
})
