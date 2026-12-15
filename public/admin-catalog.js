/* Admin: product form with photo upload, categories and articles (Konten). */
import {article,staticPage} from './markup.js'
import {readSheet,parseText,records,writeXlsx} from './sheet.js'

const STATUS={tampil:'Tampil',sembunyi:'Disembunyikan',arsip:'Arsip'}
const DIALOG='<dialog><div class="row"><strong id="heading"></strong><button class="close" aria-label="Tutup">×</button></div><div id="detail"></div></dialog>'

function helpers(esc){
 const field=(k,label,v='',options='')=>`<label>${label}<input name="${k}" value="${esc(v??'')}" ${options}></label>`
 const area=(k,label,v='',rows=3,cls='wide')=>`<label class="${cls}">${label}<textarea rows="${rows}" name="${k}">${esc(v??'')}</textarea></label>`
 const select=(k,label,options,v)=>`<label>${label}<select name="${k}">${Object.entries(options).map(([o,t])=>`<option value="${esc(o)}" ${o===v?'selected':''}>${esc(t)}</option>`).join('')}</select></label>`
 return {field,area,select}
}

// Saves the form, then reloads the page; shows the server's message when it refuses.
function submitting(form,callback){
 form.onsubmit=async e=>{
  e.preventDefault()
  const button=form.querySelector('#save'),out=form.querySelector('output.result')
  button.disabled=true;out.textContent=''
  try{await callback(Object.fromEntries(new FormData(form)),e.submitter);location.reload()}
  catch(err){out.textContent=err.message;button.disabled=false}
 }
}
const saveRow=(extra='')=>`<div class="wide"><button class="btn pri" id="save">Simpan perubahan</button> ${extra}<output class="result"></output></div>`

// Photos are shrunk to at most 1600 px and turned into WebP in the browser before upload,
// so a photo straight from a phone camera still uploads quickly.
export async function uploadImage(file){
 if(!/^image\/(jpeg|png|webp)$/.test(file.type))throw Error('Gunakan foto JPG, PNG, atau WebP.')
 let blob=file
 try{
  const bmp=await createImageBitmap(file)
  const scale=Math.min(1,1600/Math.max(bmp.width,bmp.height))
  const canvas=document.createElement('canvas')
  canvas.width=Math.round(bmp.width*scale);canvas.height=Math.round(bmp.height*scale)
  canvas.getContext('2d').drawImage(bmp,0,0,canvas.width,canvas.height)
  const webp=await new Promise(r=>canvas.toBlob(r,'image/webp',0.86))
  if(webp?.type==='image/webp'&&(webp.size<file.size||scale<1))blob=webp
 }catch{}
 if(blob.size>5*1024*1024)throw Error('Foto maksimal 5 MB.')
 const r=await fetch('/api/upload',{method:'POST',headers:{'Content-Type':blob.type,'X-Shop':'1'},body:blob})
 const out=await r.json()
 if(!r.ok)throw Error(out.error)
 return out.url
}

const lines=s=>String(s||'').split('\n').map(x=>x.trim()).filter(Boolean)
function parseSpecs(s){
 return lines(s).map(l=>{
  const i=l.indexOf(':')
  if(i<1||!l.slice(i+1).trim())throw Error('Spesifikasi: tulis satu per baris, misalnya "Daya: 5 W".')
  return {k:l.slice(0,i).trim(),v:l.slice(i+1).trim()}
 })
}
function parseFaq(s){
 return String(s||'').trim().split(/\n\s*\n/).filter(x=>x.trim()).map(block=>{
  const m=block.trim().match(/^T:\s*([\s\S]+?)\n\s*J:\s*([\s\S]+)$/)
  if(!m)throw Error('FAQ: tulis "T: pertanyaan" lalu "J: jawaban", pisahkan tiap pasang dengan baris kosong.')
  return {q:m[1].trim(),a:m[2].replace(/\s*\n\s*/g,' ').trim()}
 })
}

