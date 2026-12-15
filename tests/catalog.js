import {test} from 'node:test'
import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {randomUUID} from 'node:crypto'
import {render} from '../public/markup.js'

test('Article text becomes safe HTML',()=>{
 const html=render('## Judul\n:: Pembuka\n> **Jawaban:** ya\n- satu\n- dua\n| a | b |\n| 1 | 2 |\nTeks [produk](/produk/AA-501) dan [asisten](chat).')
 assert.match(html,/<h2>Judul<\/h2>/)
 assert.match(html,/<p class="lead">Pembuka<\/p>/)
 assert.match(html,/<div class="answer"><b>Jawaban:<\/b> ya<\/div>/)
 assert.match(html,/<ul><li>satu<\/li><li>dua<\/li><\/ul>/)
 assert.match(html,/<table class="cmp"><tr><th>a<\/th><th>b<\/th><\/tr><tr><td>1<\/td><td>2<\/td><\/tr><\/table>/)
 assert.match(html,/<a href="\/produk\/AA-501">produk<\/a>/)
 assert.match(html,/<a href="\/" data-chat>asisten<\/a>/)
 // Nothing typed into an article can become a script or a foreign link.
 const bad=render('<script>alert(1)</script> [x](javascript:alert(1)) [y](//evil.example) <img src=x onerror=alert(1)>')
 assert.doesNotMatch(bad,/<script|<img|href="javascript|href="\/\/evil/)
 assert.equal(render('[[tidak dikenal]]'),'<p>[[tidak dikenal]]</p>')
 const cmp=render('[[bandingkan:AA-501,NOPE]]',[{slug:'AA-501',m:'AA-501',sim:100000,spec:'5W',photo:'/images/AA-501.webp'}])
 assert.match(cmp,/<td>5W<\/td>/)
 assert.match(cmp,/<td>Rp100\.000<\/td>/)
})

test('Categories and articles from the database, new product details, hidden products and old order links',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'shop-'))
 const password=randomUUID()
 const port=32000+Math.floor(Math.random()*8000)
 const child=spawn(process.execPath,['server.js'],{env:{SAKKAI_SKIP_ENV:'1',HOST:'127.0.0.1',PORT:String(port),DATA_DIR:dir,ADMIN_PASSWORD:password,PATH:process.env.PATH}})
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

 const store=await api('store')
 assert.deepEqual(Object.keys(store.categories),['pompa','filter','lampu','aerator','media'])
 assert.equal(store.articles.length,3)
 const html=await (await fetch(base+'/panduan/filter-akuarium-60-cm')).text()
 assert.match(html,/<h2>1\. Hitung volume air<\/h2>/)
 assert.match(html,/<a href="\/kategori\/filter">Filter<\/a> \/ Panduan/)
 assert.match(await (await fetch(base+'/panduan/perbedaan-aa501-aa502-aa503')).text(),/<table class="cmp"><tr><th><\/th><th><a href="\/produk\/AA-501">/)
 assert.equal((await fetch(base+'/markup.js')).status,200)

 await api('login',{email:'admin',password})
 const p=store.products.find(x=>x.slug==='AA-502')
 const base502={slug:p.slug,card:p.card,c:p.c,sub:p.sub,sim:p.sim,stock:p.stock,grams:Math.round(p.w*1000),photo:p.photo,spec:p.spec}
 const extra={short:'Filter tipis untuk akuarium kecil.',desc:'Deskripsi panjang.',gallery:['/images/AA-502.webp','https://cdn.example/a.webp'],
  specs:[{k:'Daya',v:'5 W'}],box:['Unit filter','Manual'],warranty:'Garansi resmi',dims:{l:20,w:10,h:15},
  market:{tokopedia:'https://www.tokopedia.com/sakkaipro/aa-502',shopee:''},gtin:'8991234567890',faq:[{q:'Bising?',a:'Tidak.'}],status:'tampil'}
 const saved=await api('product',{...base502,...extra,version:p.version})
 assert.equal(saved.gtin,'8991234567890')
 assert.deepEqual(saved.market,{tokopedia:'https://www.tokopedia.com/sakkaipro/aa-502'})
 // The current admin form does not send the new details: saving it keeps them.
 const again=await api('product',{...base502,sim:120000,version:saved.version})
 assert.equal(again.desc,'Deskripsi panjang.')
 assert.equal(again.sim,120000)
 for(const wrong of [{gtin:'123'},{market:{shopee:'https://evil.example/x'}},{status:'hapus'},{gallery:['http://x/a.webp']},{c:'tidak-ada'}])
  assert.equal((await api('product',{...base502,...wrong,version:again.version})).status,400,JSON.stringify(wrong))
 const ld=[...(await (await fetch(base+'/produk/AA-502')).text()).matchAll(/<script type="application\/ld\+json">([^<]*)<\/script>/g)].map(m=>JSON.parse(m[1])).find(x=>x['@type']==='Product')
 assert.equal(ld.gtin,'8991234567890')
 assert.equal(ld.image.length,3)

 // A hidden product leaves the shop, the sitemap and checkout; the admin still sees it.
 const hidden=await api('product',{...base502,status:'sembunyi',version:again.version})
 assert.ok((await api('store')).products.some(x=>x.slug==='AA-502'),'admin sees hidden products')
 cookie=''
 assert.ok(!(await api('store')).products.some(x=>x.slug==='AA-502'))
 assert.equal((await fetch(base+'/produk/AA-502')).status,404)
 assert.doesNotMatch(await (await fetch(base+'/sitemap.xml')).text(),/AA-502/)
 const order=await api('checkout',{request:randomUUID(),version:1,items:[{s:'AA-502',q:1}],total:1,city:'Jakarta',courier:'jne-reg',email:'b@example.org',name:'Pembeli',address:'Jl. Uji 12',hp:'081234567891'})
 assert.equal(order.status,409)
 assert.equal(hidden.status,'sembunyi')

 const r=await fetch(base+'/pesanan/SP-ABC123',{redirect:'manual'})
 assert.equal(r.status,301)
 assert.equal(r.headers.get('location'),'/cek-pesanan?id=SP-ABC123')
})
