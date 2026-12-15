import {productForm,productBadge,productStatuses,categoriesTab,contentTab,importForm,downloadSheet,photosForm,readinessTab} from './admin-catalog.js'
export async function panel({api,P,user,labels,date,esc,fmt,CATS,auth,bindAuth,logout,receipt,toast},tab='orders'){
 const root=document.querySelector('#panel'), find=s=>root.querySelector(s)
 document.title='Admin · Sakkai Pro'
 if(user!=='admin'){
 root.innerHTML='<h1 class="pg-h1">Sakkai Pro Admin</h1>'+auth(true)
 bindAuth();return
 }
 root.innerHTML='Memuat…'
 try{
 const {shop,orders,services,mail,categories,articles,pages}=await api('admin')
 const tabs={orders:'Pesanan',products:'Produk',categories:'Kategori',content:'Konten',settings:'Pengaturan',integrations:'Integrasi',readiness:'Kesiapan'}
 const active=orders.filter(o=>o.live===shop.live)
 const income=active.filter(o=>['paid','packed','shipped','done'].includes(o.status)).reduce((sum,o)=>sum+o.total,0)
 const metrics={'Pembayaran diterima':fmt(income),'Menunggu pembayaran':active.filter(o=>o.status==='pending').length,'Perlu dikirim':active.filter(o=>['packed','paid'].includes(o.status)).length,'Stok ≤ 3':P.filter(p=>p.stock<=3).length}
 root.innerHTML=`<div class="row"><h1 class="pg-h1">Kelola toko</h1><button id="logout" class="btn out">Keluar</button></div>
 <div class="metrics">${Object.entries(metrics).map(([k,v])=>`<div>${k}<b>${v}</b></div>`).join('')}</div>
 <div class="links"><b>${services.live?'Produksi':'Sandbox'}</b><span>${services.mid?'Midtrans':'Transfer manual'}</span><span>${services.bite?'Biteship':'Tarif manual'}</span><span>${services.gmail?'Gmail · '+mail+' dalam antrean':'Email nonaktif'}</span></div>
 <div class="tabs">${Object.entries(tabs).map(([k,v])=>`<a class="${k===tab?'current':''}" href="/admin/${k}">${v}</a>`).join('')}</div><div id="workspace"></div>`
 find('#logout').onclick=logout
 const work=find('#workspace')
 if(tab==='integrations'){await integrations(work,api,esc);return}
 if(tab==='categories'){categoriesTab(work,{api,esc,P,categories});return}
 if(tab==='content'){contentTab(work,{api,esc,P,CATS,articles,pages,stores:shop.stores||{}});return}
 if(tab==='readiness'){readinessTab(work,{api,esc,P,pages,shop,services});return}
 const unchecked=P.filter(p=>(p.status??'tampil')==='tampil'&&!p.verified).length
 const field=(k,label,v='',options='')=>`<label>${label}<input name="${k}" value="${esc(v)}" ${options}></label>`
 const area=(k,label,v)=>`<label class="wide">${label}<textarea rows="3" name="${k}">${esc(v)}</textarea></label>`
 function submit(callback){
 const f=find('#editor')
 f.onsubmit=async e=>{
 e.preventDefault()
 const button=find('#save')
 button.disabled=true
 try{await callback(Object.fromEntries(new FormData(f)));location.reload()}
 catch(e){find('output').textContent=e.message;button.disabled=false}
 }
 }
 const save='<div class="wide"><button class="btn pri" id="save">Simpan perubahan</button> <output></output></div>'
 if(tab==='settings'){
 work.innerHTML=`<form id="editor" class="box fields split">
 <h3 class="wide">Kontak dan pembayaran</h3>
 ${field('wa','WhatsApp Business (62…) ',shop.wa)}
 ${field('contact','Alamat dan jam operasional',shop.contact)}
 ${field('notify','Email notifikasi pesanan baru (perlu Gmail aktif di Integrasi)',shop.notify||'','type="email" placeholder="admin@contoh.com"')}
 <h3 class="wide">Toko marketplace resmi</h3>
 ${field('st_tokopedia','Link toko Tokopedia',shop.stores?.tokopedia||'','type="url" placeholder="https://www.tokopedia.com/..."')}
 ${field('st_shopee','Link toko Shopee',shop.stores?.shopee||'','type="url" placeholder="https://shopee.co.id/..."')}
 ${field('st_tiktok','Link toko TikTok Shop',shop.stores?.tiktok||'','type="url" placeholder="https://www.tiktok.com/..."')}
 ${area('bank','Bank, nomor rekening, dan nama penerima',shop.bank)}
 ${area('returns','Garansi dan retur',shop.returns)}
 <h3 class="wide">Pengiriman</h3>
 ${services.bite?'<p class="wide notice">Biteship aktif. Tarif manual di bawah tidak digunakan.</p>':''}
 ${area('cities','Kota dan zona (satu per baris, misalnya Jakarta=1)',Object.entries(shop.cities).map(x=>x.join('=')).join('\n'))}
 <p class="wide">Tarif per kg untuk zona 1 sampai 4. Isi 0 untuk menonaktifkan layanan di zona tersebut.</p>
 ${shop.couriers.map((c,i)=>`<div><b>${esc(c.n)}</b><div class="rates">${[1,2,3,4].map(z=>field('r'+i+z,'Zona '+z,c.r[z],'type="number" min="0" required')).join('')}</div></div>`).join('')}
 <p class="wide">Atur profil Sandbox dan Produksi di <a href="/admin/integrations"><u>Integrasi</u></a>. Centang di bawah untuk menggunakan profil Produksi.</p>
 ${unchecked?`<p class="wide notice">${unchecked} produk yang tampil belum dicek owner, jadi harga dan stoknya masih contoh. Lihat menu <a href="/admin/readiness"><u>Kesiapan</u></a> sebelum menerima pesanan asli.</p>`:''}
 <label class="wide notice"><input type="checkbox" name="live" ${shop.live?'checked':''}> Terima pesanan asli. Saya sudah memeriksa stok, harga, foto, berat, tarif, dan rekening.</label>${save}</form>`
 submit(async d=>{
 const cities={}
 for(const line of d.cities.trim().split('\n')){
 const parts=line.split('=')
 if(parts.length!==2||!parts[0].trim()||!Number(parts[1]))throw Error('Periksa daftar kota dan zona.')
 cities[parts[0].trim()]=Number(parts[1])
 }
 const rates=shop.couriers.map((_,i)=>[0,...[1,2,3,4].map(z=>Number(d['r'+i+z]))])
 await api('settings',{...d,version:shop.version,live:!!d.live,cities,rates,stores:{tokopedia:d.st_tokopedia.trim(),shopee:d.st_shopee.trim(),tiktok:d.st_tiktok.trim()}})
 })
 return
 }
 work.innerHTML=`<div class="row fields"><input id="filter" type="search" placeholder="Cari ${tab==='products'?'produk atau kode':'pesanan, nama, atau resi'}">${tab==='products'?`<select id="status"><option value="">Semua status</option>${Object.entries(productStatuses).map(([k,v])=>`<option value="${k}">${v}</option>`).join('')}</select><button class="btn pri" id="add">Tambah produk</button></div><div class="row tools"><button class="btn out" id="import">Impor data</button><button class="btn out" id="photos">Foto massal</button><button class="btn out" id="export">Unduh sheet produk</button>`:`<select id="status"><option value="">Semua status</option>${Object.entries(labels).map(([k,v])=>`<option value="${k}">${v}</option>`).join('')}</select>`}</div><div id="list"></div><dialog><div class="row"><strong id="heading"></strong><button class="close" aria-label="Tutup">×</button></div><div id="detail"></div></dialog>`
 const dialog=find('dialog'),detail=find('#detail')
 find('.close').onclick=()=>dialog.close()
 function edit(p={}){
 find('#heading').textContent=p.slug||'Tambah produk'
 productForm(detail,p,{api,esc,CATS})
 dialog.showModal()
 }
 function order(o){
 find('#heading').textContent=o.live?'Pesanan':'Pesanan uji'
 const verify=o.mid&&o.status==='pending'
 const ship=o.service&&['packed','shipped'].includes(o.status)
 const uncertain=o.bookingStarted&&!o.booking
 const next=verify||(ship&&o.status==='packed'&&!o.resi)?null:{pending:'paid',paid:'packed',packed:'shipped',shipped:'done'}[o.status]
 detail.innerHTML=receipt(o,true)+(verify||ship?`<div class="fields">
 ${o.booking?`<small>Biteship ID · ${esc(o.booking)}</small>`:''}
 ${uncertain?'<p class="notice">Periksa dasbor Biteship. Masukkan ID pesanan yang sudah dibuat, atau kosongkan hanya jika belum ada penjemputan.</p><input id="external" placeholder="ID Biteship">':''}
 <button class="btn out" id="sync">${verify?'Cek pembayaran Midtrans':uncertain?'Rekonsiliasi Biteship':o.booking?'Cek status Biteship':'Pesan penjemputan Biteship'}</button><output id="feedback"></output></div>`:'')+(next?`<form id="editor" class="fields">
 ${next==='shipped'?field('resi','Nomor resi',o.resi||'',ship?'readonly':'required minlength="3"'):''}
 <button id="save" class="btn pri" value="${next}">${next==='paid'?'Konfirmasi pembayaran':'Tandai '+labels[next]}</button>
 ${next==='paid'?'<button class="btn out" value="cancelled">Batalkan dan kembalikan stok</button>':''}<output></output></form>`:'')
 if(verify||ship)find('#sync').onclick=async e=>{
 const btn=e.currentTarget
 if(ship&&!o.booking&&!confirm(uncertain?'Sudah memeriksa pesanan di Biteship?':'Pesan penjemputan sekarang? '+(o.live?'Biaya pengiriman dapat ditagihkan.':'Mode uji.')))return
 btn.disabled=true
 try{
 const result=await api(verify?'verify':uncertain?'reconcile':'book',{id:o.id,booking:find('#external')?.value.trim()})
 if(verify&&result.status==='pending')find('#feedback').textContent='Pembayaran belum diterima.'
 else location.reload()
 }catch(e){find('#feedback').textContent=e.message+(ship?' Muat ulang dan periksa Biteship.':'')}
 finally{btn.disabled=false}
 }
 if(next)find('#editor').onsubmit=async e=>{
 e.preventDefault()
 const status=e.submitter.value
 if(!confirm(status==='paid'?'Dana sudah masuk ke rekening toko?':'Ubah status menjadi '+labels[status]+'?'))return
 try{await api('status',{id:o.id,status,resi:find('[name=resi]')?.value});location.reload()}
 catch(e){find('output').textContent=e.message}
 }
 dialog.showModal()
 }
 const products=tab==='products'
 function render(){
 const q=find('#filter').value.toLowerCase(),status=find('#status')?.value
 const list=(products?P:orders).filter(p=>(!status||status===(products?p.status??'tampil':p.status))&&(products?p.card+' '+p.slug:p.id+' '+p.name+' '+p.email+' '+(p.resi||'')).toLowerCase().includes(q))
 find('#list').innerHTML=list.map(p=>products?`<button class="record"><span>${p.photo?`<img src="${esc(p.photo)}" alt="">`:''}<b>${esc(p.card)}${productBadge(p)}</b></span><span>${fmt(p.sim)}</span><span>Stok ${p.stock}</span><strong>Edit ›</strong></button>`:`<button class="record"><span><b>${p.id} ${p.live?'':' · Uji'}</b></span><span>${esc(p.name)}<small>${date(p.created)}</small></span><span>${fmt(p.total)}</span><strong>${labels[p.status]} ›</strong></button>`).join('')||'<div class="empty">Belum ada data.</div>'
 root.querySelectorAll('.record').forEach((b,i)=>b.onclick=()=>products?edit(list[i]):order(list[i]))
 }
 find('#filter').oninput=render
 if(products){
  find('#add').onclick=()=>edit()
  const wide=(title,fill)=>{find('#heading').textContent=title;dialog.classList.add('wide-dialog');fill();dialog.showModal()}
  dialog.addEventListener('close',()=>dialog.classList.remove('wide-dialog'))
  find('#import').onclick=()=>wide('Impor data produk',()=>importForm(detail,{api,esc}))
  find('#photos').onclick=()=>wide('Foto massal',()=>photosForm(detail,{api,esc,P}))
  find('#export').onclick=()=>downloadSheet(P,CATS)
 }
 find('#status').onchange=render
 render()
 }catch(e){root.textContent=e.message}
}

