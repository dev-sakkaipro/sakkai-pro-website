// Two-step sign-in for the admin: 6-digit codes from an authenticator app (RFC 6238, SHA-1, 30 s).
import {createHmac,randomBytes,timingSafeEqual} from 'node:crypto'

const ALPHABET='ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
export function base32(buf){
 let bits=0,value=0,out=''
 for(const byte of buf){value=(value<<8)|byte;bits+=8;while(bits>=5){out+=ALPHABET[(value>>>(bits-5))&31];bits-=5}}
 if(bits>0)out+=ALPHABET[(value<<(5-bits))&31]
 return out
}
export function unbase32(s){
 let bits=0,value=0;const out=[]
 for(const c of s.replace(/[\s=]/g,'').toUpperCase()){
  const i=ALPHABET.indexOf(c);if(i<0)throw Error('Invalid base32')
  value=(value<<5)|i;bits+=5
  if(bits>=8){out.push((value>>>(bits-8))&255);bits-=8}
 }
 return Buffer.from(out)
}
export const newSecret=()=>base32(randomBytes(20))

export function code(secret,counter){
 const msg=Buffer.alloc(8);msg.writeBigUInt64BE(BigInt(counter))
 const h=createHmac('sha1',unbase32(secret)).update(msg).digest()
 const o=h[h.length-1]&15
 return String((h.readUInt32BE(o)&0x7fffffff)%1e6).padStart(6,'0')
}

// Returns the time step the code belongs to (one step of clock drift either way), or null.
// The caller stores the step and refuses any step not newer than it, so a code works only once.
export function check(secret,given,after=-1,now=Date.now()){
 if(typeof given!=='string'||!/^\d{6}$/.test(given))return null
 const step=Math.floor(now/30000)
 for(const s of [step-1,step,step+1]){
  if(s<=after)continue
  if(timingSafeEqual(Buffer.from(code(secret,s)),Buffer.from(given)))return s
 }
 return null
}

export const uri=(secret,label='admin')=>`otpauth://totp/${encodeURIComponent('Sakkai Pro:'+label)}?secret=${secret}&issuer=${encodeURIComponent('Sakkai Pro')}&algorithm=SHA1&digits=6&period=30`
