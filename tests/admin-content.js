import {test} from 'node:test'
import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {mkdtempSync,readFileSync,rmSync,existsSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {randomUUID} from 'node:crypto'
import {setTimeout as sleep} from 'node:timers/promises'

const PNG=Buffer.from('89504e470d0a1a0a0000000d4948445200000001000000010806000000'+'1f15c4890000000d49444154789c6360000002000154a24f5d0000000049454e44ae426082','hex')

test('Admin uploads photos, edits categories and articles, and gets order emails',{timeout:20000},async t=>{
 const dir=mkdtempSync(join(tmpdir(),'shop-'))
 const password=randomUUID()
 const port=32000+Math.floor(Math.random()*8000)
 const child=spawn(process.execPath,['--import','./tests/mock.js','server.js'],{env:{SAKKAI_SKIP_ENV:'1',HOST:'127.0.0.1',PORT:String(port),DATA_DIR:dir,ADMIN_PASSWORD:password,
  GMAIL_USER:'store@example.org',GMAIL_APP_PASSWORD:'x'.repeat(16),PATH:process.env.PATH}})
 child.stderr.pipe(process.stderr)
 t.after(async()=>{child.kill();await once(child,'exit');rmSync(dir,{recursive:true,force:true})})
 await once(child.stdout,'data')
 const base='http://127.0.0.1:'+port
 let cookie=''
 async function api(path,body={}){
  const r=await fetch(base+'/api/'+path,{method:'POST',headers:{'Content-Type':'application/json','X-Shop':'1',cookie},body:JSON.stringify(body)})
  if(r.headers.has('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0]
  const out=await r.json()
  return r.ok?out:Object.assign(out,{status:r.status})
 }
 const upload=(bytes,type='image/png')=>fetch(base+'/api/upload',{method:'POST',headers:{'Content-Type':type,'X-Shop':'1',cookie},body:bytes})

 // Photo upload: admin only, real image bytes only.
 assert.equal((await upload(PNG)).status,403)
 await api('login',{email:'admin',password})
 assert.equal((await upload(Buffer.from('<svg onload=alert(1)>'),'image/png')).status,415)
 assert.equal((await upload(Buffer.from('<svg/>'),'image/svg+xml')).status,403)
 const {url}=await (await upload(PNG)).json()
 assert.match(url,/^\/uploads\/[a-f0-9]{64}\.png$/)
 const served=await fetch(base+url)
 assert.equal(served.headers.get('content-type'),'image/png')
 assert.deepEqual(Buffer.from(await served.arrayBuffer()),PNG)
 assert.equal((await fetch(base+'/uploads/'+'0'.repeat(64)+'.png')).status,404)
 assert.equal((await fetch(base+'/uploads/../shop.sqlite')).status,404)

 const p=(await api('store')).products.find(x=>x.slug==='AA-410')
 const saved=await api('product',{slug:p.slug,card:p.card,c:p.c,sub:p.sub,sim:p.sim,stock:p.stock,grams:Math.round(p.w*1000),photo:url,spec:p.spec,gallery:[url],version:p.version})
 assert.equal(saved.photo,url)
 assert.equal((await api('product',{...saved,grams:1000,photo:'/uploads/'+'a'.repeat(10)+'.png'})).status,400)

 // Categories: add, rename, and a category in use cannot be deleted.
 const heater=await api('category',{key:'heater',name:'Heater',title:'Heater Akuarium',desc:'Pemanas air akuarium.',order:6,version:0})
 assert.equal(heater.version,1)
 assert.equal((await api('category',{key:'heater',name:'Heater',title:'x',desc:'x',order:6,version:0})).status,409)
 assert.equal((await api('category',{key:'Heater Besar',name:'x',title:'x',desc:'x',order:1,version:0})).status,400)
 assert.equal((await api('category-delete',{key:'pompa'})).status,409)
 assert.equal((await (await fetch(base+'/kategori/heater')).text()).includes('Heater Akuarium'),true)
 assert.deepEqual(await api('category-delete',{key:'heater'}),{ok:true})
 assert.equal((await fetch(base+'/kategori/heater')).status,404)

 // Articles: a new article starts hidden, then goes live.
 const draft={slug:'filter-akuarium-30-cm',title:'Filter akuarium 30 cm',metaTitle:'Filter Akuarium 30 cm',desc:'Cara memilih filter akuarium kecil.',kicker:'Panduan',
  cardTitle:'Filter akuarium 30 cm',teaser:'Pilihan filter untuk akuarium kecil.',crumb:'Panduan',cat:'filter',wide:false,order:4,status:'sembunyi',body:'## Hitung volume\nAkuarium 30 cm berisi sekitar 15 liter.',version:0}
 const a1=await api('article',draft)
 assert.equal((await api('admin')).articles.length,4)
 cookie=''
 assert.equal((await api('store')).articles.length,3)
 assert.equal((await fetch(base+'/panduan/filter-akuarium-30-cm')).status,404)
 await api('login',{email:'admin',password})
 await api('article',{...draft,status:'tampil',version:a1.version})
 assert.match(await (await fetch(base+'/panduan/filter-akuarium-30-cm')).text(),/<h2>Hitung volume<\/h2>/)
 assert.match(await (await fetch(base+'/sitemap.xml')).text(),/filter-akuarium-30-cm/)
 assert.equal((await api('article',{...draft,slug:'x',version:0})).status,400)
 assert.equal((await api('article',{...draft,slug:'artikel-lain',cat:'tidak-ada',version:0})).status,400)

 // Order emails to the shop's own address for a new order and its payment.
 const {shop}=await api('admin')
 assert.equal((await api('settings',{...shop,notify:'bukan-email',rates:shop.couriers.map(c=>c.r)})).status,400)
 await api('settings',{...shop,notify:'owner@example.org',rates:shop.couriers.map(c=>c.r)})
 const order=await api('checkout',{request:randomUUID(),version:shop.version+1,items:[{s:'AA-501',q:1}],total:110000,city:'Jakarta',courier:'jne-reg',email:'buyer@example.org',name:'Pembeli',address:'Jl. Uji 12',hp:'081234567891'})
 assert.match(order.id,/^SP-/)
 await api('status',{id:order.id,status:'paid'})
 for(let n=0;n<60&&(await api('admin')).mail;n++)await sleep(50)
 const subjects=readFileSync(dir+'/events','utf8').trim().split('\n').map(x=>JSON.parse(x)).filter(x=>x.message).map(x=>x.message.match(/Subject: (.*)/)[1])
 assert.ok(subjects.includes('[UJI] [Admin] Pesanan baru, menunggu pembayaran - '+order.id),subjects.join(' | '))
 assert.ok(subjects.includes('[UJI] [Admin] Pembayaran diterima, siap dikemas - '+order.id))
 assert.ok(existsSync(dir+'/uploads'))
})