export function productForm(detail,p,{api,esc,CATS}){
 const {field,area,select}=helpers(esc)
 let gallery=[...(p.gallery||[])]
 const d=p.dims||{}
 detail.innerHTML=`<form id="editor" class="fields split">
 <h3 class="wide">Dasar</h3>
 ${field('slug','Kode produk',p.slug,p.slug?'readonly':'required pattern="[A-Za-z0-9_-]+"')}
 ${field('card','Nama produk',p.card,'required')}
 ${select('c','Kategori',Object.fromEntries(Object.entries(CATS).map(([k,v])=>[k,v.name])),p.c)}
 ${field('sub','Jenis produk',p.sub,'required')}
 ${field('sim','Harga (Rp)',p.sim,'required type="number" min="1"')}
 ${field('stock','Stok tersedia',p.stock??0,'required type="number" min="0"')}
 ${field('grams','Berat (gram)',Math.round(p.w*1000)||'','required type="number" min="1"')}
 ${select('status','Status di toko',STATUS,p.status||'tampil')}
 <label class="wide check"><input type="checkbox" name="verified" ${p.verified?'checked':''}> Harga, stok, dan berat paket sudah dicek dengan owner${p.verifiedAt?' ('+esc(p.verifiedAt)+')':''}</label>
 ${p.source?`<p class="wide muted">Sumber data: ${esc(p.source)}</p>`:''}
 <h3 class="wide">Foto</h3>
 <div class="wide photo-main"><img id="mainPreview" alt="" ${p.photo?`src="${esc(p.photo)}"`:'hidden'}>
  <div>${field('photo','Foto utama',p.photo,'placeholder="Unggah foto atau tempel URL https://"')}
  <label class="btn out upl">Unggah foto utama<input type="file" id="mainFile" accept="image/jpeg,image/png,image/webp" hidden></label></div></div>
 <div class="wide"><b class="lbl">Galeri (maksimal 8 foto)</b><div id="gallery" class="gallery"></div>
  <label class="btn out upl">Tambah foto galeri<input type="file" id="galFile" accept="image/jpeg,image/png,image/webp" multiple hidden></label> <output id="upmsg"></output></div>
 <h3 class="wide">Isi halaman produk</h3>
 ${area('short','Ringkasan (1 sampai 2 kalimat, tampil di kartu produk)',p.short,2)}
 ${area('desc','Deskripsi lengkap',p.desc,6)}
 ${area('specs','Spesifikasi, satu per baris: Nama: nilai',(p.specs||[]).map(x=>x.k+': '+x.v).join('\n'),5,'')}
 ${area('box','Isi kotak, satu per baris',(p.box||[]).join('\n'),5,'')}
 ${field('warranty','Garansi',p.warranty)}
 ${field('spec','Spesifikasi singkat (tabel perbandingan)',p.spec)}
 ${area('faq','FAQ produk: "T: pertanyaan" lalu "J: jawaban", pisahkan dengan baris kosong',(p.faq||[]).map(x=>'T: '+x.q+'\nJ: '+x.a).join('\n\n'),5)}
 <h3 class="wide">Pengiriman dan identitas</h3>
 <div class="wide rates">${field('dl','Panjang paket (cm)',d.l,'type="number" min="1" max="500"')}${field('dw','Lebar paket (cm)',d.w,'type="number" min="1" max="500"')}${field('dh','Tinggi paket (cm)',d.h,'type="number" min="1" max="500"')}${field('gtin','Barcode (EAN)',p.gtin,'inputmode="numeric" maxlength="14"')}</div>
 <h3 class="wide">Toko marketplace resmi</h3>
 ${field('tokopedia','Link Tokopedia',p.market?.tokopedia,'type="url" placeholder="https://www.tokopedia.com/..."')}
 ${field('shopee','Link Shopee',p.market?.shopee,'type="url" placeholder="https://shopee.co.id/..."')}
 ${field('tiktok','Link TikTok Shop',p.market?.tiktok,'type="url" placeholder="https://www.tiktok.com/..."')}
 ${saveRow()}</form>`
 const form=detail.querySelector('#editor'),q=s=>detail.querySelector(s)
 const drawGallery=()=>{
  q('#gallery').innerHTML=gallery.map((u,i)=>`<figure><img src="${esc(u)}" alt=""><button type="button" data-i="${i}" aria-label="Hapus foto">×</button></figure>`).join('')||'<small>Belum ada foto galeri.</small>'
  q('#gallery').querySelectorAll('button').forEach(b=>b.onclick=()=>{gallery.splice(+b.dataset.i,1);drawGallery()})
 }
 drawGallery()
 q('[name=photo]').oninput=e=>{const img=q('#mainPreview');img.hidden=!e.target.value;img.src=e.target.value}
 q('#mainFile').onchange=async e=>{
  const f=e.target.files[0];if(!f)return
  q('#upmsg').textContent='Mengunggah…'
  try{const url=await uploadImage(f);q('[name=photo]').value=url;q('#mainPreview').src=url;q('#mainPreview').hidden=false;q('#upmsg').textContent=''}
  catch(err){q('#upmsg').textContent=err.message}
  e.target.value=''
 }
 q('#galFile').onchange=async e=>{
  for(const f of e.target.files){
   if(gallery.length>=8){q('#upmsg').textContent='Galeri sudah 8 foto.';break}
   q('#upmsg').textContent='Mengunggah '+f.name+'…'
   try{gallery.push(await uploadImage(f));drawGallery();q('#upmsg').textContent=''}
   catch(err){q('#upmsg').textContent=err.message;break}
  }
  e.target.value=''
 }
 submitting(form,v=>{
  const dims=[v.dl,v.dw,v.dh].some(x=>x)?{l:+v.dl,w:+v.dw,h:+v.dh}:null
  if(dims&&![dims.l,dims.w,dims.h].every(n=>Number.isInteger(n)&&n>0))throw Error('Isi ketiga ukuran paket, atau kosongkan semuanya.')
  return api('product',{slug:v.slug,card:v.card,c:v.c,sub:v.sub,sim:+v.sim,stock:+v.stock,grams:+v.grams,photo:v.photo.trim(),spec:v.spec,
   status:v.status,verified:!!v.verified,short:v.short,desc:v.desc,warranty:v.warranty,gtin:v.gtin.trim(),gallery,specs:parseSpecs(v.specs),box:lines(v.box),
   faq:parseFaq(v.faq),dims,market:{tokopedia:v.tokopedia.trim(),shopee:v.shopee.trim(),tiktok:v.tiktok.trim()},version:p.version||0})
 })
}
export const productBadge=p=>(p.status&&p.status!=='tampil'?`<small>${STATUS[p.status]}</small>`:'')+(p.verified?'':'<small class="unchecked">Belum dicek owner</small>')
export const productStatuses=STATUS

