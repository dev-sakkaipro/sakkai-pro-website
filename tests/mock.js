// Only loaded by the test subprocess. No requests leave this process.
import tls from 'node:tls'
import {Duplex} from 'node:stream'
import {appendFileSync,readFileSync} from 'node:fs'
const dir=process.env.DATA_DIR
const record=data=>appendFileSync(dir+'/events',JSON.stringify(data)+'\n')
globalThis.fetch=async(url,opts)=>{
 const body=opts.body?JSON.parse(opts.body):null
 record({url,body})
 if(url.endsWith('/rates/couriers'))return Response.json({pricing:[{courier_name:'JNE',courier_service_name:'Regular',courier_service_code:'reg',courier_code:'jne',duration:'1 - 2 days',price:16000}]})
 if(url.endsWith('/snap/v1/transactions'))return Response.json({redirect_url:'https://app.sandbox.midtrans.com/snap/v3/redirection/mock'})
 if(url.endsWith('/status'))return Response.json({order_id:url.split('/').at(-2),currency:'IDR',gross_amount:'116000.00',transaction_status:readFileSync(dir+'/status','utf8')})
 if(url.endsWith('/orders')||url.endsWith('/orders/booking1'))return Response.json({id:'booking1',status:body?'confirmed':'delivered',courier:{waybill_id:'TEST123'}})
 throw Error('Unexpected service request')
}
tls.connect=({host,port})=>{
 const s=new Duplex({read(){},write(bytes,_,done){
 const line=bytes.toString().trim()
 if(line.startsWith('From:'))record({host,port,message:line.split('\r\n\r\n')[0],body:line.split('\r\n\r\n')[1]?.replace(/\r\n\.$/,'')})
 const reply=line.startsWith('EHLO')?'250-hello\r\n250 AUTH PLAIN':line.startsWith('AUTH')?'235 ok':line==='DATA'?'354 ok':'250 ok'
 this.push(reply+'\r\n')
 done()
 }})
 s.setTimeout=()=>{}
 s.push('220 ready\r\n')
 return s
}
