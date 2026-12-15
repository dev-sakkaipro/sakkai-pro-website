/* Admin: product form with photo upload, categories and articles (Konten). */
import {article,staticPage} from './markup.js'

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
   status:v.status,short:v.short,desc:v.desc,warranty:v.warranty,gtin:v.gtin.trim(),gallery,specs:parseSpecs(v.specs),box:lines(v.box),
   faq:parseFaq(v.faq),dims,market:{tokopedia:v.tokopedia.trim(),shopee:v.shopee.trim(),tiktok:v.tiktok.trim()},version:p.version||0})
 })
}
export const productBadge=p=>p.status&&p.status!=='tampil'?`<small>${STATUS[p.status]}</small>`:''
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
 <div id="pages">${pages.map(p=>`<button class="record page"><span><b>${esc(p.title)}</b><small>${esc(p.path)}</small></span><span>${/\[[^\]]+\]/.test(p.body.replace(/\[\[[^\]]*\]\]|\[[^\]]+\]\([^)]*\)/g,''))?'Perlu dilengkapi':'Lengkap'}</span><span></span><strong>Edit ›</strong></button>`).join('')}</div>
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
