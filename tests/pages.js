import {test} from 'node:test'
import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {mkdtempSync,readFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {randomUUID} from 'node:crypto'
import {setTimeout as sleep} from 'node:timers/promises'

test('Fixed pages, guide list, official stores, product page details and forgotten password',{timeout:20000},async t=>{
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
 const html=async path=>{const r=await fetch(base+path);return {status:r.status,text:await r.text()}}

 for(const [path,title] of [['/tentang','Tentang Sakkai Pro'],['/faq','Pertanyaan umum'],['/toko-resmi','Toko resmi Sakkai Pro'],['/info/syarat','Syarat dan Ketentuan'],['/info/privasi','Kebijakan Privasi']]){
  const {status,text}=await html(path)
  assert.equal(status,200,path)
  assert.match(text,new RegExp(`<h1 class="pg-h1">${title}</h1>`),path)
 }
 assert.match((await html('/faq')).text,/<h2>Bagaimana cara melacak pesanan\?<\/h2>/)
 assert.match((await html('/panduan')).text,/<a class="gcard" href="\/panduan\/filter-akuarium-60-cm">/)
 assert.equal((await html('/info/tidak-ada')).status,404)
 const map=(await html('/sitemap.xml')).text
 for(const p of ['/panduan<','/tentang<','/faq<','/toko-resmi<','/info/syarat<','/info/privasi<'])assert.ok(map.includes(p),p)
 assert.equal((await api('store')).pages.length,5)

 // Admin edits a fixed page and the official store links.
 await api('login',{email:'admin',password})
 const {pages,shop}=await api('admin')
 const about=pages.find(p=>p.key==='tentang')
 await api('page',{key:'tentang',title:'Tentang Kami',desc:'Cerita Sakkai Pro.',body:'Sakkai Pro berdiri untuk para penghobi akuarium.',version:about.version})
 assert.match((await html('/tentang')).text,/<h1 class="pg-h1">Tentang Kami<\/h1>/)
 assert.equal((await api('page',{key:'tentang',title:'x',desc:'x',body:'x',version:about.version})).status,409)
 assert.equal((await api('page',{key:'beranda',title:'x',desc:'x',body:'x',version:1})).status,404)
 const settings={...shop,rates:shop.couriers.map(c=>c.r)}
 assert.equal((await api('settings',{...settings,stores:{shopee:'https://palsu.example/toko'}})).status,400)
 await api('settings',{...settings,stores:{tokopedia:'https://www.tokopedia.com/sakkaipro',shopee:'https://shopee.co.id/sakkaipro'}})
 assert.match((await html('/toko-resmi')).text,/href="https:\/\/www\.tokopedia\.com\/sakkaipro" target="_blank" rel="noopener">Tokopedia</)

 // Product page carries the new details for crawlers.
 const p=(await api('store')).products.find(x=>x.slug==='EF-500')
 await api('product',{slug:p.slug,card:p.card,c:p.c,sub:p.sub,sim:p.sim,stock:p.stock,grams:Math.round(p.w*1000),photo:p.photo,spec:p.spec,version:p.version,
  short:'Canister untuk aquascape.',desc:'Filter canister.',specs:[{k:'Daya',v:'18 W'}],faq:[{q:'Bising?',a:'Pelan.'}],market:{shopee:'https://shopee.co.id/sakkaipro/ef-500'}})
 const page=(await html('/produk/EF-500')).text
 assert.match(page,/<tr><th>Daya<\/th><td>18 W<\/td><\/tr>/)
 assert.match(page,/<h3>Bising\?<\/h3>/)
 assert.match(page,/"additionalProperty":\[\{"@type":"PropertyValue","name":"Daya","value":"18 W"\}\]/)

 // Forgotten password: same answer for unknown addresses, a one-time link for real ones.
 cookie=''
 await api('register',{email:'pembeli@example.org',password:'lama-sekali-123'})
 cookie=''
 assert.deepEqual(await api('forgot',{email:'tidak-ada@example.org'}),{ok:true,mail:true})
 assert.deepEqual(await api('forgot',{email:'pembeli@example.org'}),{ok:true,mail:true})
 let link
 for(let n=0;n<60&&!link;n++){
  await sleep(50)
  const mails=readFileSync(dir+'/events','utf8').trim().split('\n').map(x=>JSON.parse(x)).filter(x=>x.body)
  link=mails.map(m=>Buffer.from(m.body.replace(/\s/g,''),'base64').toString()).join('\n').match(/\/akun\/atur-sandi\?token=([a-f0-9]{64})/)
 }
 assert.ok(link,'reset email sent')
 assert.equal(readFileSync(dir+'/events','utf8').split('atur-sandi').length,1,'the link is not in a header')
 assert.equal((await api('reset',{token:link[1],password:'baru-sekali-456'})).ok,true)
 assert.equal((await api('reset',{token:link[1],password:'lagi-sekali-789'})).status,410)
 assert.equal((await api('login',{email:'pembeli@example.org',password:'lama-sekali-123'})).status,401)
 assert.equal((await api('login',{email:'pembeli@example.org',password:'baru-sekali-456'})).user,'pembeli@example.org')
 assert.equal((await html('/akun/lupa-sandi')).status,200)
 assert.match((await html('/akun/lupa-sandi')).text,/noindex/)
})
