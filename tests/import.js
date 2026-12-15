import {test} from 'node:test'
import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {mkdtempSync,readFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {randomUUID} from 'node:crypto'
import {readSheet,parseText,records,writeXlsx} from '../public/sheet.js'
import {plan} from '../catalog-import.js'
import {matchPhotos,sheetRows} from '../public/admin-catalog.js'

const fixture=new Uint8Array(readFileSync(new URL('./fixtures/owner-sheet.xlsx',import.meta.url)))

test('Product sheets: Excel, CSV, pasted tables and Deep Research reports',async()=>{
 // An Excel file with shared text, rich text runs and an instructions sheet before the data.
 const rows=await readSheet('owner.xlsx',fixture)
 assert.equal(rows.length,3)
 assert.equal(rows[0].sku,'SP-AA501')
 assert.equal(rows[0].beratpaketkg,'1.25')
 assert.equal(rows[0].sumberverifikasispek,'Kardus kemasan')
 assert.equal(rows[1].hargajualrp,'Rp65.000')
 // What the admin writes, it reads back.
 const written=writeXlsx([['SKU','Kode model','ISI KEMASAN','STOK'],['SP-AA501','AA-501','Unit <A> & "B"',7]],{fill:[2,3]})
 assert.deepEqual(await readSheet('x.xlsx',written),[{sku:'SP-AA501',kodemodel:'AA-501',isikemasan:'Unit <A> & "B"',stok:'7'}])
 // Indonesian Excel saves CSV with semicolons; Google Sheets copies as tabs.
 assert.deepEqual(records(parseText('﻿SKU;Kode model;HARGA JUAL (Rp)\r\nSP-AA501;AA-501;"120.000"\r\n')),[{sku:'SP-AA501',kodemodel:'AA-501',hargajualrp:'120.000'}])
 assert.deepEqual(records(parseText('SKU\tSTOK\nSP-H200\t4\n')),[{sku:'SP-H200',stok:'4'}])
 assert.deepEqual(records(parseText('| SKU | Kode model | STOK |\n|---|---|---|\n| SP-AA501 | AA-501 | 7 |')),[{sku:'SP-AA501',kodemodel:'AA-501',stok:'7'}])
 // A Deep Research report: the catalogue table is the CSV block with model codes, not the price table.
 const report='# Riset\n\n## Tabel harga per marketplace\n```csv\nSKU,marketplace,harga_rp\nSP-AA501,Shopee,99000\n```\n## Tabel isian katalog\n```csv\nNo,SKU,Kode model,DAYA (W),ISI KEMASAN,TINGKAT KEYAKINAN\n1,SP-AA501,AA-501,5,"Unit filter, manual",SEDANG\n```\n'
 assert.deepEqual(records(parseText(report)),[{no:'1',sku:'SP-AA501',kodemodel:'AA-501',dayaw:'5',isikemasan:'Unit filter, manual',tingkatkeyakinan:'SEDANG'}])
 await assert.rejects(readSheet('old.xls',new Uint8Array([0xd0,0xcf,0x11,0xe0])),/\.xls lama/)
 assert.throws(()=>records(parseText('Nama,Harga\nPompa,1000')),/SKU atau Kode model/)
})

test('Import rules: owner data marks products checked, research never touches price',()=>{
 const products=[{slug:'AA-501',sku:'SP-AA501',m:'AA-501',card:'Filter AA-501',sim:100000,stock:10,w:1,specs:[{k:'Daya',v:'4 W'},{k:'Warna',v:'Hitam'}]},
  {slug:'H-200',sku:'SP-H200',m:'H-200',card:'Lampu H-200',sim:55000,stock:10,w:0.5},
  {slug:'AA-502',sku:'SP-AA502',m:'AA-502',card:'Filter AA-502',sim:216000,stock:10,w:1.4,verified:true}]
 const [a,h,x,dup]=plan('owner',[{sku:'SP-AA501',hargajualrp:'Rp125.000',stok:'12',beratpaketkg:'1,25',panjangpaketcm:'22',lebarpaketcm:'12',tinggipaketcm:'17.5',dayaw:'5',debitljam:'2000',isikemasan:'Unit, media (busa, keramik); manual',sumberverifikasispek:'kardus'},
  {kodemodel:'h200',hargajualrp:'65000',stok:'tidak ditemukan'},{sku:'SP-XX9',stok:'1'},{kodemodel:'AA-501',stok:'3'}],products,'2026-12-16')
 assert.equal(a.pick,true)
 assert.deepEqual(a.set,{sim:125000,stock:12,source:'kardus',w:1.25,dims:{l:22,w:12,h:18},
  specs:[{k:'Daya',v:'5 W'},{k:'Warna',v:'Hitam'},{k:'Debit',v:'2.000 L/jam'}],box:['Unit','media (busa, keramik)','manual'],verified:true,verifiedAt:'2026-12-16'})
 assert.equal(h.slug,'H-200');assert.deepEqual(h.set,{sim:65000})
 assert.match(h.notes.join(' '),/perlu stok, berat paket/)
 assert.match(x.error,/Tidak ada produk/)
 assert.match(dup.error,/baris sebelumnya/)
 const [r1,r2,r3]=plan('riset',[{sku:'SP-AA501',hargajualrp:'1',stok:'99',dayaw:'6',hargapasarminrp:'90000',hargapasarmaksrp:'130000',tingkatkeyakinan:'RENDAH'},
  {sku:'SP-H200',garansi:'1 bulan',beratpaketkg:'0.6',tingkatkeyakinan:'SEDANG'},{sku:'SP-AA502',dayaw:'9'}],products,'2026-12-16')
 assert.deepEqual(r1.set.specs[0],{k:'Daya',v:'6 W'});assert.equal(r1.set.sim,undefined);assert.equal(r1.set.stock,undefined)
 assert.equal(r1.pick,false);assert.match(r1.notes.join(' '),/Rp90\.000 sampai Rp130\.000/)
 assert.deepEqual(r2.set,{w:0.6,warranty:'1 bulan'});assert.equal(r2.pick,true);assert.equal(r2.set.verified,undefined)
 assert.match(r3.error,/sudah dicek owner/)
})

test('Bulk photos are matched by model code in the file name',()=>{
 const P=[{slug:'AA-501',m:'AA-501',sku:'SP-AA501',card:'A'},{slug:'AA-5012',m:'AA-5012',sku:'SP-AA5012',card:'B'},{slug:'super-bio-magic-500',m:'Super Bio Magic 500 gr',sku:'SP-SBM500',card:'C'}]
 const files=['AA501-3.jpg','aa-501.JPG','AA 501 (2).png','AA-5012.webp','SBM-500.jpg','AA-50.jpg','AA-501__blibli.webp'].map(name=>({name}))
 const {groups,unmatched}=matchPhotos(files,P)
 const by=Object.fromEntries(groups.map(g=>[g.product.slug,g.files.map(f=>f.file.name)]))
 assert.deepEqual(by['AA-501'],['aa-501.JPG','AA 501 (2).png','AA501-3.jpg','AA-501__blibli.webp'])
 assert.deepEqual(by['AA-5012'],['AA-5012.webp'])
 assert.deepEqual(by['super-bio-magic-500'],['SBM-500.jpg'])
 assert.deepEqual(unmatched.map(f=>f.name),['AA-50.jpg'])
 // The sheet for the owner leaves official fields empty until the owner has checked them.
 const [head,first,second]=sheetRows([{slug:'b',sku:'SP-B',m:'B',title:'B',c:'pompa',sim:5000,stock:3,w:1,verified:true,verifiedAt:'2026-12-16'},{slug:'a',sku:'SP-A',m:'A',title:'A',c:'pompa',sim:7000,stock:3,w:1}],{pompa:{name:'Pompa',order:1}})
 assert.equal(head[5],'HARGA JUAL (Rp)')
 assert.deepEqual([first[1],first[5],first[20],first[21]],['SP-A','','Belum dicek owner',7000])
 assert.deepEqual([second[1],second[5],second[6],second[7],second[20]],['SP-B',5000,3,1,'Dicek owner 2026-12-16'])
})

test('Admin imports a sheet, uploads photos in bulk and hides unchecked products',{timeout:20000},async t=>{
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
 const rows=await readSheet('owner.xlsx',fixture)
 assert.equal((await api('import',{mode:'owner',rows})).status,401)
 await api('login',{email:'admin',password})
 const store=await api('store')
 assert.equal(store.products.find(p=>p.slug==='nylon-mate-sponge-8d').sku,'SP-NM8D')
 const preview=await api('import',{mode:'owner',rows})
 assert.deepEqual(preview.rows.map(r=>[r.slug,r.pick,!!r.error]),[['AA-501',true,false],['H-200',true,false],['',false,true]])
 assert.equal((await api('store')).products.find(p=>p.slug==='AA-501').sim,100000,'preview saves nothing')
 assert.deepEqual(await api('import',{mode:'owner',rows,pick:[0,1,2],apply:true}),{saved:2})
 let all=(await api('store')).products
 const a=all.find(p=>p.slug==='AA-501'),h=all.find(p=>p.slug==='H-200')
 assert.equal(a.sim,125000);assert.equal(a.stock,12);assert.equal(a.w,1.25);assert.deepEqual(a.dims,{l:22,w:12,h:18})
 assert.equal(a.verified,true);assert.match(a.verifiedAt,/^\d{4}-\d{2}-\d{2}$/);assert.equal(a.source,'Kardus kemasan')
 assert.deepEqual(a.box,['Unit filter','media filter (busa, keramik)','manual'])
 assert.equal(h.sim,65000);assert.equal(h.verified,undefined);assert.deepEqual(h.box,['Lampu','adaptor'])
 // Research data stays away from products the owner has checked, and never sets prices.
 const research=await api('import',{mode:'riset',rows:[{sku:'SP-AA501',dayaw:'9'},{sku:'SP-AA502',dayaw:'7',hargajualrp:'1',tingkatkeyakinan:'TINGGI'}],pick:[0,1],apply:true})
 assert.deepEqual(research,{saved:1})
 all=(await api('store')).products
 assert.equal(all.find(p=>p.slug==='AA-502').sim,216000)
 assert.deepEqual(all.find(p=>p.slug==='AA-502').specs,[{k:'Daya',v:'7 W'}])
 // A product saved from the form keeps or drops the owner check with the tick box.
 const form={slug:'H-200',card:h.card,c:h.c,sub:h.sub,sim:h.sim,stock:h.stock,grams:500,photo:h.photo,spec:'',version:h.version}
 const checked=await api('product',{...form,verified:true})
 assert.equal(checked.verified,true);assert.ok(checked.verifiedAt)
 const unchecked=await api('product',{...form,version:checked.version,verified:false})
 assert.equal(unchecked.verified,false);assert.equal(unchecked.verifiedAt,undefined)
 // Bulk photos: uploaded files only.
 const webp=Buffer.from('RIFF\x24\x00\x00\x00WEBPVP8 ','latin1')
 const up=await (await fetch(base+'/api/upload',{method:'POST',headers:{'Content-Type':'image/webp','X-Shop':'1',cookie},body:webp})).json()
 assert.deepEqual(await api('photos',{items:[{slug:'AA-501',photo:up.url,gallery:[up.url,'/images/AA-502.webp']}]}),{saved:1})
 assert.equal((await api('photos',{items:[{slug:'AA-501',photo:'javascript:alert(1)',gallery:[]}]})).status,400)
 assert.equal((await api('photos',{items:[{slug:'tidak-ada',photo:up.url}]})).status,404)
 all=(await api('store')).products
 assert.equal(all.find(p=>p.slug==='AA-501').photo,up.url)
 assert.deepEqual(all.find(p=>p.slug==='AA-501').gallery,[up.url,'/images/AA-502.webp'])
 // Hide everything the owner has not checked; the checked product stays.
 const {hidden}=await api('hide-unverified')
 assert.equal(hidden,all.length-1)
 await api('logout')
 const shop=(await api('store')).products
 assert.deepEqual(shop.map(p=>p.slug),['AA-501'])
 assert.equal(shop[0].source,undefined,'admin notes stay private')
 assert.equal((await api('hide-unverified')).status,401)
})