export function categoriesTab(work,{api,esc,P,categories}){
 const {field,area}=helpers(esc)
 const count=k=>P.filter(p=>p.c===k).length
 work.innerHTML=`<div class="row"><p class="muted">Kategori tampil di menu toko sesuai urutan. Kategori yang masih dipakai produk tidak bisa dihapus.</p><button class="btn pri" id="add">Tambah kategori</button></div>
 <div id="list">${categories.map(c=>`<button class="record"><span><b>${esc(c.name)}</b><small>/kategori/${esc(c.key)}</small></span><span>Urutan ${c.order}</span><span>${count(c.key)} produk</span><strong>Edit ›</strong></button>`).join('')}</div>${DIALOG}`
 const dialog=work.querySelector('dialog'),detail=work.querySelector('#detail')
 work.querySelector('.close').onclick=()=>dialog.close()
 function edit(c={}){
  work.querySelector('#heading').textContent=c.name||'Tambah kategori'
  const removable=c.key&&!count(c.key)
  detail.innerHTML=`<form id="editor" class="fields split">
  ${field('key','Kode (dipakai di alamat)',c.key,c.key?'readonly':'required pattern="[a-z0-9][a-z0-9-]{1,29}" placeholder="misalnya heater"')}
  ${field('name','Nama di menu',c.name,'required maxlength="40"')}
  ${field('title','Judul halaman',c.title,'required maxlength="120"')}
  ${field('order','Urutan',c.order??(categories.length+1),'required type="number" min="0" max="999"')}
  ${area('desc','Deskripsi (tampil di halaman kategori dan Google)',c.desc,3)}
  ${saveRow(removable?'<button class="btn out" id="remove" type="button">Hapus kategori</button>':'')}</form>`
  submitting(detail.querySelector('#editor'),v=>api('category',{...v,order:+v.order,version:c.version||0}))
  if(removable)detail.querySelector('#remove').onclick=async()=>{
   if(!confirm('Hapus kategori '+c.name+'?'))return
   try{await api('category-delete',{key:c.key});location.reload()}catch(err){detail.querySelector('output.result').textContent=err.message}
  }
  dialog.showModal()
 }
 work.querySelectorAll('.record').forEach((b,i)=>b.onclick=()=>edit(categories[i]))
 work.querySelector('#add').onclick=()=>edit()
}

const FORMAT=`## Judul bagian
:: Paragraf pembuka
> **Jawaban singkat:** kotak sorotan
- butir daftar
| Kolom | Kolom |
[teks](/produk/AA-501)   [teks](chat) = buka asisten
[[bandingkan:AA-501,AA-502]] = tabel perbandingan`

