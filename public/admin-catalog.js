/* Admin pages for the catalog and content: Produk (table and full-page editor), Kategori,
   Halaman, Panduan, Kesiapan, plus the sheet import, sheet download and bulk photo tools. */
import {article,staticPage} from './markup.js'
import {readSheet,parseText,records,writeXlsx} from './sheet.js'
import {icon,st,PRODUCT_STATUS,visibility,checked,link,thumb,saving,sectionNav,bindSections,rowLinks} from './admin-ui.js'

const dialog=(cls='')=>`<dialog class="adm-dialog ${cls}"><div class="adm-sh"><strong id="heading"></strong><button type="button" class="adm-ico close" aria-label="Tutup">${icon('close')}</button></div><div id="detail"></div></dialog>`
// Rows with data-i open their item on click or Enter.
function openRows(scope,open){
 scope.querySelectorAll('tr[data-i]').forEach(tr=>{tr.onclick=()=>open(+tr.dataset.i);tr.onkeydown=e=>{if(e.key==='Enter')open(+tr.dataset.i)}})
}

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

const isShown=p=>(p.status??'tampil')==='tampil'

/* Produk: table with search, category and status filters. The buttons for sheets and photos sit in the top bar. */
export function productsTab({root,work,top,P,CATS,api,esc,fmt}){
 const unchecked=P.filter(p=>isShown(p)&&!p.verified).length
 top({title:'Produk',sub:`${P.length} produk, ${Object.keys(CATS).length} kategori`,actions:`<button type="button" class="btn out" id="import">${icon('upload')}Impor data</button>
  <button type="button" class="btn out" id="photos">${icon('image')}Foto massal</button><button type="button" class="btn out" id="export">${icon('download')}Unduh sheet produk</button>
  <a class="btn pri" href="/admin/products/baru">${icon('plus')}Tambah produk</a>`})
 const cats=[['','Semua',P.length],...Object.entries(CATS).map(([k,v])=>[k,v.name,P.filter(p=>p.c===k).length])]
 const statuses={'':'Semua status',unchecked:'Belum dicek owner',checked:'Dicek owner',...PRODUCT_STATUS}
 work.innerHTML=`${unchecked?`<div class="adm-note">${icon('alert')}<span><b>${unchecked} produk yang tampil belum dicek owner.</b> Harga, stok, dan berat paketnya masih contoh. Unduh sheet produk, kirim ke owner, lalu impor hasilnya.</span>${link('/admin/readiness','Buka Kesiapan')}</div>`:''}
 <section class="adm-card"><div class="adm-filters">
  <label class="adm-search">${icon('search')}<input id="filter" type="search" placeholder="Cari nama, kode model, atau SKU" aria-label="Cari produk"></label>
  <div class="adm-chips" id="chips">${cats.map(([k,v,n])=>`<button type="button" data-k="${esc(k)}" class="${k?'':'on'}">${esc(v)}<em>${n}</em></button>`).join('')}</div>
  <select class="adm-select" id="status" aria-label="Saring status">${Object.entries(statuses).map(([k,v])=>`<option value="${k}">${v}</option>`).join('')}</select></div>
  <div class="adm-tbox"><table class="atbl"><thead><tr><th scope="col">Produk</th><th scope="col">Kategori</th><th scope="col" class="num">Harga</th><th scope="col" class="num">Stok</th><th scope="col">Data</th><th scope="col">Status</th><th scope="col" class="num"><span class="sr">Aksi</span></th></tr></thead><tbody id="rows"></tbody></table></div>
  <p class="adm-tfoot" id="count"></p></section>${dialog('wide-dialog')}`
 const q=s=>work.querySelector(s),order=p=>CATS[p.c]?.order??99
 const sorted=[...P].sort((a,b)=>order(a)-order(b)||a.slug.localeCompare(b.slug,'id',{numeric:true}))
 let cat=''
 const render=()=>{
  const text=q('#filter').value.toLowerCase(),status=q('#status').value
  const list=sorted.filter(p=>(!cat||p.c===cat)
   &&(!status||(status==='unchecked'?!p.verified:status==='checked'?!!p.verified:(p.status||'tampil')===status))
   &&(p.card+' '+p.slug+' '+(p.sku||'')+' '+(p.m||'')).toLowerCase().includes(text))
  q('#rows').innerHTML=list.map(p=>`<tr class="go"><td><a class="adm-pc" href="/admin/products/${encodeURIComponent(p.slug)}">${thumb(p,esc)}<span><b>${esc(p.card)}</b><small class="mono">${esc(p.sku||p.slug)}</small></span></a></td>
   <td>${esc(CATS[p.c]?.name||p.c)}</td><td class="num">${fmt(p.sim)}</td><td class="num${p.stock<=3?' low':''}" data-l="Stok">${p.stock}</td><td>${checked(p)}</td><td>${visibility(p)}</td>
   <td class="num"><span class="adm-link">Edit</span></td></tr>`).join('')||'<tr><td colspan="7" class="adm-empty">Tidak ada produk yang cocok.</td></tr>'
  q('#count').textContent=list.length+' dari '+P.length+' produk'
  rowLinks(q('#rows'))
 }
 q('#filter').oninput=render
 q('#status').onchange=render
 q('#chips').querySelectorAll('button').forEach(b=>b.onclick=()=>{
  cat=b.dataset.k
  q('#chips').querySelectorAll('button').forEach(x=>x.classList.toggle('on',x===b))
  render()
 })
 render()
 const box=q('dialog'),detail=q('#detail')
 q('.close').onclick=()=>box.close()
 const open=(title,fill)=>{q('#heading').textContent=title;fill();box.showModal()}
 root.querySelector('#import').onclick=()=>open('Impor data produk',()=>importForm(detail,{api,esc}))
 root.querySelector('#photos').onclick=()=>open('Foto massal',()=>photosForm(detail,{api,esc,P}))
 root.querySelector('#export').onclick=()=>downloadSheet(P,CATS)
}

