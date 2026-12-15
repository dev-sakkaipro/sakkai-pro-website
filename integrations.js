import {createCipheriv,createDecipheriv,randomBytes} from 'node:crypto'
import {readFileSync,writeFileSync,existsSync} from 'node:fs'
import {join} from 'node:path'
import {createProviders,fail} from './providers.js'

const fields=['STORE_URL','ORIGIN_NAME','ORIGIN_PHONE','ORIGIN_ADDRESS','ORIGIN_POSTAL_CODE','GMAIL_USER']
const secrets={mid:'MIDTRANS_SERVER_KEY',bite:'BITESHIP_API_KEY',gmail:'GMAIL_APP_PASSWORD'}
const mode=live=>live?'production':'sandbox'

function clean(value,max=512){
 if(typeof value!=='string'||value.length>max||/[\r\n\0]/.test(value))fail('Periksa panjang dan format isian.',400)
 return value.trim()
}

// Each mode gets a separate configuration. A saved profile replaces the entire
// corresponding environment profile so that an explicit disable survives restarts.
export function setupProfiles({dir,get,put}){
 const file=join(dir,'integrations.key')
 const versions=[false,true].map(live=>get('integrations',mode(live)))
 if(!existsSync(file)){
  if(versions.some(Boolean))throw Error('Restore integrations.key from the matching data backup.')
  writeFileSync(file,randomBytes(32),{flag:'wx',mode:0o600})
 }
 const key=readFileSync(file)
 if(key.length!==32)throw Error('Invalid integrations.key. Restore the matching backup.')
 const encode=b=>b.toString('base64')
 const decode=s=>Buffer.from(s,'base64')
 const profiles=new Map()
 function seal(name,data){
  const iv=randomBytes(12)
  const cipher=createCipheriv('aes-256-gcm',key,iv)
  cipher.setAAD(Buffer.from(name))
  const body=Buffer.concat([cipher.update(JSON.stringify(data)),cipher.final()])
  return {iv:encode(iv),tag:encode(cipher.getAuthTag()),body:encode(body)}
 }
 function open(name,blob){
  const cipher=createDecipheriv('aes-256-gcm',key,decode(blob.iv))
  cipher.setAAD(Buffer.from(name))
  cipher.setAuthTag(decode(blob.tag))
  return JSON.parse(Buffer.concat([cipher.update(decode(blob.body)),cipher.final()]))
 }
 function build(live,values,enabled,source){
  const env={...values,PROVIDER_MODE:mode(live)}
  for(const [id,k] of Object.entries(secrets)){
   if(!enabled[id]){
    env[k]=''
    if(id==='gmail')env.GMAIL_USER=''
   }else if(!env[k])fail('Lengkapi '+({mid:'Server Key Midtrans',bite:'API Key Biteship',gmail:'App Password Gmail'})[id]+'.',400)
  }
  const runtime=createProviders(env)
  return {values,enabled,source,runtime}
 }
 for(const live of [false,true]){
  const name=mode(live),saved=versions[Number(live)]
  if(saved){
   const {values,enabled}=open(name,saved)
   profiles.set(live,build(live,values,enabled,'admin'))
  }else{
   const env=(process.env.PROVIDER_MODE==='production')===live?process.env:{}
   const values=Object.fromEntries([...fields,...Object.values(secrets)].map(k=>[k,env[k]||'']))
   const enabled={mid:!!values.MIDTRANS_SERVER_KEY,bite:!!values.BITESHIP_API_KEY,gmail:!!(values.GMAIL_USER||values.GMAIL_APP_PASSWORD)}
   profiles.set(live,build(live,values,enabled,Object.values(values).some(Boolean)?'env':'empty'))
  }
 }
 function summary(live){
  const {values,enabled,source}=profiles.get(live)
  const visible=Object.fromEntries(fields.map(k=>[k,values[k]]))
  const stored=Object.fromEntries(Object.entries(secrets).map(([id,k])=>[id,!!values[k]]))
  return {live,visible,stored,enabled,source}
 }
 function prepare(b){
  const live=b.live
  if(typeof live!=='boolean')fail('Pilih mode.',400)
  const old=profiles.get(live)
  const values={},enabled={}
  for(const k of fields)values[k]=clean(b.values?.[k]??old.values[k])
  values.STORE_URL=values.STORE_URL.replace(/\/$/,'')
  for(const [id,k] of Object.entries(secrets)){
   if(typeof b.enabled?.[id]!=='boolean')fail('Periksa pilihan layanan.',400)
   enabled[id]=b.enabled[id]
   const replacement=clean(b.values?.[k]??'',4096)
   values[k]=b.clear?.[id]===true?'':replacement||old.values[k]
   if(id==='gmail')values[k]=values[k].replace(/\s/g,'')
   if(values[k]&&/\s/.test(values[k]))fail('Kunci tidak boleh berisi spasi.',400)
   if(values[k]&&id==='gmail'&&values[k].length!==16)fail('App Password Gmail harus 16 karakter.',400)
   if(values[k]&&id!=='gmail'){
    const prefix=id==='mid'?(live?'Mid-server-':'SB-Mid-server-'):(live?'biteship_live.':'biteship_test.')
    if(!values[k].startsWith(prefix)||values[k].length<=prefix.length)fail('Periksa kunci '+(id==='mid'?'Midtrans':'Biteship')+' untuk mode '+mode(live)+'.',400)
   }
  }
  if(values.GMAIL_APP_PASSWORD&&old.values.GMAIL_APP_PASSWORD&&old.values.GMAIL_USER!==values.GMAIL_USER&&!b.values?.GMAIL_APP_PASSWORD?.trim())
   fail('Masukkan App Password untuk alamat Gmail baru.',400)
  const next=build(live,values,enabled,'admin')
  return {
   services:next.runtime.services,
   persist:()=>put('integrations',seal(mode(live),{values,enabled}),mode(live)),
   activate:()=>profiles.set(live,next)
  }
 }
 return {summary,prepare,forMode:live=>profiles.get(live).runtime}
}
