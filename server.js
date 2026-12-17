import {addressOK} from './providers.js'
import {setupProfiles} from './integrations.js'
import {page,render,sitemap,robots,siteUrl,indexing} from './seo.js'
import * as totp from './totp.js'
import {plan} from './catalog-import.js'
import { createServer } from 'node:http'
import { DatabaseSync } from 'node:sqlite'
import { randomBytes, scryptSync, timingSafeEqual, createHash } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const dir=process.env.DATA_DIR||'data', secure=process.env.SECURE_COOKIE==='1'
mkdirSync(dir,{recursive:true,mode:0o700})
const db=new DatabaseSync(dir+'/shop.sqlite')
db.exec(`PRAGMA journal_mode=WAL;
CREATE TABLE IF NOT EXISTS docs(kind TEXT,id TEXT,body TEXT,PRIMARY KEY(kind,id));
CREATE TABLE IF NOT EXISTS users(email TEXT PRIMARY KEY,salt TEXT,hash BLOB);
CREATE TABLE IF NOT EXISTS sessions(id TEXT PRIMARY KEY,email TEXT,expiry INTEGER);
CREATE TABLE IF NOT EXISTS orders(id TEXT PRIMARY KEY,owner TEXT,request TEXT UNIQUE,body TEXT);`)
const run=(sql,...args)=>db.prepare(sql).run(...args)
const one=(sql,...args)=>db.prepare(sql).get(...args)
const get=(kind,id='main')=>JSON.parse(one('select body from docs where kind=? and id=?',kind,id)?.body||'null')
const put=(kind,o,id='main')=>run('replace into docs values(?,?,?)',kind,id,JSON.stringify(o))
const all=sql=>db.prepare(sql).all().map(x=>JSON.parse(x.body))
const random=(n=32)=>randomBytes(n).toString('hex')
const digest=s=>createHash('sha256').update(s).digest('hex')
function atomic(fn){
 db.exec('BEGIN IMMEDIATE')
 try{const result=fn();db.exec('COMMIT');return result}
 catch(e){db.exec('ROLLBACK');throw e}
}
if(!get('shop'))atomic(()=>{
 const {products,cities,couriers}=JSON.parse(readFileSync('seed.json'))
 for(const p of products)put('product',{...p,version:1},p.slug)
 put('shop',{cities,couriers,wa:'',bank:'',contact:'',returns:'Hubungi toko dengan nomor pesanan dan foto produk untuk mengajukan retur.',live:false,version:1})
})
// Categories and articles live in the database so they can be edited from admin.
// A shop created before this change gets them from seed.json on its next start.
{
 const seed=JSON.parse(readFileSync('seed.json'))
 atomic(()=>{
  if(!one("select 1 from docs where kind='category'"))for(const c of seed.categories)put('category',{...c,version:1},c.key)
  if(!one("select 1 from docs where kind='article'"))for(const a of seed.articles)put('article',{...a,version:1},a.slug)
  for(const p of seed.pages)if(!get('page',p.key))put('page',{...p,version:1},p.key)
  // The two media filter products take the SKUs used in the owner's sheet and the research tables.
  for(const [slug,old,sku] of [['super-bio-magic-500','SP-SUPERBIOMAGIC5','SP-SBM500'],['nylon-mate-sponge-8d','SP-NYLONMATESPONG','SP-NM8D']]){
   const p=get('product',slug)
   if(p?.sku===old)put('product',{...p,sku},slug)
  }
 })
}
const categories=()=>all("select body from docs where kind='category'").sort((a,b)=>a.order-b.order||a.key.localeCompare(b.key))
const catMap=()=>Object.fromEntries(categories().map(c=>[c.key,c]))
const visible=p=>!!p&&(p.status??'tampil')==='tampil'
const pages=()=>all("select body from docs where kind='page'").sort((a,b)=>a.path.localeCompare(b.path))
const articles=()=>all("select body from docs where kind='article'").filter(visible).sort((a,b)=>a.order-b.order)
const profiles=setupProfiles({dir,get,put})
const providers=profiles.forMode
function account(email,password){
 const salt=random()
 run('insert or replace into users values(?,?,?)',email,salt,scryptSync(password,salt,64))
 run('delete from sessions where email=?',email)
}
if(!one("select email from users where email='admin'")||process.argv[2]==='reset'){
 const pass=process.env.ADMIN_PASSWORD||random(12)
 if(pass.length<12||pass.length>128)throw Error('ADMIN_PASSWORD must be 12–128 characters')
 account('admin',pass)
 if(!process.env.ADMIN_PASSWORD)console.log('Admin password (save now):',pass)
}
if(process.argv[2]==='2fa'){
 // Turns on two-step sign-in for the admin. Scan the link or type the key into an authenticator app.
 const secret=totp.newSecret()
 put('totp',{secret,last:-1})
 run("delete from sessions where email='admin'")
 console.log('Admin 2FA aktif. Masukkan kunci ini ke Google Authenticator / Authy (simpan juga di tempat aman):')
 console.log('Kunci:',secret)
 console.log('Link :',totp.uri(secret))
}
if(process.argv[2]==='2fa-off'){run("delete from docs where kind='totp'");run("delete from sessions where email='admin'");console.log('Admin 2FA dimatikan.')}
if(['reset','2fa','2fa-off'].includes(process.argv[2]))process.exit()
function check(ok,msg='Data tidak valid.',status=400){if(!ok)throw Object.assign(Error(msg),{status})}
function str(v,max=150,min=1){check(typeof v==='string'&&v.trim().length>=min&&v.length<=max);return v.trim()}
function num(v,max=1000000000,min=0){check(Number.isInteger(v)&&v>=min&&v<=max);return v}
function email(v){v=str(v).toLowerCase();check(/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v),'Periksa alamat email.');return v}
const buckets=new Map()
// Behind the HTTPS proxy on the same server every request arrives from 127.0.0.1, so the limits below
// would count all visitors together. With TRUST_PROXY=1 the address that the proxy added last to
// X-Forwarded-For is used instead, and only for connections from this machine.
const trustProxy=process.env.TRUST_PROXY==='1'
function clientIp(req){
 const peer=req.socket.remoteAddress||''
 if(!trustProxy||!/^(127\.|::1$|::ffff:127\.)/.test(peer))return peer
 return String(req.headers['x-forwarded-for']||'').split(',').map(s=>s.trim()).filter(Boolean).at(-1)||peer
}
function limit(key,n){
 let a=buckets.get(key)
 if(!a||a.until<Date.now()){a={count:0,until:Date.now()+60000};buckets.set(key,a)}
 check(++a.count<=n,'Terlalu banyak permintaan. Coba lagi dalam satu menit.',429)
}
setInterval(()=>{for(const [k,v] of buckets)if(v.until<Date.now())buckets.delete(k)
 run('delete from sessions where expiry<?',Date.now())},60000).unref()