async function integrations(work,api,esc){
 const model=await api('integrations')
 const find=s=>work.querySelector(s)
 const names=['Sandbox','Produksi']
 const render=(index,message='')=>{
  const profile=model.profiles[index]
  const {visible,enabled,stored,live,source}=profile
  const name=names[index]
  const input=(key,label,placeholder='',props='')=>`<label>${label}<input name="${key}" value="${esc(visible[key])}" placeholder="${placeholder}" ${props}></label>`
  const secret=(id,key,label)=>`<div class="wide"><label>${label}
   <input type="password" name="${key}" spellcheck="false" autocomplete="new-password" maxlength="4096" placeholder="${stored[id]?'••••••••  Kosongkan untuk mempertahankan':'Belum disimpan'}"></label>
   ${stored[id]?`<label class="remove"><input type="checkbox" name="clear-${id}"> Hapus kunci tersimpan</label>`:''}</div>`
  const heading=(id,title,desc)=>`<div class="wide provider-title"><div><h3>${title}</h3><p>${desc}</p></div>
   <label class="switch"><input type="checkbox" name="${id}" ${enabled[id]?'checked':''}> Aktifkan</label></div>`
  work.innerHTML=`<form id="connections" method="post" autocomplete="off">
   <div class="profilebar"><div class="modepick">${names.map((n,i)=>`<button type="button" data-mode="${i}" aria-pressed="${i===index}">${n}</button>`).join('')}</div>
   <span class="muted">Toko saat ini · ${names[Number(model.active)]}</span></div>
   <p class="profile-note">${live===model.active?'Perubahan yang disimpan langsung berlaku di toko.':'Anda mengedit profil cadangan. Ubah mode toko melalui Pengaturan.'} ${source==='env'?'Nilai awal berasal dari server. Setelah disimpan, profil ini mengikuti pengaturan admin.':''}</p>
   <div class="box fields">
    ${input('STORE_URL','URL publik toko','https://toko.example.com','type="url"')}
    <div class="hook"><span>Payment Notification URL · Midtrans</span><div><code id="hook-url"></code><button type="button" class="btn out" id="copy-hook">Salin</button></div></div>
   </div>
   <div class="box fields split">
    ${heading('mid','Midtrans','QRIS dan virtual account melalui Snap. Jika nonaktif, toko memakai transfer manual.')}
    ${secret('mid','MIDTRANS_SERVER_KEY','Server Key · '+name)}
   </div>
   <div class="box fields split">
    ${heading('bite','Biteship','Tarif dan penjemputan kurir. Jika nonaktif, tarif manual berlaku.')}
    ${secret('bite','BITESHIP_API_KEY','API Key · '+name)}
    ${input('ORIGIN_NAME','Nama pengirim') }
    ${input('ORIGIN_PHONE','Telepon pengirim','628123456789','type="tel"')}
    ${input('ORIGIN_ADDRESS','Alamat lengkap gudang')}
    ${input('ORIGIN_POSTAL_CODE','Kode pos gudang','12345','inputmode="numeric" maxlength="5"')}
   </div>
   <div class="box fields">
    ${heading('gmail','Gmail',live?'Notifikasi pesanan dikirim ke pelanggan.':'Semua notifikasi uji hanya dikirim ke alamat pengirim.')}
    ${input('GMAIL_USER','Email pengirim','toko@gmail.com','type="email"')}
    ${secret('gmail','GMAIL_APP_PASSWORD','App Password Google · 16 karakter')}
    <div class="mailtools"><a href="https://myaccount.google.com/apppasswords" target="_blank" rel="noopener">Buat App Password ↗</a>
    <button type="button" id="send-test" class="btn out" ${enabled.gmail?'':'disabled'}>Kirim tes ke pengirim</button></div>
   </div>
   <div class="apply"><output role="status" aria-live="polite"></output><button class="btn pri" type="submit">Simpan profil ${name}</button></div>
  </form>`
  const form=find('#connections'),out=find('output'),test=find('#send-test')
  const status=(text,error=false)=>{out.textContent=text;out.classList.toggle('problem',error)}
  status(message)
  const hook=()=>{
   const v=form.elements.STORE_URL.value.trim().replace(/\/$/,'')
   const valid=/^https:\/\/[a-z0-9.-]+(:\d+)?$/i.test(v)
   find('#hook-url').textContent=valid?v+'/api/midtrans/notification':'Masukkan URL HTTPS untuk membuat tautan.'
   find('#copy-hook').disabled=!valid
  }
  hook()
  find('#copy-hook').onclick=async()=>{
   try{await navigator.clipboard.writeText(find('#hook-url').textContent);status('URL disalin.')}
   catch{status('Pilih dan salin URL secara manual.',true)}
  }
  let dirty=false
  form.oninput=()=>{
   dirty=true;test.disabled=true;status('Simpan perubahan sebelum menguji email.');hook()
   for(const id of ['mid','bite','gmail']){
    const clear=form.elements['clear-'+id]
    if(clear?.checked)form.elements[id].checked=false
   }
  }
  form.querySelectorAll('[data-mode]').forEach(button=>button.onclick=()=>{
   const i=Number(button.dataset.mode)
   if(i!==index&&(!dirty||confirm('Abaikan perubahan yang belum disimpan?')))render(i)
  })
  test.onclick=async()=>{
   test.disabled=true
   try{await api('integrations/test-mail',{live,version:model.version});status('Gmail menerima email uji. Periksa kotak masuk pengirim.')}
   catch(e){status(e.message,true)}
   finally{test.disabled=dirty||!enabled.gmail}
  }
  form.onsubmit=async e=>{
   e.preventDefault()
   const values=Object.fromEntries(new FormData(form)),enabled={},clear={}
   for(const id of ['mid','bite','gmail']){
    enabled[id]=!!values[id];clear[id]=!!values['clear-'+id]
   }
   if((Object.values(clear).some(Boolean)||(live&&model.active))&&!confirm('Terapkan perubahan pada profil '+name+'?'))return
   const controls=[...form.querySelectorAll('input,button')].filter(x=>!x.disabled)
   controls.forEach(x=>x.disabled=true)
   try{
    await api('integrations/save',{live,version:model.version,values,enabled,clear})
    form.reset()
    sessionStorage.setItem('sp-saved-mode',String(index))
    location.reload()
   }catch(e){status(e.message,true);controls.forEach(x=>x.disabled=false)}
  }
 }
 const saved=sessionStorage.getItem('sp-saved-mode')
 sessionStorage.removeItem('sp-saved-mode')
 render(saved===null?Number(model.active):Number(saved),saved===null?'':'Profil tersimpan.')
}
