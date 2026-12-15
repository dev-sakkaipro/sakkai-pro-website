import {createHash,timingSafeEqual} from 'node:crypto'
import tls from 'node:tls'
import {createInterface} from 'node:readline'
import {existsSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
function envFileEnabled(){return process.env.SAKKAI_SKIP_ENV!=='1'}
const file=fileURLToPath(new URL('.env',import.meta.url))
if(envFileEnabled()&&existsSync(file)) process.loadEnvFile(file)
export const addressOK=v=>/^[a-z0-9._%+'-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(v)
export function fail(message,status=502){throw Object.assign(Error(message),{status})}
export function createProviders(env){
const live=env.PROVIDER_MODE==='production'
const key=env.MIDTRANS_SERVER_KEY||'', shipKey=env.BITESHIP_API_KEY||''
const from=env.GMAIL_USER||'', pass=(env.GMAIL_APP_PASSWORD||'').replace(/\s/g,'')
const origin=env.ORIGIN_POSTAL_CODE
const suffix=live?'':'.sandbox'
const url=env.STORE_URL?.replace(/\/$/,'')
const services={mid:!!key,bite:!!shipKey,gmail:!!from&&!!pass,live}
function requireConfig(ok,field){if(!ok)fail('Periksa konfigurasi '+field+'.',400)}
if(key)requireConfig(key.startsWith(live?'Mid-server-':'SB-Mid-server-'),'Server Key Midtrans untuk mode ini')
if(shipKey){
 requireConfig(shipKey.startsWith(live?'biteship_live.':'biteship_test.'),'API Key Biteship untuk mode ini')
 requireConfig(/^[1-9]\d{4}$/.test(origin)&&env.ORIGIN_NAME&&env.ORIGIN_ADDRESS&&/^\+?\d{9,16}$/.test(env.ORIGIN_PHONE),'nama, telepon, alamat, dan kode pos gudang')
}
if(from||pass)requireConfig(addressOK(from)&&pass.length===16,'email Gmail dan App Password 16 karakter')
if(url)requireConfig(/^https:\/\/[a-z0-9.-]+(:\d+)?$/i.test(url),'STORE_URL')
function compatible(mode){
 if((key||shipKey||services.gmail)&&live!==mode)fail('Mode toko dan layanan berbeda. Periksa pengaturan admin.')
}
async function request(url,Authorization,body){
 const provider=url.includes('biteship.com')?'Biteship':'Midtrans'
 try{
  const r=await fetch(url,{method:body?'POST':'GET',headers:{Authorization,Accept:'application/json','Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(12000),redirect:'error'})
  const data=await r.json()
  if(url.endsWith('/status')&&String(data.status_code)==='404'&&[200,404].includes(r.status))return {unselected:true}
  if(!r.ok||data.success===false)throw Error()
  return data
 }catch{fail(provider+' tidak dapat memproses permintaan. Periksa konfigurasi atau coba lagi.')}
}
const auth='Basic '+Buffer.from(key+':').toString('base64')
async function snap(o){
 compatible(o.live)
 if(!key)fail('Midtrans belum dikonfigurasi.')
 const base='https://app'+suffix+'.midtrans.com'
 const data=await request(base+'/snap/v1/transactions',auth,{
  transaction_details:{order_id:o.id,gross_amount:o.total},
  customer_details:{first_name:o.name.slice(0,40),email:o.email,phone:o.hp},
  page_expiry:{duration:1,unit:'hours'},
  enabled_payments:['other_qris','bca_va','bni_va','bri_va','permata_va','cimb_va','echannel'],
  ...(url?{callbacks:{finish:url+'/?order='+o.id}}:{})
 })
 if(!data.redirect_url?.startsWith(base+'/snap/'))fail('Tautan pembayaran tidak tersedia.')
 return data.redirect_url
}
function signed(b){
 if(!key||typeof b.signature_key!=='string'||!/^[a-f0-9]{128}$/i.test(b.signature_key))return false
 const hash=createHash('sha512').update(String(b.order_id)+b.status_code+b.gross_amount+key).digest()
 return timingSafeEqual(hash,Buffer.from(b.signature_key,'hex'))
}
async function paymentStatus(o){
 compatible(o.live)
 if(!key)fail('Midtrans belum dikonfigurasi.')
 const v=await request('https://api'+suffix+'.midtrans.com/v2/'+o.id+'/status',auth)
 if(v.unselected)return o.paymentStarted&&Date.now()-o.paymentStarted>7200000?'cancelled':'pending'
 if(v.order_id!==o.id||Number(v.gross_amount)!==o.total||(v.currency&&v.currency!=='IDR'))fail('Detail pembayaran tidak sesuai.')
 if(v.transaction_status==='settlement'&&(!v.fraud_status||v.fraud_status==='accept'))return 'paid'
 if(['expire','cancel','deny'].includes(v.transaction_status))return 'cancelled'
 return 'pending'
}
const bite=(path,body)=>request('https://api.biteship.com/v1/'+path,shipKey,body)
const goods=items=>items.map(i=>({name:i.card,value:i.price,quantity:i.q,weight:i.grams}))
async function rates(postal,items){
 const result=await bite('rates/couriers',{origin_postal_code:+origin,destination_postal_code:+postal,couriers:'jne,tiki,jnt',items:goods(items)})
 return (result.pricing||[]).filter(p=>['jne','tiki','jnt'].includes(p.courier_code)&&/^[\w-]+$/.test(p.courier_service_code)&&Number.isSafeInteger(p.price)&&p.price>0).map(p=>({
  id:p.courier_code+':'+p.courier_service_code,n:p.courier_name+' '+p.courier_service_name,
  eta:String(p.duration||'—'),price:p.price,company:p.courier_code,type:p.courier_service_code
 }))
}
async function shipment(o){
 compatible(o.live)
 if(!shipKey)fail('Biteship belum dikonfigurasi.')
 if(o.booking)return bite('orders/'+encodeURIComponent(o.booking))
 return bite('orders',{
  origin_contact_name:env.ORIGIN_NAME,origin_contact_phone:env.ORIGIN_PHONE,
  origin_address:env.ORIGIN_ADDRESS,origin_postal_code:+origin,
  destination_contact_name:o.name,destination_contact_phone:o.hp,destination_contact_email:o.email,
  destination_address:o.address+', '+o.city,destination_postal_code:+o.postal,
  courier_company:o.service.company,courier_type:o.service.type,delivery_type:'now',
  reference_id:o.id,items:goods(o.items)
 })
}
const messages={pending:'Pesanan diterima',paid:'Pembayaran diterima',packed:'Pesanan dikemas',shipped:'Pesanan dikirim',done:'Pesanan selesai',cancelled:'Pesanan dibatalkan'}
function letter(o){
 const title=(o.live?'':'[UJI] ')+messages[o.status]+' - '+o.id
 const body=[title,'',...o.items.map(i=>i.card+' x '+i.q),'Total termasuk ongkir Rp'+o.total.toLocaleString('id-ID'),o.courier,
  o.resi?'Resi '+o.resi:'', o.status==='pending'?(o.mid?'Buka Cek Pesanan untuk membayar via Midtrans.':o.bank):'',
  url?url+'/cek-pesanan?id='+o.id:'Cek status di menu Cek Pesanan dengan nomor pesanan dan email.',
  o.live?'':'Pesanan uji. Jangan kirim uang.','Sakkai Pro'].join('\r\n')
 return {live:o.live,to:o.live?o.email:from,title,body}
}
// Gmail SMTP with implicit TLS and multiline replies. Sandbox mail goes to the sender only.
async function deliver({to,title,body}){
 if(!services.gmail)fail('Gmail belum aktif.',400)
 if(!live)to=from
 if(!addressOK(to)||/[\r\n]/.test(title))throw Error('Invalid address')
 const host='smtp.gmail.com'
 const socket=tls.connect({host,port:465,servername:host,minVersion:'TLSv1.2'})
 const lines=createInterface({input:socket,crlfDelay:Infinity})
 const replies=lines[Symbol.asyncIterator]()
 const timer=setTimeout(()=>socket.destroy(),25000)
 async function step(cmd,code){
  if(cmd)socket.write(cmd+'\r\n')
  for(;;){
   const {done,value}=await replies.next()
   if(done||!code.includes(Number(value.slice(0,3))))throw Error('SMTP reply')
   if(value[3]!=='-')return
  }
 }
 try{
  await step(null,[220]);await step('EHLO sakkai.local',[250])
  await step('AUTH PLAIN '+Buffer.from('\0'+from+'\0'+pass).toString('base64'),[235])
  await step('MAIL FROM:<'+from+'>',[250]);await step('RCPT TO:<'+to+'>',[250,251])
  await step('DATA',[354])
  const encoded=Buffer.from(body).toString('base64').match(/.{1,76}/g).join('\r\n')
  await step(['From: Sakkai Pro <'+from+'>','To: '+to,'Subject: '+title,'Date: '+new Date().toUTCString(),'MIME-Version: 1.0','Content-Type: text/plain; charset=UTF-8','Content-Transfer-Encoding: base64','',encoded,'.'].join('\r\n'),[250])
  socket.end('QUIT\r\n')
 }finally{clearTimeout(timer);lines.close();socket.destroy()}
}

return {services,url,compatible,letter,deliver,rates,snap,signed,paymentStatus,shipment,
 async testMail(){
   if(!services.gmail)fail('Aktifkan dan simpan Gmail terlebih dahulu.',400)
   try{await deliver({to:from,title:'Sakkai Pro - Tes Gmail',body:'Email uji berhasil diterima dari Sakkai Pro.'})}
   catch{fail('Gmail gagal mengirim. Periksa App Password dan koneksi SMTP.')}
   return {ok:true}
 }}
}