// Product details added for the full product page and Google. Each one changes only when the
// request carries it, so the current admin form (which does not send them yet) keeps what is saved.
const MARKETS={tokopedia:/^https:\/\/(www\.)?tokopedia\.com\//,shopee:/^https:\/\/(www\.)?shopee\.co\.id\//,tiktok:/^https:\/\/(www\.|shop\.)?tiktok\.com\//}
const UPLOAD=/^\/uploads\/[a-f0-9]{64}\.(webp|jpg|png)$/
const photoOK=v=>/^https:\/\/[^\s"<>]+$/i.test(v)||/^\/images\/[\w+-]+\.webp$/.test(v)||UPLOAD.test(v)
const photoURL=v=>{v=str(v,500);check(photoOK(v),'Gunakan foto yang diunggah atau URL HTTPS.');return v}
const list=(v,max)=>{check(Array.isArray(v)&&v.length<=max);return v}
function extras(b){
 const o={}
 if('short' in b)o.short=str(b.short,200,0)
 if('desc' in b)o.desc=str(b.desc,5000,0)
 if('gallery' in b)o.gallery=list(b.gallery,8).map(photoURL)
 if('specs' in b)o.specs=list(b.specs,30).map(x=>({k:str(x?.k,60),v:str(x?.v,120)}))
 if('box' in b)o.box=list(b.box,20).map(x=>str(x,80))
 if('warranty' in b)o.warranty=str(b.warranty,300,0)
 if('dims' in b)o.dims=b.dims===null?null:{l:num(b.dims?.l,500,1),w:num(b.dims?.w,500,1),h:num(b.dims?.h,500,1)}
 if('market' in b){
  check(b.market&&typeof b.market==='object')
  o.market={}
  for(const k of Object.keys(MARKETS)){const v=str(b.market[k]??'',300,0);check(!v||MARKETS[k].test(v),'Periksa link marketplace.');if(v)o.market[k]=v}
 }
 if('gtin' in b){o.gtin=str(b.gtin,14,0);check(!o.gtin||/^(\d{8}|\d{12,14})$/.test(o.gtin),'Barcode harus 8, 12, 13, atau 14 angka.')}
 if('status' in b){check(['tampil','sembunyi','arsip'].includes(b.status),'Pilih status tampil.');o.status=b.status}
 if('faq' in b)o.faq=list(b.faq,10).map(x=>({q:str(x?.q,200),a:str(x?.a,1000)}))
 if('verified' in b)o.verified=b.verified===true
 return o
}
// Dates in Jakarta time, for "checked by the owner on".
const today=()=>new Date(Date.now()+7*3600000).toISOString().slice(0,10)
function saveCategory(b){
 const key=str(b.key,30)
 check(/^[a-z0-9][a-z0-9-]{1,29}$/.test(key),'Kode kategori: huruf kecil, angka, dan tanda minus.')
 const c=get('category',key)
 check((c?.version||0)===b.version,'Kategori berubah atau kode sudah ada. Muat ulang.',409)
 const out={key,name:str(b.name,40),title:str(b.title,120),desc:str(b.desc,400),order:num(b.order,999),version:b.version+1}
 put('category',out,key);return out
}
function deleteCategory(b){
 const key=str(b.key,30)
 check(get('category',key),'Kategori tidak ditemukan.',404)
 const used=all("select body from docs where kind='product'").filter(p=>p.c===key).length
 check(!used,'Kategori masih dipakai '+used+' produk. Pindahkan produknya dulu.',409)
 run("delete from docs where kind='category' and id=?",key);return {ok:true}
}
// Fixed pages (Tentang Kami, FAQ, Toko resmi, Syarat, Privasi): their text is edited, their address is not.
function savePage(b){
 const p=get('page',str(b.key,30))
 check(p,'Halaman tidak ditemukan.',404)
 check(p.version===b.version,'Halaman berubah. Muat ulang.',409)
 const out={...p,title:str(b.title,120),desc:str(b.desc,300),body:str(b.body,50000),version:p.version+1}
 put('page',out,p.key);return out
}
function saveArticle(b){
 const slug=str(b.slug,80)
 check(/^[a-z0-9][a-z0-9-]{2,79}$/.test(slug),'Alamat artikel: huruf kecil, angka, dan tanda minus.')
 const a=get('article',slug)
 check((a?.version||0)===b.version,'Artikel berubah atau alamat sudah ada. Muat ulang.',409)
 const cat=str(b.cat??'',30,0)
 check(!cat||get('category',cat),'Pilih kategori.')
 check(['tampil','sembunyi'].includes(b.status),'Pilih status tampil.')
 const out={slug,title:str(b.title,120),metaTitle:str(b.metaTitle,120),desc:str(b.desc,300),kicker:str(b.kicker,30),cardTitle:str(b.cardTitle,120),teaser:str(b.teaser,200),
  crumb:str(b.crumb,40),cat:cat||null,wide:b.wide===true,order:num(b.order,999),status:b.status,body:str(b.body,50000),version:b.version+1}
 put('article',out,slug);return out
}
// Photos uploaded from admin: JPEG, PNG or WebP up to 5 MB, checked by their first bytes and
// stored under the data folder with the SHA-256 of their content as the name.
const KINDS={'image/jpeg':['jpg',b=>b[0]===0xff&&b[1]===0xd8&&b[2]===0xff],'image/png':['png',b=>b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))],'image/webp':['webp',b=>b.toString('latin1',0,4)==='RIFF'&&b.toString('latin1',8,12)==='WEBP']}
mkdirSync(dir+'/uploads',{recursive:true,mode:0o700})
function storeUpload(type,body){
 const kind=KINDS[type]
 check(kind&&kind[1](body),'Gunakan foto JPG, PNG, atau WebP.',415)
 const name=createHash('sha256').update(body).digest('hex')+'.'+kind[0]
 if(!existsSync(dir+'/uploads/'+name))writeFileSync(dir+'/uploads/'+name,body,{mode:0o600})
 return {url:'/uploads/'+name}
}
function saveProduct(b){
 const slug=str(b.slug,50)
 check(/^[a-zA-Z0-9][a-zA-Z0-9_-]*$/.test(slug),'Gunakan kode tanpa spasi.')
 const p=get('product',slug)
 check((p?.version||0)===b.version,'Produk berubah atau kode sudah ada. Muat ulang.',409)
 check(Object.hasOwn(catMap(),String(b.c)),'Pilih kategori.')
 const photo=str(b.photo,500,0)
 check(!photo||photo===p?.photo||photoOK(photo),'Gunakan foto yang diunggah atau URL HTTPS.')
 const card=str(b.card,100),m=p?.m||slug
 const product={...p,slug,m,sku:p?.sku||'SP-'+slug,card,title:p?.card===card?p.title:'Sakkai Pro '+card,t:p?.card===card?p.t:card,c:b.c,sub:str(b.sub,60),spec:str(b.spec,1500,0),photo,stock:num(b.stock,1000000),sim:num(b.sim,1e9,1),w:num(b.grams,100000,1)/1000,...extras(b),version:b.version+1}
 if(product.verified&&!p?.verified)product.verifiedAt=today()
 if(!product.verified)delete product.verifiedAt
 put('product',product,slug)
 return product
}
// Admin → Produk → Impor data: the first call shows what would change, the second (apply) saves
// the rows the admin ticked. Both run the same plan on the products as they are at that moment.
function importRows(b){
 check(['owner','riset'].includes(b.mode),'Pilih sumber data.')
 const rows=list(b.rows,500).map(r=>{
  check(r&&typeof r==='object'&&!Array.isArray(r))
  const o={}
  for(const [k,v] of Object.entries(r))if(/^[a-z0-9]{1,60}$/.test(k)&&typeof v==='string')o[k]=v.slice(0,2000)
  return o
 })
 const compute=()=>plan(b.mode,rows,all("select body from docs where kind='product'"),today())
 if(b.apply!==true)return {rows:compute()}
 const pick=new Set(list(b.pick,500).map(i=>num(i,499)))
 return atomic(()=>{
  let saved=0
  for(const r of compute()){
   if(!pick.has(r.n)||r.error||!r.changes.length)continue
   const p=get('product',r.slug)
   put('product',{...p,...r.set,version:p.version+1},p.slug);saved++
  }
  return {saved}
 })
}
// Admin → Produk → Foto massal: main photo and gallery for many products at once.
function savePhotos(b){
 const items=list(b.items,200)
 for(const it of items){
  const p=get('product',str(it?.slug,50))
  check(p,'Produk '+it?.slug+' tidak ditemukan.',404)
  put('product',{...p,photo:photoURL(it.photo),gallery:list(it.gallery??[],8).map(photoURL),version:p.version+1},p.slug)
 }
 return {saved:items.length}
}
function configure(b,shop){
 check(shop.version===b.version,'Muat ulang pengaturan.',409)
 const wa=str(b.wa,16,0),bank=str(b.bank,500,0),contact=str(b.contact,500,0),returns=str(b.returns,1000),live=b.live===true,notify=str(b.notify??'',120,0).toLowerCase()
 check(!notify||addressOK(notify),'Periksa email notifikasi admin.')
 const stores={}
 for(const k of Object.keys(MARKETS)){const v=str(b.stores?.[k]??'',300,0);check(!v||MARKETS[k].test(v),'Periksa link toko marketplace.');if(v)stores[k]=v}
 check(!wa||/^62\d{8,13}$/.test(wa),'Gunakan nomor WhatsApp berawalan 62.')
 if(live!==shop.live)check(!all('select body from orders').some(o=>o.status==='pending'),'Selesaikan atau batalkan pesanan yang menunggu pembayaran sebelum berganti mode.')
 const {services}=providers(live)
 check(!live||((services.mid||bank)&&contact&&wa),'Lengkapi rekening, kontak, dan WhatsApp.')
 const cities=Object.create(null)
 for(const [name,zone] of Object.entries(b.cities||{})){
 check(/^[\p{L} .'-]{2,60}$/u.test(name),'Periksa nama kota.')
 cities[name]=num(zone,4,1)
 }
 check(Object.keys(cities).length>0)
 const couriers=shop.couriers.map((c,i)=>({...c,r:[0,...[1,2,3,4].map(z=>num(b.rates[i][z],10000000))]}))
 for(const z of Object.values(cities))check(couriers.some(c=>c.r[z]),'Setiap zona perlu kurir aktif.')
 put('shop',{wa,bank,contact,returns,live,cities,couriers,notify,stores,version:shop.version+1})
 return {ok:true}
}
const readOrder=id=>JSON.parse(one('select body from orders where id=?',str(id))?.body||'null')
function save(o){run('update orders set body=? where id=?',JSON.stringify(o),o.id);return o}
db.exec('CREATE TABLE IF NOT EXISTS mail(id TEXT PRIMARY KEY, payload TEXT, due INTEGER, attempts INTEGER)')
db.exec('CREATE TABLE IF NOT EXISTS resets(id TEXT PRIMARY KEY, email TEXT, expiry INTEGER)')
// Forgotten password: a one-hour link by email. The answer is the same whether or not the
// address has an account, so the form cannot be used to find out who shops here.
function forgot(b,shop,base){
 const to=email(b.email)
 const {services}=providers(shop.live)
 if(services.gmail&&to!=='admin'&&one('select 1 from users where email=?',to)){
  run('delete from resets where email=? or expiry<?',to,Date.now())
  const token=random()
  run('insert into resets values(?,?,?)',digest(token),to,Date.now()+3600000)
  const link=base+'/akun/atur-sandi?token='+token
  const title=(shop.live?'':'[UJI] ')+'Atur ulang kata sandi Sakkai Pro'
  const body=[title,'','Buka tautan ini untuk membuat kata sandi baru. Tautan berlaku 1 jam dan hanya bisa dipakai sekali.',link,'',
   'Abaikan email ini jika Anda tidak memintanya.','Sakkai Pro'].join('\r\n')
  run('insert or ignore into mail values(?,?,?,0)','reset-'+digest(token).slice(0,24),JSON.stringify({live:shop.live,to,title,body}),Date.now())
  setImmediate(sendQueue)
 }
 return {ok:true,mail:services.gmail}
}
function resetPassword(b){
 const pass=b.password;check(typeof pass==='string'&&pass.length>=8&&pass.length<=128,'Gunakan 8–128 karakter.')
 const row=one('select * from resets where id=? and expiry>?',digest(str(b.token,64,64)),Date.now())
 check(row,'Tautan sudah kedaluwarsa atau sudah dipakai. Minta tautan baru.',410)
 run('delete from resets where email=?',row.email)
 account(row.email,pass)
 return {ok:true}
}
function enqueue(o){
 const {services,letter}=providers(o.live)
 if(services.gmail){
  run('insert or ignore into mail values(?,?,?,0)',o.id+'-'+o.status,JSON.stringify(letter(o)),Date.now())
  const to=get('shop').notify
  if(to&&['pending','paid'].includes(o.status))run('insert or ignore into mail values(?,?,?,0)',o.id+'-admin-'+o.status,JSON.stringify(adminLetter(o,to)),Date.now())
  setImmediate(sendQueue)
 }
}
// Sent to the shop's own address: a new order, then its payment, with what is needed to pack it.
function adminLetter(o,to){
 const what=o.status==='paid'?'Pembayaran diterima, siap dikemas':'Pesanan baru, menunggu pembayaran'
 const title=(o.live?'':'[UJI] ')+'[Admin] '+what+' - '+o.id
 const url=providers(o.live).url
 const body=[title,'',...o.items.map(i=>i.card+' ('+i.sku+') x '+i.q),'Total Rp'+o.total.toLocaleString('id-ID')+' termasuk ongkir',
  'Kurir: '+o.courier,'Penerima: '+o.name+', '+o.hp,o.address+', '+o.city+(o.postal?' '+o.postal:''),'',
  url?url+'/admin/orders':'Buka panel admin, menu Pesanan.','Sakkai Pro'].join('\r\n')
 return {live:o.live,to,title,body}
}
let busy=false
async function sendQueue(){
 if(busy)return
 busy=true
 try{
  for(let i=0;i<10;i++){
   const m=one("select * from mail where due<=? and json_extract(payload,'$.live') in (?,?) order by rowid limit 1",Date.now(),providers(false).services.gmail?0:-1,providers(true).services.gmail?1:-1)
   if(!m)break
   try{
    const msg=JSON.parse(m.payload)
    await providers(msg.live).deliver(msg)
    run('delete from mail where id=?',m.id)
   }catch{
    run('update mail set attempts=attempts+1,due=? where id=?',Date.now()+Math.min(3600000,30000*2**m.attempts),m.id)
    console.warn('Gmail delivery delayed',m.id)
   }
  }
 }finally{busy=false}
}
setInterval(sendQueue,10000).unref()
async function quote(b,shop){
 const {services,rates}=providers(shop.live)
 check(services.bite&&/^[1-9]\d{4}$/.test(String(b.postal)),'Masukkan kode pos 5 angka.')
 check(Array.isArray(b.items)&&b.items.length&&b.items.length<=100)
 const lines=b.items.map(({s,q})=>{
  const p=get('product',str(s))
  check(visible(p)&&p.stock>=num(q,99,1),'Periksa stok.')
  return {card:p.card,price:p.sim,grams:Math.round(p.w*1000),q}
 })
 return rates(b.postal,lines)
}
const locks=new Map()
function once(id,fn){
 if(!locks.has(id))locks.set(id,Promise.resolve().then(fn).finally(()=>locks.delete(id)))
 return locks.get(id)
}
async function startPayment(order){
 if(!order.mid||order.status!=='pending'||order.payURL)return order
 return once('pay'+order.id,async()=>{
  const before=readOrder(order.id)
  if(before.status!=='pending'||before.payURL)return before
  before.paymentStarted=Date.now()
  save(before)
  const link=await providers(before.live).snap(before)
  const o=readOrder(order.id)
  if(o.status==='pending'){o.payURL=link;save(o)}
  return o
 })
}
async function verify(o){
 if(!o.mid||o.status!=='pending')return o
 return once('verify'+o.id,async()=>{
  const status=await providers(o.live).paymentStatus(o)
  const current=readOrder(o.id)
  if(locks.has('pay'+o.id)||current.paymentStarted!==o.paymentStarted)return current
  return current.status==='pending'&&status!=='pending'?atomic(()=>update({id:o.id,status},true)):current
 })
}
// Reconcile older orders even when the browser closes before a notification.
let cursor=0,checking=false
setInterval(async()=>{
 if(checking||(!providers(true).services.mid&&!providers(false).services.mid))return
 checking=true
 try{
  const rows=db.prepare("select rowid,body from orders where rowid>? and json_extract(body,'$.status')='pending' and json_extract(body,'$.mid')=1 order by rowid limit 8").all(cursor)
  for(const row of rows){
   cursor=row.rowid
   const o=JSON.parse(row.body)
   if(!providers(o.live).services.mid||Date.now()-o.created<60000)continue
   try{await verify(o)}catch{console.warn('Midtrans status pending verification',o.id)}
  }
  if(rows.length<8)cursor=0
 }finally{checking=false}
},60000).unref()
async function buy(b,user,shop){
 const previous=one('select body from orders where request=?',str(b.request,36,36))
 if(previous)return JSON.parse(previous.body)
 const {services}=providers(shop.live)
 const service=services.bite?(await quote(b,shop)).find(r=>r.id===b.courier):null
 check(!services.bite||service,'Tarif berubah. Cek ongkir kembali.')
 const o=atomic(()=>checkout(b,user,get('shop'),service))
 try{return await startPayment(o)}catch{return readOrder(o.id)}
}
async function booking(id){
 return once('ship'+id,async()=>{
  const o=readOrder(id)
  check(o?.service&&['packed','shipped'].includes(o.status),'Pesanan harus dikemas terlebih dahulu.')
  check(!o.bookingStarted||o.booking,'Cek pesanan di dasbor Biteship sebelum mencoba lagi.',409)
  const {services,shipment}=providers(o.live)
  check(services.bite)
  if(!o.booking){o.bookingStarted=true;save(o)}
  const data=await shipment(o)
  check(data.id,'Periksa hasil pemesanan di Biteship.')
  return atomic(()=>{
   const current=readOrder(id)
   current.booking=String(data.id)
   current.shippingStatus=String(data.status||'confirmed')
   if(data.courier?.waybill_id)current.resi=String(data.courier.waybill_id)
   save(current)
   if(current.status==='packed'&&current.resi&&['picked','in_transit','dropping_off','delivered'].includes(data.status))
    update({id,status:'shipped',resi:current.resi},true)
   if(readOrder(id).status==='shipped'&&data.status==='delivered')update({id,status:'done'},true)
   return readOrder(id)
  })
 })
}

function checkout(b,user,shop,service){
 const {services}=providers(shop.live)
 const request=str(b.request,36,36)
 const prior=one('select body from orders where request=?',request)
 if(prior)return JSON.parse(prior.body)
 check(b.version===shop.version,'Pengaturan toko berubah. Muat ulang.',409)
 const name=str(b.name,100,2),hp=str(b.hp,24).replace(/[ -]/g,''),address=str(b.address,500,8),city=str(b.city)
 check(/^\+?\d{9,16}$/.test(hp),'Periksa nomor HP.')
 const z=shop.cities[city],c=shop.couriers.find(c=>c.id===b.courier)
 check(service||c?.r[z]>0,'Pilih kurir dan kota.')
 check(Array.isArray(b.items)&&b.items.length&&b.items.length<=100)
 let sub=0,g=0
 const seen=new Set()
 const items=b.items.map(({s,q})=>{
  const p=get('product',str(s));num(q,99,1)
  check(visible(p)&&!seen.has(s)&&p.stock>=q,'Stok tidak cukup. Periksa keranjang.',409)
  seen.add(s);p.stock-=q;p.version++;put('product',p,s)
  sub+=p.sim*q;g+=Math.round(p.w*1000)*q
  return {s,q,card:p.card,sku:p.sku,price:p.sim,grams:Math.round(p.w*1000)}
 })
 const ship=service?.price??c.r[z]*Math.ceil(g/1000),total=sub+ship
 check(b.total===total,'Harga berubah. Muat ulang sebelum melanjutkan.',409)
 const id='SP-'+random(7).toUpperCase(),created=Date.now()
 check(addressOK(email(b.email)),'Periksa email.')
 const order={id,mid:services.mid,service,postal:service?String(b.postal):'',created,items,sub,ship,total,name,hp,address,city,email:email(b.email),courier:service?.n??c.n,eta:service?.eta??c.e[z],live:shop.live,bank:shop.live&&!services.mid?shop.bank:'',status:'pending',history:[{time:created,status:'pending'}]}
 run('insert into orders values(?,?,?,?)',id,user,request,JSON.stringify(order))
 enqueue(order);return order
}
function update(b,verified=false){
 const o=JSON.parse(one('select body from orders where id=?',str(b.id))?.body||'null')
 const next={pending:['paid','cancelled'],paid:['packed'],packed:['shipped'],shipped:['done']}
 check(o&&next[o.status]?.includes(b.status),'Status sudah berubah.',409)
 if(!verified){
  check(!(o.mid&&o.status==='pending'),'Periksa pembayaran via Midtrans.')
  check(!(o.service&&o.status==='packed'&&(!o.booking||!o.resi||b.resi!==o.resi)),'Periksa resi Biteship.')
 }
 if(b.status==='shipped')o.resi=str(b.resi,80,3)
 if(b.status==='cancelled')for(const {s,q} of o.items){
 const p=get('product',s);p.stock+=q;p.version++;put('product',p,s)
 }
 o.status=b.status;o.history.push({time:Date.now(),status:o.status})
 run('update orders set body=? where id=?',JSON.stringify(o),o.id)
 enqueue(o);return o
}
const sessionId=req=>digest(req.headers.cookie?.match(/(?:^|; *)sp=([a-f0-9]+)/)?.[1]||'')
const sessionUser=req=>one('select email from sessions where id=? and expiry>?',sessionId(req),Date.now())?.email||null
async function api(path,b,req,res){
 const sid=sessionId(req)
 const user=sessionUser(req)
 const admin=user==='admin',shop=get('shop')
 const {services}=providers(shop.live)
 const cookie=(v,age)=>res.setHeader('Set-Cookie','sp='+v+'; HttpOnly; SameSite=Lax; Path=/; Max-Age='+age+(secure?'; Secure':''))
 const ip=clientIp(req)
 if(path==='/api/store'){
 const {bank,...settings}=shop;settings.services=services
 const products=all("select body from docs where kind='product'")
 return {products:admin?products:products.filter(visible).map(({source,...p})=>p),categories:catMap(),articles:articles(),pages:pages(),settings,user}
 }
 if(path==='/api/forgot'){limit(ip+'forgot',5);return forgot(b,shop,ownBase(shop.live))}
 if(path==='/api/reset'){limit(ip+'reset',10);return atomic(()=>resetPassword(b))}
 if(path==='/api/logout'){run('delete from sessions where id=?',sid);cookie('',0);return {}}
 if(path==='/api/login'||path==='/api/register'){
 limit(ip+'login',20)
 const id=b.email==='admin'&&path==='/api/login'?'admin':email(b.email)
 const pass=b.password;check(typeof pass==='string'&&pass.length>=8&&pass.length<=128,'Gunakan 8–128 karakter.')
 const u=one('select * from users where email=?',id)
 if(path==='/api/register'){check(!u,'Email sudah terdaftar.');account(id,pass)}
 else check(u&&timingSafeEqual(scryptSync(pass,u.salt,64),u.hash),'Akun atau kata sandi salah.',401)
 const second=id==='admin'&&get('totp')
 if(second){
  limit('admin-2fa',10)
  const step=totp.check(second.secret,b.code,second.last)
  check(step!==null,'Kode 2FA salah atau sudah dipakai. Ambil kode baru dari aplikasi Authenticator.',401)
  put('totp',{...second,last:step})
 }
 const token=random(),age=id==='admin'?28800:604800
 run('delete from sessions where id=?',sid)
 run('insert into sessions values(?,?,?)',digest(token),id,Date.now()+age*1000);cookie(token,age)
 return {user:id}
 }
 if(path==='/api/rates'){limit(ip+'quote',30);return quote(b,shop)}
 if(path==='/api/checkout'){limit(ip+'buy',30);return buy(b,user,shop)}
 if(path==='/api/track'){
 limit(ip+'track',60)
 const row=one('select * from orders where id=?',str(b.id).toUpperCase())
 const o=JSON.parse(row?.body||'null')
 check(o&&(admin||(user&&row.owner===user)||o.email===String(b.email).trim().toLowerCase()),'Nomor pesanan atau email tidak cocok.',404)
 if(o.mid&&o.status==='pending'){
  if(!o.payURL)try{const current=await verify(o);return await startPayment(current)}catch{return o}
  try{return await verify(o)}catch{return o}
 }
 return o
 }
 check(user,'Silakan masuk.',401)
 if(path==='/api/history')return db.prepare('select body from orders where owner=? order by rowid desc').all(user).map(r=>JSON.parse(r.body))
 check(admin,'Khusus admin.',403)
 if(path==='/api/integrations'){
  return {version:shop.version,active:shop.live,profiles:[profiles.summary(false),profiles.summary(true)]}
 }
 if(path==='/api/integrations/save'){
  check(shop.version===b.version,'Pengaturan berubah. Muat ulang halaman.',409)
  const next=profiles.prepare(b)
  const activeOrders=all('select body from orders').filter(o=>o.live===b.live&&!['cancelled','done'].includes(o.status))
  check(next.services.mid||!activeOrders.some(o=>o.mid&&o.status==='pending'),'Selesaikan pembayaran Midtrans yang tertunda sebelum menonaktifkan layanan.',409)
  check(next.services.bite||!activeOrders.some(o=>o.service),'Selesaikan pesanan Biteship sebelum menonaktifkan layanan.',409)
  check(!shop.live||!b.live||next.services.mid||shop.bank,'Lengkapi rekening di Pengaturan sebelum beralih ke transfer manual.')
  atomic(()=>{next.persist();put('shop',{...shop,version:shop.version+1})})
  next.activate()
  setImmediate(sendQueue)
  return {ok:true}
 }
 if(path==='/api/integrations/test-mail'){
  check(typeof b.live==='boolean'&&shop.version===b.version,'Muat ulang pengaturan.',409)
  limit(ip+'mailtest',3)
  return providers(b.live).testMail()
 }
 if(path==='/api/verify'){const o=readOrder(b.id);check(o?.mid);return verify(o)}
 if(path==='/api/book')return booking(str(b.id))
 if(path==='/api/reconcile'){
  const o=readOrder(b.id)
  check(o?.bookingStarted&&!o.booking&&o.status==='packed'&&!locks.has('ship'+o.id))
  if(b.booking){
   const external=await providers(o.live).shipment({...o,booking:str(b.booking)})
   check(external.reference_id===o.id&&external.id===b.booking,'Referensi tidak sesuai.')
   o.booking=b.booking
  }else o.bookingStarted=false
  return save(o)
 }
 if(path==='/api/admin')return {shop,services,mail:one('select count(*) as count from mail').count,orders:all('select body from orders order by rowid desc'),
  categories:categories(),articles:all("select body from docs where kind='article'").sort((a,b)=>a.order-b.order),pages:pages()}
 if(path==='/api/category')return atomic(()=>saveCategory(b))
 if(path==='/api/category-delete')return atomic(()=>deleteCategory(b))
 if(path==='/api/article')return atomic(()=>saveArticle(b))
 if(path==='/api/page')return atomic(()=>savePage(b))
 if(path==='/api/product')return atomic(()=>saveProduct(b))
 if(path==='/api/import')return importRows(b)
 if(path==='/api/photos')return atomic(()=>savePhotos(b))
 if(path==='/api/hide-unverified')return atomic(()=>{
  const hidden=all("select body from docs where kind='product'").filter(p=>visible(p)&&!p.verified)
  for(const p of hidden)put('product',{...p,status:'sembunyi',version:p.version+1},p.slug)
  return {hidden:hidden.length}
 })
 if(path==='/api/settings')return configure(b,shop)
 if(path==='/api/status')return atomic(()=>update(b))
 check(false,'Tidak ditemukan.',404)
}
const port=Number(process.env.PORT||3000),host=process.env.HOST||'127.0.0.1'
// Links in emails use the shop's own address (STORE_URL), never the Host header of a request.
const ownBase=live=>providers(live).url||'http://'+(host==='0.0.0.0'?'127.0.0.1':host)+':'+port
createServer(async(req,res)=>{
 res.setHeader('Cache-Control','no-store')
 res.setHeader('X-Content-Type-Options','nosniff')
 res.setHeader('Referrer-Policy','no-referrer')
 res.setHeader('Content-Security-Policy',"default-src 'self'; img-src 'self' data: https:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; object-src 'none'")
 try{
 let path=req.url.split('?')[0]
 if(path==='/api/upload'){
 res.setHeader('Content-Type','application/json')
 const type=String(req.headers['content-type']||'')
 check(req.method==='POST'&&req.headers['x-shop']==='1'&&Object.hasOwn(KINDS,type),'Permintaan tidak valid.',403)
 check(sessionUser(req)==='admin','Khusus admin.',403)
 limit(clientIp(req)+'upload',60)
 let size=0,chunks=[]
 for await(const part of req){size+=part.length;check(size<=5*1024*1024,'Foto maksimal 5 MB.',413);chunks.push(part)}
 return res.end(JSON.stringify(storeUpload(type,Buffer.concat(chunks))))
 }
 if(path.startsWith('/api/')){
 res.setHeader('Content-Type','application/json')
 const hook=path==='/api/midtrans/notification'
 check(req.method==='POST'&&(hook||(req.headers['content-type']==='application/json'&&req.headers['x-shop']==='1')),'Permintaan tidak valid.',403)
 let size=0,chunks=[]
 const max=path==='/api/import'||path==='/api/photos'?1048576:65536
 for await(const part of req){size+=part.length;check(size<max,'Data terlalu besar.',413);chunks.push(part)}
 const b=JSON.parse(Buffer.concat(chunks));check(b&&typeof b==='object')
 if(hook){
  const o=readOrder(b.order_id)
  check(o&&providers(o.live).signed(b),'Invalid notification',403)
  check(o?.mid&&o.total===Number(b.gross_amount))
  await verify(o)
  return res.end('{"ok":true}')
 }
 return res.end(JSON.stringify(await api(path,b,req,res)))
 }
 check(req.method==='GET'||req.method==='HEAD','Metode tidak didukung.',405)
 if(!indexing())res.setHeader('X-Robots-Tag','noindex, nofollow')
 const mime={'/store.js':'text/javascript','/admin.js':'text/javascript','/catalog.js':'text/javascript','/markup.js':'text/javascript','/admin-catalog.js':'text/javascript','/admin-ui.js':'text/javascript','/sheet.js':'text/javascript','/shop.css':'text/css'}[path]||(/^\/images\/[\w+-]+\.webp$/.test(path)?'image/webp':null)
 if(mime){res.setHeader('Content-Type',mime);return res.end(readFileSync('public'+path))}
 const up=path.match(UPLOAD)
 if(up){
  check(existsSync(dir+path),'Tidak ditemukan.',404)
  res.setHeader('Content-Type',{webp:'image/webp',jpg:'image/jpeg',png:'image/png'}[up[1]])
  res.setHeader('Cache-Control','public, max-age=31536000, immutable')
  return res.end(readFileSync(dir+path))
 }
 const base=providers(get('shop').live).url||siteUrl(req)
 if(path==='/robots.txt'){res.setHeader('Content-Type','text/plain; charset=utf-8');return res.end(robots(base))}
 const data={products:all("select body from docs where kind='product'").filter(visible),cats:catMap(),articles:articles(),pages:pages(),stores:get('shop').stores||{}}
 if(path==='/sitemap.xml'){res.setHeader('Content-Type','application/xml; charset=utf-8');return res.end(sitemap(base,data))}
 // Old order links (/pesanan/SP-…) open the order check page.
 const old=path.match(/^\/pesanan\/(SP-[A-F0-9]+)\/?$/)
 if(old){res.writeHead(301,{location:'/cek-pesanan?id='+old[1]});return res.end()}
 if(path==='/index.html'){res.writeHead(301,{location:'/'});return res.end()}
 // Every other address is a page of the shop: send index.html with that page's title, description and content.
 const info=page(path,data)
 res.statusCode=info.status
 res.setHeader('Content-Type','text/html; charset=utf-8')
 res.end(render(readFileSync('public/index.html','utf8'),info,base,path))
 }catch(e){
 res.statusCode=e.status||((e instanceof SyntaxError||e instanceof TypeError)?400:500)
 if(res.statusCode===500)console.error(e)
 res.end(JSON.stringify({error:e.status?e.message:'Permintaan gagal. Periksa data Anda.'}))
 }
}).listen(port,host,()=>console.log('Sakkai Pro http://'+host+':'+port+'  /admin'))