export function contentTab(work,{api,esc,P,CATS,articles,pages,stores={}}){
 const {field,area,select}=helpers(esc)
 work.innerHTML=`<h3>Halaman toko</h3><p class="muted">Teks dalam [kurung siku] adalah bagian yang masih harus diisi sebelum toko dibuka.</p>
 <div id="pages">${pages.map(p=>`<button class="record page"><span><b>${esc(p.title)}</b><small>${esc(p.path)}</small></span><span>${needsFilling(p.body)?'Perlu dilengkapi':'Lengkap'}</span><span></span><strong>Edit ›</strong></button>`).join('')}</div>
 <div class="row" style="margin-top:28px"><h3 style="margin:0">Artikel panduan</h3><button class="btn pri" id="add">Tulis artikel</button></div>
 <div id="list">${articles.map(a=>`<button class="record article-row"><span><b>${esc(a.title)}</b><small>/panduan/${esc(a.slug)}</small></span><span>${esc(a.kicker)}</span><span>${a.status==='tampil'?'Tampil':'Disembunyikan'}</span><strong>Edit ›</strong></button>`).join('')}</div>${DIALOG}`
 const dialog=work.querySelector('dialog'),detail=work.querySelector('#detail')
 dialog.classList.add('wide-dialog')
 work.querySelector('.close').onclick=()=>dialog.close()
 function edit(a={}){
  work.querySelector('#heading').textContent=a.title||'Artikel baru'
  detail.innerHTML=`<div class="writer"><form id="editor" class="fields split">
  ${field('slug','Alamat /panduan/…',a.slug,a.slug?'readonly':'required pattern="[a-z0-9][a-z0-9-]{2,79}" placeholder="filter-akuarium-30-cm"')}
  ${select('status','Status',{tampil:'Tampil',sembunyi:'Disembunyikan'},a.status||'sembunyi')}
  <label class="wide">Judul artikel<input name="title" value="${esc(a.title||'')}" required maxlength="120"></label>
  <label class="wide">Judul di Google<input name="metaTitle" value="${esc(a.metaTitle||'')}" required maxlength="120"></label>
  ${area('desc','Deskripsi di Google (maksimal 300 huruf)',a.desc,2)}
  ${field('kicker','Label kartu beranda',a.kicker||'Panduan','required maxlength="30"')}
  ${field('order','Urutan',a.order??(articles.length+1),'required type="number" min="0" max="999"')}
  <label class="wide">Judul kartu beranda<input name="cardTitle" value="${esc(a.cardTitle||'')}" required maxlength="120"></label>
  <label class="wide">Teks kartu beranda<input name="teaser" value="${esc(a.teaser||'')}" required maxlength="200"></label>
  ${field('crumb','Label jejak halaman',a.crumb||'Panduan','required maxlength="40"')}
  ${select('cat','Kategori terkait',{'':'Tanpa kategori',...Object.fromEntries(Object.entries(CATS).map(([k,v])=>[k,v.name]))},a.cat||'')}
  <label class="wide"><input type="checkbox" name="wide" ${a.wide?'checked':''}> Tampilan lebar (untuk tabel perbandingan)</label>
  <label class="wide">Isi artikel<textarea name="body" rows="16" required>${esc(a.body||'')}</textarea></label>
  <details class="wide"><summary>Cara menulis</summary><pre>${esc(FORMAT)}</pre></details>
  ${saveRow()}</form><div class="preview" aria-label="Pratinjau"></div></div>`
  const form=detail.querySelector('#editor'),preview=detail.querySelector('.preview')
  const draw=()=>{const v=Object.fromEntries(new FormData(form));preview.innerHTML=article({...v,wide:!!v.wide},CATS,P)}
  form.oninput=draw;draw()
  preview.addEventListener('click',e=>{if(e.target.closest('a'))e.preventDefault()})
  submitting(form,v=>api('article',{...v,wide:!!v.wide,order:+v.order,version:a.version||0}))
  dialog.showModal()
 }
 function editPage(pg){
  work.querySelector('#heading').textContent=pg.title
  detail.innerHTML=`<div class="writer"><form id="editor" class="fields">
  <label>Judul halaman<input name="title" value="${esc(pg.title)}" required maxlength="120"></label>
  ${area('desc','Deskripsi di Google (maksimal 300 huruf)',pg.desc,2)}
  <label>Isi halaman<textarea name="body" rows="20" required>${esc(pg.body)}</textarea></label>
  <details><summary>Cara menulis</summary><pre>${esc(FORMAT)}</pre></details>
  ${saveRow()}</form><div class="preview" aria-label="Pratinjau"></div></div>`
  const form=detail.querySelector('#editor'),preview=detail.querySelector('.preview')
  const draw=()=>{preview.innerHTML=staticPage({...pg,...Object.fromEntries(new FormData(form))},stores)}
  form.oninput=draw;draw()
  preview.addEventListener('click',e=>{if(e.target.closest('a'))e.preventDefault()})
  submitting(form,v=>api('page',{...v,key:pg.key,version:pg.version}))
  dialog.showModal()
 }
 work.querySelectorAll('.record.page').forEach((b,i)=>b.onclick=()=>editPage(pages[i]))
 work.querySelectorAll('.record.article-row').forEach((b,i)=>b.onclick=()=>edit(articles[i]))
 work.querySelector('#add').onclick=()=>edit()
}

