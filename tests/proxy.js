// Behind the HTTPS proxy every request comes from 127.0.0.1. With TRUST_PROXY=1 the rate limits count each
// visitor by the address the proxy adds last to X-Forwarded-For; without it that header is ignored.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {randomUUID} from 'node:crypto'

async function server(t,extra){
 const dir=mkdtempSync(join(tmpdir(),'shop-proxy-'))
 const port=String(40000+Math.floor(Math.random()*8000))
 const child=spawn(process.execPath,['server.js'],{env:{SAKKAI_SKIP_ENV:'1',HOST:'127.0.0.1',PORT:port,DATA_DIR:dir,
  ADMIN_PASSWORD:randomUUID(),PATH:process.env.PATH,...extra}})
 child.stderr.pipe(process.stderr)
 await once(child.stdout,'data')
 t.after(async()=>{child.kill();await once(child,'exit');rmSync(dir,{recursive:true,force:true})})
 // The forgot-password form allows 5 requests a minute from one address.
 return async forwarded=>(await fetch('http://127.0.0.1:'+port+'/api/forgot',{method:'POST',
  headers:{'Content-Type':'application/json','X-Shop':'1','X-Forwarded-For':forwarded},
  body:JSON.stringify({email:'nobody@example.org'})})).status
}

test('With TRUST_PROXY=1 each visitor has their own limit',async t=>{
 const forgot=await server(t,{TRUST_PROXY:'1'})
 for(let i=0;i<5;i++)assert.equal(await forgot('203.0.113.7'),200)
 assert.equal(await forgot('203.0.113.7'),429)
 // A visitor cannot dodge the limit by sending their own header: the proxy's last entry counts.
 assert.equal(await forgot('198.51.100.1, 203.0.113.7'),429)
 assert.equal(await forgot('203.0.113.8'),200)
})

test('Without TRUST_PROXY the header is ignored',async t=>{
 const forgot=await server(t,{})
 for(let i=0;i<5;i++)assert.equal(await forgot('203.0.113.'+i),200)
 assert.equal(await forgot('203.0.113.99'),429)
})