/* Produk → one product on its own page (/admin/products/AA-501, or /admin/products/baru for a new one):
   sections on the left, the form in the middle, status and a catalog preview on the right. */
export function productEditor({root,work,top,P,CATS,api,esc,fmt},slug){
 const isNew=slug==='baru',p=isNew?{}:P.find(x=>x.slug===slug)
 const crumb=`<a href="/admin/products">Produk</a>${icon('next')}<span>${isNew?'Produk baru':esc(slug)}</span>`
 if(!p){
  top({title:'Produk tidak ditemukan',crumb})
  work.innerHTML=`<div class="adm-card adm-empty">Tidak ada produk dengan kode ${esc(slug)}. ${link('/admin/products','Kembali ke daftar produk')}</div>`
  return
 }
 const {field,area,select}=helpers(esc)
 let gallery=[...(p.gallery||[])]
 const d=p.dims||{}
 top({title:isNew?'Tambah produk':p.card,crumb,chips:isNew?'':`<span id="chipShow">${visibility(p)}</span><span id="chipCheck">${checked(p)}</span>`,
  actions:`${isNew?'':`<a class="btn out" href="/produk/${encodeURIComponent(p.slug)}" target="_blank" rel="noopener">${icon('external')}Lihat di toko</a>`}
  <a class="btn out" href="/admin/products">Batal</a><output id="saveMsg" role="status"></output>
  <button class="btn pri" type="submit" form="editor" id="save">${icon('check')}${isNew?'Simpan produk':'Simpan perubahan'}</button>`})
 const sec=(id,title,desc,body)=>`<section class="adm-card" id="${id}"><div class="adm-ch"><div><h2>${title}</h2>${desc?`<p>${desc}</p>`:''}</div></div><div class="adm-sec fields split">${body}</div></section>`
 const parts=[['dasar','Dasar'],['foto','Foto'],['isi','Isi halaman produk'],['kirim','Pengiriman'],['market','Marketplace']]
 work.innerHTML=`<div class="adm-edit">${sectionNav(parts)}<form id="editor" class="adm-form">
 ${sec('dasar','Dasar','',
  `<label class="wide">Nama produk<input name="card" value="${esc(p.card||'')}" required placeholder="Filter Gantung AA-501"></label>`
  +field('slug','Kode produk (dipakai di alamat halaman)',p.slug,p.slug?'readonly':'required pattern="[A-Za-z0-9_-]+" placeholder="AA-501"')
  +select('c','Kategori',Object.fromEntries(Object.entries(CATS).map(([k,v])=>[k,v.name])),p.c)
  +field('sub','Jenis produk',p.sub,'required placeholder="Filter Gantung"')
  +field('sim','Harga jual (Rp)',p.sim,'required type="number" min="1"')
  +field('stock','Stok tersedia',p.stock??0,'required type="number" min="0"'))}
 ${sec('foto','Foto','Foto utama tampil di katalog. Galeri tampil di halaman produk, maksimal 8 foto.',
  `<div class="wide photo-main"><img id="mainPreview" alt="" ${p.photo?`src="${esc(p.photo)}"`:'hidden'}>
  <div>${field('photo','Foto utama',p.photo,'placeholder="Unggah foto atau tempel URL https://"')}
  <label class="btn out upl">${icon('upload')}Unggah foto utama<input type="file" id="mainFile" accept="image/jpeg,image/png,image/webp" hidden></label></div></div>
  <div class="wide"><b class="lbl">Galeri</b><div id="gallery" class="gallery"></div>
  <label class="btn out upl">${icon('plus')}Tambah foto galeri<input type="file" id="galFile" accept="image/jpeg,image/png,image/webp" multiple hidden></label> <output id="upmsg"></output></div>`)}
 ${sec('isi','Isi halaman produk','',
  area('short','Ringkasan (1 sampai 2 kalimat, tampil di kartu produk)',p.short,2)
  +area('desc','Deskripsi lengkap',p.desc,6)
  +area('specs','Spesifikasi, satu per baris: Nama: nilai',(p.specs||[]).map(x=>x.k+': '+x.v).join('\n'),5,'')
  +area('box','Isi kotak, satu per baris',(p.box||[]).join('\n'),5,'')
  +field('warranty','Garansi',p.warranty,'placeholder="Contoh: 3 bulan ganti unit"')
  +field('spec','Spesifikasi singkat (tabel perbandingan)',p.spec)
  +area('faq','Tanya jawab: "T: pertanyaan" lalu "J: jawaban", pisahkan dengan baris kosong',(p.faq||[]).map(x=>'T: '+x.q+'\nJ: '+x.a).join('\n\n'),5))}
 ${sec('kirim','Pengiriman','Berat dan ukuran paket dipakai untuk menghitung ongkir.',
  `<div class="wide rates">${field('grams','Berat paket (gram)',Math.round(p.w*1000)||'','required type="number" min="1"')}${field('dl','Panjang paket (cm)',d.l,'type="number" min="1" max="500"')}${field('dw','Lebar paket (cm)',d.w,'type="number" min="1" max="500"')}${field('dh','Tinggi paket (cm)',d.h,'type="number" min="1" max="500"')}</div>`
  +field('gtin','Barcode (EAN)',p.gtin,'inputmode="numeric" maxlength="14"'))}
 ${sec('market','Marketplace','Tombol beli di marketplace pada halaman produk.',
  field('tokopedia','Link Tokopedia',p.market?.tokopedia,'type="url" placeholder="https://www.tokopedia.com/..."')
  +field('shopee','Link Shopee',p.market?.shopee,'type="url" placeholder="https://shopee.co.id/..."')
  +field('tiktok','Link TikTok Shop',p.market?.tiktok,'type="url" placeholder="https://www.tiktok.com/..."'))}
 </form>
 <aside class="adm-aside">
  <section class="adm-card"><div class="adm-ch"><h2>Status</h2></div><div class="adm-sec fields">
   <label>Status di toko<select name="status" form="editor">${Object.entries(PRODUCT_STATUS).map(([k,v])=>`<option value="${k}" ${k===(p.status||'tampil')?'selected':''}>${v}</option>`).join('')}</select></label>
   <label class="check"><input type="checkbox" name="verified" form="editor" ${p.verified?'checked':''}> <span>Harga, stok, dan berat paket sudah dicek dengan owner${p.verifiedAt?' ('+esc(p.verifiedAt)+')':''}</span></label>
   ${p.source?`<p class="muted adm-small">Sumber data: ${esc(p.source)}</p>`:''}
  </div></section>
  <section class="adm-card"><div class="adm-ch"><h2>Pratinjau di katalog</h2></div><div class="adm-prev">
   <img id="pvImg" alt="" hidden><span class="adm-th none" id="pvNone">${icon('image')}</span>
   <b id="pvName"></b><span id="pvPrice"></span><small id="pvStock"></small></div></section>
 </aside></div>`
 const form=work.querySelector('#editor'),q=s=>work.querySelector(s)
 bindSections(work)
 const preview=()=>{
  const v=new FormData(form),photo=String(v.get('photo')||'').trim()
  q('#pvName').textContent=v.get('card')||'Nama produk'
  q('#pvPrice').textContent=+v.get('sim')?fmt(+v.get('sim')):'Harga belum diisi'
  q('#pvStock').textContent='Stok '+(v.get('stock')||0)+(+v.get('grams')?', berat paket '+(+v.get('grams')/1000).toLocaleString('id-ID')+' kg':'')
  q('#pvImg').hidden=!photo;q('#pvNone').hidden=!!photo
  if(photo&&q('#pvImg').getAttribute('src')!==photo)q('#pvImg').src=photo
  if(!isNew){
   root.querySelector('#chipShow').innerHTML=visibility({status:v.get('status')})
   root.querySelector('#chipCheck').innerHTML=checked({verified:!!v.get('verified')})
  }
 }
 work.addEventListener('input',preview);work.addEventListener('change',preview)
 const drawGallery=()=>{
  q('#gallery').innerHTML=gallery.map((u,i)=>`<figure><img src="${esc(u)}" alt=""><button type="button" data-i="${i}" aria-label="Hapus foto">×</button></figure>`).join('')||'<small class="muted">Belum ada foto galeri.</small>'
  q('#gallery').querySelectorAll('button').forEach(b=>b.onclick=()=>{gallery.splice(+b.dataset.i,1);drawGallery()})
 }
 drawGallery();preview()
 q('[name=photo]').oninput=e=>{const img=q('#mainPreview');img.hidden=!e.target.value;img.src=e.target.value}
 q('#mainFile').onchange=async e=>{
  const f=e.target.files[0];if(!f)return
  q('#upmsg').textContent='Mengunggah…'
  try{const url=await uploadImage(f);q('[name=photo]').value=url;q('#mainPreview').src=url;q('#mainPreview').hidden=false;q('#upmsg').textContent='';preview()}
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
 saving(root,form,v=>{
  const dims=[v.dl,v.dw,v.dh].some(x=>x)?{l:+v.dl,w:+v.dw,h:+v.dh}:null
  if(dims&&![dims.l,dims.w,dims.h].every(n=>Number.isInteger(n)&&n>0))throw Error('Isi ketiga ukuran paket, atau kosongkan semuanya.')
  return api('product',{slug:v.slug,card:v.card,c:v.c,sub:v.sub,sim:+v.sim,stock:+v.stock,grams:+v.grams,photo:v.photo.trim(),spec:v.spec,
   status:v.status,verified:!!v.verified,short:v.short,desc:v.desc,warranty:v.warranty,gtin:v.gtin.trim(),gallery,specs:parseSpecs(v.specs),box:lines(v.box),
   faq:parseFaq(v.faq),dims,market:{tokopedia:v.tokopedia.trim(),shopee:v.shopee.trim(),tiktok:v.tiktok.trim()},version:p.version||0})
 },()=>isNew?location.assign('/admin/products/'+encodeURIComponent(form.elements.slug.value.trim())):location.reload())
}

/* Kategori: table; a category opens in a small window. */
export function categoriesTab({root,work,top,api,esc,P,categories}){
 const {field,area}=helpers(esc)
 const count=k=>P.filter(p=>p.c===k).length
 top({title:'Kategori',sub:'Kategori tampil di menu toko sesuai urutan. Kategori yang masih dipakai produk tidak bisa dihapus.',actions:`<button type="button" class="btn pri" id="add">${icon('plus')}Tambah kategori</button>`})
 work.innerHTML=`<section class="adm-card"><div class="adm-tbox"><table class="atbl"><thead><tr><th scope="col">Kategori</th><th scope="col">Judul halaman</th><th scope="col" class="num">Urutan</th><th scope="col" class="num">Produk</th><th scope="col" class="num"><span class="sr">Aksi</span></th></tr></thead><tbody>
 ${categories.map((c,i)=>`<tr class="go" data-i="${i}" tabindex="0"><td><b>${esc(c.name)}</b><small class="mono">/kategori/${esc(c.key)}</small></td><td>${esc(c.title)}</td><td class="num">${c.order}</td><td class="num">${count(c.key)}</td><td class="num"><span class="adm-link">Edit</span></td></tr>`).join('')}
 </tbody></table></div></section>${dialog()}`
 const box=work.querySelector('dialog'),detail=work.querySelector('#detail')
 work.querySelector('.close').onclick=()=>box.close()
 function edit(c={}){
  work.querySelector('#heading').textContent=c.name||'Tambah kategori'
  const removable=c.key&&!count(c.key)
  detail.innerHTML=`<form id="catForm" class="fields split">
  ${field('key','Kode (dipakai di alamat)',c.key,c.key?'readonly':'required pattern="[a-z0-9][a-z0-9-]{1,29}" placeholder="misalnya heater"')}
  ${field('name','Nama di menu',c.name,'required maxlength="40"')}
  ${field('title','Judul halaman',c.title,'required maxlength="120"')}
  ${field('order','Urutan',c.order??(categories.length+1),'required type="number" min="0" max="999"')}
  ${area('desc','Deskripsi (tampil di halaman kategori dan Google)',c.desc,3)}
  ${saveRow(removable?'<button class="btn out" id="remove" type="button">Hapus kategori</button>':'')}</form>`
  submitting(detail.querySelector('#catForm'),v=>api('category',{...v,order:+v.order,version:c.version||0}))
  if(removable)detail.querySelector('#remove').onclick=async()=>{
   if(!confirm('Hapus kategori '+c.name+'?'))return
   try{await api('category-delete',{key:c.key});location.reload()}catch(err){detail.querySelector('output.result').textContent=err.message}
  }
  box.showModal()
 }
 openRows(work,i=>edit(categories[i]))
 root.querySelector('#add').onclick=()=>edit()
}

const FORMAT=`## Judul bagian
:: Paragraf pembuka
> **Jawaban singkat:** kotak sorotan
- butir daftar
| Kolom | Kolom |
[teks](/produk/AA-501)   [teks](chat) = buka asisten
[[bandingkan:AA-501,AA-502]] = tabel perbandingan`

/* Konten → Halaman: the shop's fixed pages (Tentang, FAQ, Syarat, Privasi, Toko resmi), each edited with a live preview. */
export function pagesTab({work,top,api,esc,pages,shop}){
 const {area}=helpers(esc),stores=shop.stores||{}
 const todo=pages.filter(pg=>needsFilling(pg.body)).length
 top({title:'Halaman',sub:todo?`${todo} dari ${pages.length} halaman masih berisi [isian] yang harus dilengkapi sebelum toko dibuka.`:`${pages.length} halaman, semuanya sudah diisi.`})
 work.innerHTML=`<section class="adm-card"><div class="adm-tbox"><table class="atbl"><thead><tr><th scope="col">Halaman</th><th scope="col">Isi</th><th scope="col" class="num"><span class="sr">Aksi</span></th></tr></thead><tbody>
 ${pages.map((pg,i)=>`<tr class="go" data-i="${i}" tabindex="0"><td><b>${esc(pg.title)}</b><small class="mono">${esc(pg.path)}</small></td><td>${needsFilling(pg.body)?st('y','Perlu dilengkapi'):st('g','Lengkap')}</td><td class="num"><span class="adm-link">Edit</span></td></tr>`).join('')}
 </tbody></table></div></section>${dialog('wide-dialog')}`
 const box=work.querySelector('dialog'),detail=work.querySelector('#detail')
 work.querySelector('.close').onclick=()=>box.close()
 function editPage(pg){
  work.querySelector('#heading').textContent=pg.title
  detail.innerHTML=`<div class="writer"><form id="pageForm" class="fields">
  <label>Judul halaman<input name="title" value="${esc(pg.title)}" required maxlength="120"></label>
  ${area('desc','Deskripsi di Google (maksimal 300 huruf)',pg.desc,2)}
  <label>Isi halaman<textarea name="body" rows="20" required>${esc(pg.body)}</textarea></label>
  <details><summary>Cara menulis</summary><pre>${esc(FORMAT)}</pre></details>
  ${saveRow()}</form><div class="preview" aria-label="Pratinjau"></div></div>`
  const form=detail.querySelector('#pageForm'),preview=detail.querySelector('.preview')
  const draw=()=>{preview.innerHTML=staticPage({...pg,...Object.fromEntries(new FormData(form))},stores)}
  form.oninput=draw;draw()
  preview.addEventListener('click',e=>{if(e.target.closest('a'))e.preventDefault()})
  submitting(form,v=>api('page',{...v,key:pg.key,version:pg.version}))
  box.showModal()
 }
 openRows(work,i=>editPage(pages[i]))
}

/* Konten → Panduan: articles for /panduan and the home page, each edited with a live preview. */
export function guidesTab({root,work,top,api,esc,P,CATS,articles}){
 const {field,area,select}=helpers(esc)
 const showing=articles.filter(a=>a.status==='tampil').length
 top({title:'Panduan',sub:`${articles.length} artikel, ${showing} tampil di /panduan dan beranda.`,actions:`<button type="button" class="btn pri" id="add">${icon('plus')}Tulis artikel</button>`})
 work.innerHTML=`<section class="adm-card"><div class="adm-tbox"><table class="atbl"><thead><tr><th scope="col">Artikel</th><th scope="col">Label</th><th scope="col" class="num">Urutan</th><th scope="col">Status</th><th scope="col" class="num"><span class="sr">Aksi</span></th></tr></thead><tbody>
 ${articles.map((a,i)=>`<tr class="go" data-i="${i}" tabindex="0"><td><b>${esc(a.title)}</b><small class="mono">/panduan/${esc(a.slug)}</small></td><td>${esc(a.kicker)}</td><td class="num">${a.order}</td><td>${a.status==='tampil'?st('g','Tampil'):st('n','Disembunyikan')}</td><td class="num"><span class="adm-link">Edit</span></td></tr>`).join('')
  ||'<tr><td colspan="5" class="adm-empty">Belum ada artikel.</td></tr>'}
 </tbody></table></div></section>${dialog('wide-dialog')}`
 const box=work.querySelector('dialog'),detail=work.querySelector('#detail')
 work.querySelector('.close').onclick=()=>box.close()
 function edit(a={}){
  work.querySelector('#heading').textContent=a.title||'Artikel baru'
  detail.innerHTML=`<div class="writer"><form id="articleForm" class="fields split">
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
  <label class="wide check"><input type="checkbox" name="wide" ${a.wide?'checked':''}> Tampilan lebar (untuk tabel perbandingan)</label>
  <label class="wide">Isi artikel<textarea name="body" rows="16" required>${esc(a.body||'')}</textarea></label>
  <details class="wide"><summary>Cara menulis</summary><pre>${esc(FORMAT)}</pre></details>
  ${saveRow()}</form><div class="preview" aria-label="Pratinjau"></div></div>`
  const form=detail.querySelector('#articleForm'),preview=detail.querySelector('.preview')
  const draw=()=>{const v=Object.fromEntries(new FormData(form));preview.innerHTML=article({...v,wide:!!v.wide},CATS,P)}
  form.oninput=draw;draw()
  preview.addEventListener('click',e=>{if(e.target.closest('a'))e.preventDefault()})
  submitting(form,v=>api('article',{...v,wide:!!v.wide,order:+v.order,version:a.version||0}))
  box.showModal()
 }
 openRows(work,i=>edit(articles[i]))
 root.querySelector('#add').onclick=()=>edit()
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

/* Kesiapan: what is still sample or missing before the shop takes real orders.
   The same list feeds the Ringkasan card and the number next to Kesiapan in the menu. */
export function readinessItems({P,pages,shop,services}){
 const list=P.filter(isShown)
 const unchecked=list.filter(p=>!p.verified),noPhoto=list.filter(p=>!p.photo),temporary=list.filter(p=>/^\/images\//.test(p.photo||''))
 const missing=f=>list.filter(p=>!f(p))
 const noDesc=missing(p=>p.desc),noSpec=missing(p=>p.specs?.length),noDims=missing(p=>p.dims),photos=[...noPhoto,...temporary]
 const drafts=pages.filter(pg=>needsFilling(pg.body))
 const stores=Object.values(shop.stores||{}).filter(Boolean).length
 const of=(n,what)=>n?n+' dari '+list.length+' produk '+what+'.':'Semua produk lengkap.'
 const product=(bad,title,what,short,action)=>({group:'products',ok:!bad.length,title,detail:of(bad.length,what),names:bad.map(p=>p.card),short:bad.length+' produk '+short,href:'/admin/products',action})
 return [
  product(unchecked,'Harga, stok, dan berat paket dicek owner','belum dicek','belum dicek owner','Cek'),
  {...product(photos,'Foto produk resmi','','belum punya foto resmi','Unggah'),
   detail:[noPhoto.length&&noPhoto.length+' produk tanpa foto.',temporary.length&&temporary.length+' produk masih memakai foto sementara dari toko reseller.'].filter(Boolean).join(' ')||'Semua produk memakai foto yang diunggah.'},
  product(noDesc,'Deskripsi','belum punya deskripsi','belum ada deskripsi','Isi'),
  product(noSpec,'Spesifikasi','belum punya spesifikasi','belum ada spesifikasi','Isi'),
  product(noDims,'Ukuran paket untuk ongkir','belum punya ukuran paket','belum ada ukuran paket','Isi'),
  {group:'shop',ok:!drafts.length,title:'Teks halaman',detail:drafts.length?'Masih ada isian dalam kurung siku.':'Semua halaman sudah diisi.',names:drafts.map(pg=>pg.title),
   short:drafts.length+' halaman masih berisi [isian]',href:'/admin/pages',action:'Isi'},
  {group:'shop',ok:stores>0,title:'Link toko marketplace resmi',detail:stores?stores+' link terisi.':'Belum ada link toko.',short:'Link toko marketplace belum diisi',href:'/admin/settings#marketplace',action:'Isi'},
  {group:'shop',ok:!!(shop.wa&&shop.contact),title:'WhatsApp dan alamat toko',detail:shop.wa&&shop.contact?'Sudah diisi.':'Belum lengkap.',short:'WhatsApp dan alamat toko belum lengkap',href:'/admin/settings#kontak',action:'Isi'},
  {group:'shop',ok:!!(services.mid||shop.bank),title:'Cara pembayaran',detail:services.mid?'Midtrans aktif.':shop.bank?'Transfer bank manual.':'Isi rekening di Pengaturan atau aktifkan Midtrans di Integrasi.',
   short:'Cara pembayaran belum diatur',href:'/admin/settings#pembayaran',action:'Atur'},
  {group:'shop',ok:!!(shop.notify&&services.gmail),title:'Email notifikasi pesanan',detail:shop.notify&&services.gmail?shop.notify:'Isi email di Pengaturan dan aktifkan Gmail di Integrasi.',
   short:'Email notifikasi pesanan belum aktif',href:'/admin/integrations',action:'Atur'}
 ]
}

export function readinessTab({work,top,api,esc,P,pages,shop,services}){
 const items=readinessItems({P,pages,shop,services}),done=items.filter(x=>x.ok).length
 const unchecked=P.filter(p=>isShown(p)&&!p.verified).length
 top({title:'Kesiapan',sub:'Data yang masih contoh atau belum lengkap sebelum toko menerima pesanan asli.'})
 const row=x=>`<li class="${x.ok?'ok':'todo'}">${icon(x.ok?'check':'alert')}<div><b>${esc(x.title)}</b><span>${esc(x.detail)}</span>
  ${!x.ok&&x.names?.length?`<small>${x.names.slice(0,40).map(esc).join(', ')}${x.names.length>40?', …':''}</small>`:''}</div>${x.ok?'':`<a class="adm-link" href="${x.href}">${x.action}</a>`}</li>`
 const card=(title,group)=>`<section class="adm-card"><div class="adm-ch"><h2>${title}</h2></div><ul class="adm-check">${items.filter(x=>x.group===group).map(row).join('')}</ul></section>`
 work.innerHTML=`<div class="adm-stack">
 <section class="adm-card"><div class="adm-ready"><div class="adm-rl"><span>Siap untuk live</span><b>${done} dari ${items.length} beres</b></div><div class="adm-bar"><i style="width:${Math.round(done/items.length*100)}%"></i></div></div></section>
 ${card('Produk yang tampil ('+P.filter(isShown).length+')','products')}
 ${card('Halaman dan pengaturan','shop')}
 ${unchecked?`<section class="adm-card"><div class="adm-sec"><p>Sebelum toko live, sembunyikan dulu produk yang belum dicek owner supaya harga contoh tidak terlihat pembeli. Produknya tidak terhapus dan bisa ditampilkan lagi dari menu Produk.</p>
 <button class="btn out" id="hide" type="button">Sembunyikan ${unchecked} produk yang belum dicek</button> <output></output></div></section>`:''}
 </div>`
 const hide=work.querySelector('#hide')
 if(hide)hide.onclick=async()=>{
  const out=hide.parentNode.querySelector('output')
  if(!hide.dataset.sure){hide.dataset.sure='1';hide.textContent='Klik sekali lagi untuk menyembunyikan';return}
  hide.disabled=true
  try{const r=await api('hide-unverified');out.textContent=r.hidden+' produk disembunyikan. Memuat ulang…';setTimeout(()=>location.reload(),700)}
  catch(err){out.textContent=err.message;hide.disabled=false}
 }
}