// Words in square brackets, such as [nama perusahaan], that are not links or comparison tables.
export const needsFilling=body=>/\[[^\]]+\]/.test(String(body).replace(/\[\[[^\]]*\]\]|\[[^\]]+\]\([^)]*\)/g,''))

/* Produk → Impor data. The browser reads the file; the server shows what would change and saves
   only the rows the admin ticks. */
const IMPORT_KEYS=['sku','kodemodel','namaprodukdiwebsite','hargajualrp','stok','beratpaketkg','panjangpaketcm','lebarpaketcm','tinggipaketcm','garansi','dayaw','debitljam','tinggiangkatheadm','outputudaralmenit','kapasitasakuariumlitercm','ukuranproduk','isikemasan','sumberverifikasispek','hargapasarminrp','hargapasarmedianrp','hargapasarmaksrp','ketersediaan','konflikdata','fiturlain','tingkatkeyakinan']
export function importForm(detail,{api,esc}){
 detail.innerHTML=`<form id="importer" class="fields">
 <p>Ambil data produk dari sheet. Kolom dikenali dari judulnya (SKU, Kode model, HARGA JUAL (Rp), STOK, BERAT PAKET (kg), dan seterusnya), jadi urutannya bebas. Belum ada yang disimpan sampai Anda menekan <b>Simpan baris yang dicentang</b>.</p>
 <fieldset class="choice"><legend>Sumber data</legend>
  <label><input type="radio" name="mode" value="owner" checked> <span><b>Sheet dari owner</b> (data resmi). Baris yang berisi harga, stok, dan berat paket menandai produknya "dicek owner".</span></label>
  <label><input type="radio" name="mode" value="riset"> <span><b>Hasil riset Deep Research</b> (belum resmi). Hanya spesifikasi, isi kemasan, berat dan ukuran paket, serta garansi. Harga dan stok tidak diubah, dan produk yang sudah dicek owner dilewati.</span></label>
 </fieldset>
 <label>File Excel (.xlsx), CSV, atau laporan Deep Research (.md)<input type="file" id="sheetFile" accept=".xlsx,.csv,.tsv,.txt,.md"></label>
 <label>Atau tempel tabel yang disalin dari Excel atau Google Sheets, termasuk baris judulnya<textarea id="pasted" rows="4"></textarea></label>
 <div><button class="btn pri" id="check">Periksa</button> <output class="result"></output></div>
 </form><div id="preview"></div>`
 const q=s=>detail.querySelector(s)
 let rows=[],mode='owner'
 q('#importer').onsubmit=async e=>{
  e.preventDefault()
  const out=q('output.result')
  out.textContent='Membaca…';q('#preview').innerHTML=''
  try{
   const file=q('#sheetFile').files[0],text=q('#pasted').value.trim()
   if(!file&&!text)throw Error('Pilih file atau tempel tabel dulu.')
   const read=file?await readSheet(file.name,new Uint8Array(await file.arrayBuffer())):records(parseText(text))
   rows=read.map(r=>Object.fromEntries(IMPORT_KEYS.filter(k=>r[k]).map(k=>[k,r[k]])))
   if(!rows.length)throw Error('Tidak ada baris produk di tabel ini.')
   mode=new FormData(q('#importer')).get('mode')
   const result=await api('import',{mode,rows})
   out.textContent=''
   draw(result.rows)
  }catch(err){out.textContent=err.message}
 }
 function draw(plan){
  const changed=plan.filter(r=>r.changes.length&&!r.error).length,bad=plan.filter(r=>r.error).length
  q('#preview').innerHTML=`<p><b>${plan.length} baris terbaca.</b> ${changed} ada perubahan, ${bad} bermasalah. Baris yang dicentang akan disimpan.</p>
  <div class="import-table"><table><thead><tr><th></th><th>Produk</th><th>Perubahan</th><th>Catatan</th></tr></thead><tbody>
  ${plan.map(r=>`<tr class="${r.error?'bad':''}"><td><input type="checkbox" data-n="${r.n}" ${r.pick?'checked':''} ${r.error||!r.changes.length?'disabled':''} aria-label="Pakai baris ${r.n+1}"></td>
  <td><b>${esc(r.title||r.ref||'Baris '+(r.n+1))}</b><small>${esc(r.ref)}</small></td>
  <td>${r.changes.map(([label,from,to])=>`<div><b>${esc(label)}:</b> <s>${esc(from)}</s> → ${esc(to)}</div>`).join('')}</td>
  <td>${r.error?`<b>${esc(r.error)}</b>`:''}${r.notes.map(x=>`<div>${esc(x)}</div>`).join('')}</td></tr>`).join('')}
  </tbody></table></div>
  <div class="row"><button class="btn pri" id="apply" type="button">Simpan baris yang dicentang</button><output class="applied"></output></div>`
  q('#apply').onclick=async e=>{
   const pick=[...detail.querySelectorAll('[data-n]:checked')].map(x=>+x.dataset.n),out=q('output.applied')
   if(!pick.length){out.textContent='Belum ada baris yang dicentang.';return}
   e.target.disabled=true
   try{const r=await api('import',{mode,rows,pick,apply:true});out.textContent=r.saved+' produk disimpan. Memuat ulang…';setTimeout(()=>location.reload(),700)}
   catch(err){out.textContent=err.message;e.target.disabled=false}
  }
 }
}

