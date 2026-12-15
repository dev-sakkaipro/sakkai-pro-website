import {test} from 'node:test'
import assert from 'node:assert/strict'
import {spawn,execFileSync} from 'node:child_process'
import {once} from 'node:events'
import {mkdtempSync,rmSync,readFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {randomUUID} from 'node:crypto'
import * as totp from '../totp.js'
import {page} from '../seo.js'

const seed=JSON.parse(readFileSync(new URL('../seed.json',import.meta.url)))
const products=seed.products
const data={products,cats:Object.fromEntries(seed.categories.map(c=>[c.key,c])),articles:seed.articles}

test('TOTP codes match RFC 6238 and work only once',()=>{
 const secret=totp.base32(Buffer.from('12345678901234567890'))
 assert.equal(totp.code(secret,1),'287082')
 assert.equal(totp.code(secret,Math.floor(1111111109/30)),'081804')
 assert.equal(totp.check(secret,'287082',-1,59000),1)
 assert.equal(totp.check(secret,'287082',1,59000),null)
 assert.equal(totp.check(secret,'000000',-1,59000),null)
 assert.equal(totp.check(secret,'28708',-1,59000),null)
})

test('Page table: real pages, private pages and missing pages',()=>{
 assert.equal(page('/',data).status,200)
 assert.equal(page('/produk/AA-501',data).index,true)
 assert.equal(page('/kategori/pompa',data).status,200)
 assert.equal(page('/keranjang',data).index,false)
 for(const p of ['/produk/nope','/kategori/x','/zzz','/produk/AA-501/x','/panduan/x'])assert.equal(page(p,data).status,404,p)
})

test('Server sends crawlable pages, sitemap, robots and admin 2FA',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'shop-'))
 const password=randomUUID()
 const port=32000+Math.floor(Math.random()*8000)
 const env={SAKKAI_SKIP_ENV:'1',HOST:'127.0.0.1',PORT:String(port),DATA_DIR:dir,ADMIN_PASSWORD:password,STORE_URL:'https://toko.example',PATH:process.env.PATH}
 const child=spawn(process.execPath,['server.js'],{env})
 child.stderr.pipe(process.stderr)
 t.after(async()=>{child.kill();await once(child,'exit');rmSync(dir,{recursive:true,force:true})})
 await once(child.stdout,'data')
 const base='http://127.0.0.1:'+port

 const r=await fetch(base+'/produk/AA-501')
 assert.equal(r.status,200)
 assert.equal(r.headers.get('x-robots-tag'),'noindex, nofollow')
 const html=await r.text()
 assert.match(html,/<title>Sakkai Pro AA-501[^<]*\| Sakkai Pro Official<\/title>/)
 assert.match(html,/<link rel="canonical" href="https:\/\/toko\.example\/produk\/AA-501">/)
 const ld=[...html.matchAll(/<script type="application\/ld\+json">([^<]*)<\/script>/g)].map(m=>JSON.parse(m[1]))
 const product=ld.find(x=>x['@type']==='Product')
 assert.equal(product.offers.priceCurrency,'IDR')
 assert.equal(product.sku,'SP-AA501')
 assert.match(html,/<main id="app" class="wrap">.*<h1>Sakkai Pro AA-501/s)

 assert.equal((await fetch(base+'/produk/tidak-ada')).status,404)
 assert.equal((await fetch(base+'/kategori/filter')).status,200)
 assert.equal((await fetch(base+'/admin/integrations')).status,200)
 assert.equal((await fetch(base+'/catalog.js')).status,200)
 assert.equal((await fetch(base+'/index.html',{redirect:'manual'})).status,301)
 assert.equal((await fetch(base+'/',{method:'POST'})).status,405)
 assert.equal(await (await fetch(base+'/robots.txt')).text(),'User-agent: *\nDisallow: /\n')
 const map=await (await fetch(base+'/sitemap.xml')).text()
 assert.match(map,/<loc>https:\/\/toko\.example\/produk\/AA-501<\/loc>/)
 assert.doesNotMatch(map,/keranjang|checkout|admin/)

 // Two-step sign-in: turning it on from the command line, then signing in with and without a code.
 const out=execFileSync(process.execPath,['server.js','2fa'],{env}).toString()
 const secret=out.match(/Kunci: ([A-Z2-7]+)/)[1]
 const login=body=>fetch(base+'/api/login',{method:'POST',headers:{'Content-Type':'application/json','X-Shop':'1'},body:JSON.stringify({email:'admin',password,...body})})
 assert.equal((await login({})).status,401)
 assert.equal((await login({code:'000000'})).status,401)
 const good=totp.code(secret,Math.floor(Date.now()/30000))
 assert.equal((await login({code:good})).status,200)
 assert.equal((await login({code:good})).status,401,'a code works only once')
})