/* Produk → Unduh sheet: the products in the owner's sheet layout, so the owner can fill it in and
   it can come back through Impor data. Official fields stay empty until the owner has checked them. */
const SHEET_COLUMNS=['No','SKU','Kode model','Nama produk di website','Kategori','HARGA JUAL (Rp)','STOK','BERAT PAKET (kg)','PANJANG PAKET (cm)','LEBAR PAKET (cm)','TINGGI PAKET (cm)','GARANSI','DAYA (W)','DEBIT (L/jam)','TINGGI ANGKAT / HEAD (m)','OUTPUT UDARA (L/menit)','KAPASITAS AKUARIUM (liter / cm)','UKURAN PRODUK','ISI KEMASAN','SUMBER VERIFIKASI SPEK','Status data','Harga contoh di website (bukan harga resmi)']
export function sheetRows(P,CATS){
 const spec=(p,label)=>(p.specs||[]).find(x=>x.k.toLowerCase()===label.toLowerCase())?.v||''
 const order=p=>CATS[p.c]?.order??99
 return [SHEET_COLUMNS,...[...P].sort((a,b)=>order(a)-order(b)||a.slug.localeCompare(b.slug)).map((p,i)=>{
  const ok=!!p.verified,d=p.dims||{}
  return [i+1,p.sku,p.m,p.title,(CATS[p.c]?.name||p.c)+(p.sub&&p.sub!==CATS[p.c]?.name?' > '+p.sub:''),ok?p.sim:'',ok?p.stock:'',ok?p.w:'',d.l||'',d.w||'',d.h||'',p.warranty||'',
   spec(p,'Daya'),spec(p,'Debit'),spec(p,'Tinggi angkat'),spec(p,'Output udara'),spec(p,'Kapasitas akuarium'),spec(p,'Ukuran produk'),(p.box||[]).join('; '),p.source||'',
   ok?'Dicek owner'+(p.verifiedAt?' '+p.verifiedAt:''):'Belum dicek owner',ok?'':p.sim]
 })]
}
export function downloadSheet(P,CATS){
 const bytes=writeXlsx(sheetRows(P,CATS),{sheet:'Isi oleh owner',fill:[5,6,7,8,9,10,11,12,13,14,15,16,17,18,19],widths:[5,13,12,46,26,14,8,12,10,10,10,24,10,12,12,12,16,18,30,26,22,20]})
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([bytes],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}))
 a.download='Produk_Sakkai_Pro_'+new Date().toISOString().slice(0,10)+'.xlsx'
 document.body.append(a);a.click();a.remove()
 setTimeout(()=>URL.revokeObjectURL(a.href),2000)
}

/* Produk → Foto massal. A file name starts with the model code: AA-501.jpg is the main photo,
   AA-501-2.jpg, AA-501-3.jpg and so on go to the gallery. AA501 and AA 501 work too. */
const tokens=s=>String(s||'').toLowerCase().split(/[\s_-]+/).filter(Boolean)
export function matchPhotos(files,P){
 const spellings=[]
 for(const p of P)for(const s of [p.m,p.slug,p.sku,String(p.sku||'').replace(/^sp-/i,'')]){
  const rough=tokens(s),fine=rough.flatMap(t=>t.split(/(?<=[a-z])(?=\d)|(?<=\d)(?=[a-z])/))
  for(const parts of [rough,fine])if(parts.length)for(const j of ['-','_',' ',''])spellings.push([parts.join(j),p])
 }
 spellings.sort((a,b)=>b[0].length-a[0].length)
 const groups=new Map(),unmatched=[]
 for(const file of files){
  const name=file.name.toLowerCase().replace(/\.[a-z0-9]+$/,'')
  const hit=spellings.find(([s])=>name.startsWith(s)&&!/[a-z0-9]/.test(name[s.length]||''))
  if(!hit){unmatched.push(file);continue}
  const rest=name.slice(hit[0].length),n=/(\d+)/.exec(rest)
  const g=groups.get(hit[1].slug)||{product:hit[1],files:[]}
  g.files.push({file,order:n?+n[1]:rest.replace(/[\s_()-]/g,'')?1000:0})
  groups.set(hit[1].slug,g)
 }
 for(const g of groups.values())g.files.sort((a,b)=>a.order-b.order||a.file.name.localeCompare(b.file.name))
 return {groups:[...groups.values()],unmatched}
}
export function photosForm(detail,{api,esc,P}){
 detail.innerHTML=`<div class="fields">
 <p>Pilih banyak foto sekaligus. Nama file diawali kode model: <b>AA-501.jpg</b> menjadi foto utama, lalu <b>AA-501-2.jpg</b>, <b>AA-501-3.jpg</b>, dan seterusnya masuk galeri. Penulisan AA501 atau AA 501 juga dikenali. Foto diperkecil otomatis sebelum diunggah.</p>
 <div><label class="btn out upl">Pilih foto<input type="file" id="bulkFiles" accept="image/jpeg,image/png,image/webp" multiple hidden></label></div>
 <label class="check"><input type="checkbox" id="replace" checked> Ganti foto lama. Kalau tidak dicentang, foto baru ditambahkan ke galeri.</label>
 <div id="matches"></div>
 <div><button class="btn pri" id="upload" type="button" disabled>Unggah</button> <output class="result"></output></div></div>`
 const q=s=>detail.querySelector(s)
 let plan={groups:[],unmatched:[]}
 q('#bulkFiles').onchange=e=>{
  plan=matchPhotos([...e.target.files],P)
  const count=plan.groups.reduce((n,g)=>n+Math.min(g.files.length,9),0)
  q('#matches').innerHTML=`<ul class="matches">${plan.groups.map(g=>`<li><b>${esc(g.product.card)}</b> ${g.files.map((f,i)=>`<span class="${i===0?'main':''}">${esc(f.file.name)}${i===0?' (utama)':''}</span>`).join('')}${g.files.length>9?' <small>Hanya 9 foto pertama yang dipakai.</small>':''}</li>`).join('')}
   ${plan.unmatched.map(f=>`<li class="bad"><b>Tidak cocok dengan produk mana pun:</b> <span>${esc(f.name)}</span></li>`).join('')}</ul>`
  q('#upload').disabled=!count
  q('#upload').textContent=count?`Unggah ${count} foto untuk ${plan.groups.length} produk`:'Unggah'
 }
 q('#upload').onclick=async e=>{
  const out=q('output.result'),replace=q('#replace').checked,items=[]
  e.target.disabled=true
  try{
   const total=plan.groups.reduce((n,g)=>n+Math.min(g.files.length,9),0)
   let done=0
   for(const g of plan.groups){
    const urls=[]
    for(const f of g.files.slice(0,9)){out.textContent=`Mengunggah ${++done} dari ${total}…`;urls.push(await uploadImage(f.file))}
    const p=g.product
    items.push(replace?{slug:p.slug,photo:urls[0],gallery:urls.slice(1)}
     :{slug:p.slug,photo:p.photo||urls[0],gallery:[...(p.gallery||[]),...(p.photo?urls:urls.slice(1))].slice(0,8)})
   }
   await api('photos',{items})
   out.textContent='Foto tersimpan. Memuat ulang…';setTimeout(()=>location.reload(),700)
  }catch(err){out.textContent=err.message;e.target.disabled=false}
 }
}

/* Kesiapan: what is still sample or missing before the shop takes real orders. */
export function readinessTab(work,{api,esc,P,pages,shop,services}){
 const shown=P.filter(p=>(p.status??'tampil')==='tampil')
 const unchecked=shown.filter(p=>!p.verified),noPhoto=shown.filter(p=>!p.photo),temporary=shown.filter(p=>/^\/images\//.test(p.photo||''))
 const missing=f=>shown.filter(p=>!f(p)).map(p=>p.card)
 const drafts=pages.filter(pg=>needsFilling(pg.body)).map(pg=>pg.title)
 const stores=Object.values(shop.stores||{}).filter(Boolean).length
 const item=(ok,title,detail='',names=[])=>`<li class="${ok?'ok':'todo'}"><b>${ok?'✓':'!'} ${esc(title)}</b>${detail?` <span>${esc(detail)}</span>`:''}${!ok&&names.length?`<small>${names.slice(0,40).map(esc).join(', ')}${names.length>40?', …':''}</small>`:''}</li>`
 const of=(list,what)=>list.length?list.length+' dari '+shown.length+' produk '+what+'.':'Semua produk lengkap.'
 work.innerHTML=`<div class="readiness">
 <p>Daftar ini menunjukkan data yang masih contoh atau belum lengkap sebelum toko menerima pesanan asli. Saat ini ${shown.length} produk tampil di toko.</p>
 <h3>Produk yang tampil</h3><ul>
 ${item(!unchecked.length,'Harga, stok, dan berat paket dicek owner',of(unchecked,'belum dicek'),unchecked.map(p=>p.card))}
 ${item(!noPhoto.length&&!temporary.length,'Foto produk resmi',[noPhoto.length&&noPhoto.length+' produk tanpa foto.',temporary.length&&temporary.length+' produk masih memakai foto sementara dari toko reseller.'].filter(Boolean).join(' ')||'Semua produk memakai foto yang diunggah.',[...noPhoto,...temporary].map(p=>p.card))}
 ${item(!missing(p=>p.desc).length,'Deskripsi',of(missing(p=>p.desc),'belum punya deskripsi'),missing(p=>p.desc))}
 ${item(!missing(p=>p.specs?.length).length,'Spesifikasi',of(missing(p=>p.specs?.length),'belum punya spesifikasi'),missing(p=>p.specs?.length))}
 ${item(!missing(p=>p.dims).length,'Ukuran paket untuk ongkir',of(missing(p=>p.dims),'belum punya ukuran paket'),missing(p=>p.dims))}
 </ul>
 <h3>Halaman dan pengaturan</h3><ul>
 ${item(!drafts.length,'Teks halaman',drafts.length?'Masih ada isian dalam kurung siku. Lengkapi di menu Konten.':'Semua halaman sudah diisi.',drafts)}
 ${item(stores>0,'Link toko marketplace resmi',stores?stores+' link terisi.':'Isi di menu Pengaturan.')}
 ${item(!!(shop.wa&&shop.contact),'WhatsApp dan alamat toko',shop.wa&&shop.contact?'':'Isi di menu Pengaturan.')}
 ${item(!!(services.mid||shop.bank),'Cara pembayaran',services.mid?'Midtrans aktif.':shop.bank?'Transfer bank manual.':'Isi rekening di Pengaturan atau aktifkan Midtrans di Integrasi.')}
 ${item(!!(shop.notify&&services.gmail),'Email notifikasi pesanan',shop.notify&&services.gmail?shop.notify:'Isi email di Pengaturan dan aktifkan Gmail di Integrasi.')}
 </ul>
 ${unchecked.length?`<div class="box"><p>Sebelum toko live, sembunyikan dulu produk yang belum dicek owner supaya harga contoh tidak terlihat pembeli. Produknya tidak terhapus dan bisa ditampilkan lagi dari menu Produk.</p>
 <button class="btn out" id="hide" type="button">Sembunyikan ${unchecked.length} produk yang belum dicek</button> <output></output></div>`:''}
 </div>`
 const hide=work.querySelector('#hide')
 if(hide)hide.onclick=async()=>{
  const out=work.querySelector('.readiness output')
  if(!hide.dataset.sure){hide.dataset.sure='1';hide.textContent='Klik sekali lagi untuk menyembunyikan';return}
  hide.disabled=true
  try{const r=await api('hide-unverified');out.textContent=r.hidden+' produk disembunyikan. Memuat ulang…';setTimeout(()=>location.reload(),700)}
  catch(err){out.textContent=err.message;hide.disabled=false}
 }
}
