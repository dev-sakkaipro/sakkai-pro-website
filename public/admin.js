/* Admin dashboard: a dark sidebar with the menu, a top bar with the page title and its buttons,
   and one address per page (/admin, /admin/orders, /admin/products/AA-501, ...). */
import {productEditor,productsTab,categoriesTab,pagesTab,guidesTab,readinessTab,readinessItems} from './admin-catalog.js'
import {icon,LOGO,MARK,st,ORDER_KIND,setTop,link,saving,sectionNav,bindSections,thumb,rowLinks} from './admin-ui.js'

const PAGES={home:'Ringkasan',orders:'Pesanan',products:'Produk',categories:'Kategori',pages:'Halaman',guides:'Panduan',readiness:'Kesiapan',settings:'Pengaturan',integrations:'Integrasi'}
const GROUPS=[['Utama',['home','orders']],['Katalog',['products','categories']],['Konten',['pages','guides']],['Toko',['readiness','settings','integrations']]]
const href=tab=>tab==='home'?'/admin':'/admin/'+tab
const OPEN=['pending','paid','packed']
const shown=p=>(p.status??'tampil')==='tampil'

function shell(){
 return `<div class="adm">
 <aside class="adm-side" aria-label="Menu admin">
  <div class="adm-brand"><a class="adm-logo" href="/admin" aria-label="Ringkasan admin">${LOGO}${MARK}</a><span class="adm-tag">Admin</span>
   <button type="button" class="adm-ico adm-close" aria-label="Tutup menu">${icon('close')}</button></div>
  <nav class="adm-nav">${GROUPS.map(([group,tabs])=>`<div class="adm-grp"><div class="adm-gl">${group}</div>
   ${tabs.map(t=>`<a href="${href(t)}" data-tab="${t}" title="${PAGES[t]}">${icon(t)}<span>${PAGES[t]}</span><b class="adm-badge" data-for="${t}" hidden></b></a>`).join('')}</div>`).join('')}</nav>
  <div class="adm-foot"><a href="/" title="Lihat toko">${icon('shop')}<span>Lihat toko</span></a>
   <div class="adm-who"><span class="adm-av" aria-hidden="true">A</span><div><b>admin</b><small>Sakkai Pro</small></div>
   <button type="button" id="logout" class="adm-ico" aria-label="Keluar" title="Keluar">${icon('logout')}</button></div></div>
 </aside>
 <div class="adm-scrim"></div>
 <div class="adm-main">
  <header class="adm-top"><button type="button" class="adm-ico adm-menu" aria-label="Buka menu">${icon('menu')}</button>
   <div class="adm-tt"><div class="adm-crumb" id="admCrumb"></div><h1 id="admTitle"></h1><p id="admSub"></p></div>
   <div class="adm-acts" id="admActs"></div><a class="adm-mode" id="admMode" href="/admin/settings#mode"></a></header>
  <div class="adm-body" id="workspace"></div>
 </div>
</div>`
}

function bind(root,logout){
 const q=s=>root.querySelector(s),open=on=>q('.adm').classList.toggle('open',on)
 q('#logout').onclick=logout
 q('.adm-menu').onclick=()=>open(true)
 q('.adm-close').onclick=()=>open(false)
 q('.adm-scrim').onclick=()=>open(false)
}

// Highlights the current page in the menu.
function mark(root,tab){
 root.querySelectorAll('.adm-nav a').forEach(a=>{
  const on=a.dataset.tab===tab
  a.classList.toggle('on',on)
  if(on)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')
 })
}

let current=0
export async function panel(ctx,tab,sub){
 const {api,P,user,esc,auth,bindAuth,logout}=ctx
 const root=document.querySelector('#panel'),find=s=>root.querySelector(s)
 document.title='Admin · Sakkai Pro'
 if(user!=='admin'){
  root.innerHTML='<h1 class="pg-h1">Sakkai Pro Admin</h1>'+auth(true)
  bindAuth();return
 }
 tab=tab||'home'
 if(!Object.hasOwn(PAGES,tab)){
  tab=tab==='content'?'pages':'home';sub=undefined
  if(typeof history!=='undefined')history.replaceState(null,'',href(tab))
 }
 const mine=++current,built=root.dataset?.shell==='1'
 if(built){
  mark(root,tab);find('.adm').classList.remove('open')
  find('#workspace').innerHTML='<p class="adm-loading">Memuat…</p>'
 }else root.innerHTML='<p class="adm-loading">Memuat…</p>'
 try{
  const data=await api('admin')
  if(mine!==current)return
  if(!built){root.innerHTML=shell();if(root.dataset)root.dataset.shell='1';bind(root,logout)}
  const {shop,orders,services,pages}=data
  const live=orders.filter(o=>o.live===shop.live)
  const counts={orders:live.filter(o=>OPEN.includes(o.status)).length,readiness:readinessItems({P,pages,shop,services}).filter(x=>!x.ok).length}
  root.querySelectorAll('.adm-badge').forEach(b=>{const n=counts[b.dataset.for];b.hidden=!n;b.textContent=n||''})
  const mode=find('#admMode')
  mode.textContent=shop.live?'Live':'Mode uji';mode.classList.toggle('live',!!shop.live)
  mode.title=shop.live?'Toko menerima pesanan asli':'Pesanan hanya untuk uji. Ubah di Pengaturan.'
  mark(root,tab)
  document.title=PAGES[tab]+' · Admin Sakkai Pro'
  const work=find('#workspace')
  work.innerHTML=''
  const top=t=>setTop(root,t,esc)
  top({title:PAGES[tab]})
  const c={...ctx,...data,root,find,work,top,live}
  if(tab==='home')homeTab(c)
  else if(tab==='orders')ordersTab(c)
  else if(tab==='products')sub?productEditor(c,sub):productsTab(c)
  else if(tab==='categories')categoriesTab(c)
  else if(tab==='pages')pagesTab(c)
  else if(tab==='guides')guidesTab(c)
  else if(tab==='readiness')readinessTab(c)
  else if(tab==='settings')settingsTab(c)
  else{top({title:'Integrasi',sub:'Midtrans untuk pembayaran, Biteship untuk kurir, dan Gmail untuk email.'});await integrations(work,api,esc)}
  if(typeof location!=='undefined'&&/^#[a-z][\w-]*$/.test(location.hash))find(location.hash)?.scrollIntoView()
 }catch(e){(find('#workspace')||root).textContent=e.message}
}

/* Ringkasan: money and orders at a glance, what needs attention, and whether the shop is ready. */
function homeTab({work,top,P,live,shop,services,mail,pages,fmt,esc,date,labels}){
 top({title:'Ringkasan',sub:new Date().toLocaleDateString('id-ID',{weekday:'long',day:'numeric',month:'long',year:'numeric',timeZone:'Asia/Jakarta'}),
  actions:`<a class="btn pri" href="/admin/products/baru">${icon('plus')}Tambah produk</a>`})
 const paid=live.filter(o=>['paid','packed','shipped','done'].includes(o.status))
 const waiting=live.filter(o=>o.status==='pending'),toShip=live.filter(o=>['paid','packed'].includes(o.status))
 const low=P.filter(p=>shown(p)&&p.stock<=3)
 const test=shop.live?'':' uji'
 const metric=(name,kind,label,value,note)=>`<div class="adm-card adm-metric"><div class="adm-mh"><span class="adm-mi ${kind}">${icon(name)}</span>${label}</div><div class="adm-mv">${value}</div><div class="adm-mn">${note}</div></div>`
 const recent=live.slice(0,5)
 const reasons=p=>[p.stock<=3&&st('r','Stok tinggal '+p.stock),!p.photo&&st('n','Belum ada foto'),!p.verified&&st('y','Belum dicek owner')].filter(Boolean)
 const attention=P.filter(shown).map(p=>({p,why:reasons(p)})).filter(x=>x.why.length).sort((a,b)=>(b.p.stock<=3)-(a.p.stock<=3)||(!b.p.photo)-(!a.p.photo))
 const items=readinessItems({P,pages,shop,services}),done=items.filter(x=>x.ok).length
 const service=(name,title,detail,chip)=>`<li><span class="adm-si">${icon(name)}</span><div><b>${title}</b><small>${detail}</small></div>${chip}</li>`
 work.innerHTML=`<div class="adm-metrics">
  ${metric('wallet','g','Pembayaran diterima',fmt(paid.reduce((sum,o)=>sum+o.total,0)),paid.length+' pesanan'+test)}
  ${metric('clock','y','Menunggu pembayaran',waiting.length,waiting.length?'Pesanan'+test+' belum dibayar':'Tidak ada')}
  ${metric('truck','b','Perlu dikirim',toShip.length,toShip.length?'Sudah dibayar, belum dikirim':'Tidak ada')}
  ${metric('alert','r','Stok ≤ 3',low.length,low.length?esc(low.slice(0,2).map(p=>p.card+' tinggal '+p.stock).join(', ')):'Stok produk aman')}
 </div>
 <div class="adm-cols"><div class="adm-colL">
  <section class="adm-card"><div class="adm-ch"><div><h2>Pesanan terbaru</h2><p>${recent.length?'Pesanan'+test+' paling baru':'Belum ada pesanan'+test}</p></div>${link('/admin/orders','Lihat semua pesanan')}</div>
   ${recent.length?`<div class="adm-tbox"><table class="atbl"><thead><tr><th scope="col">No. pesanan</th><th scope="col">Pembeli</th><th scope="col">Tanggal</th><th scope="col" class="num">Total</th><th scope="col">Status</th></tr></thead><tbody>
   ${recent.map(o=>`<tr class="go"><td><a class="mono" href="/admin/orders?id=${encodeURIComponent(o.id)}">${esc(o.id)}</a></td><td><b>${esc(o.name)}</b><small>${esc(o.city)}</small></td><td class="nowrap">${date(o.created)}</td><td class="num"><b>${fmt(o.total)}</b></td><td>${st(ORDER_KIND[o.status],labels[o.status])}</td></tr>`).join('')}
   </tbody></table></div>`:'<p class="adm-empty">Pesanan baru akan muncul di sini.</p>'}</section>
  <section class="adm-card"><div class="adm-ch"><div><h2>Produk perlu perhatian</h2><p>Stok menipis, belum ada foto, atau data belum dicek owner</p></div>${link('/admin/products','Semua produk')}</div>
   ${attention.length?`<div class="adm-tbox"><table class="atbl"><thead><tr><th scope="col">Produk</th><th scope="col">Alasan</th><th scope="col" class="num"><span class="sr">Aksi</span></th></tr></thead><tbody>
   ${attention.slice(0,5).map(({p,why})=>`<tr class="go"><td><a class="adm-pc" href="/admin/products/${encodeURIComponent(p.slug)}">${thumb(p,esc)}<span><b>${esc(p.card)}</b><small class="mono">${esc(p.sku||p.slug)}</small></span></a></td><td><span class="adm-tags">${why.join('')}</span></td><td class="num"><span class="adm-link">Buka</span></td></tr>`).join('')}
   </tbody></table></div>${attention.length>5?`<p class="adm-tfoot">dan ${attention.length-5} produk lain</p>`:''}`:'<p class="adm-empty">Semua produk yang tampil sudah lengkap.</p>'}</section>
 </div><div class="adm-colR">
  <section class="adm-card"><div class="adm-ch"><h2>Kesiapan toko</h2>${link('/admin/readiness','Buka Kesiapan')}</div>
   <div class="adm-ready"><div class="adm-rl"><span>Siap untuk live</span><b>${done} dari ${items.length} beres</b></div><div class="adm-bar"><i style="width:${Math.round(done/items.length*100)}%"></i></div></div>
   <ul class="adm-todo">${[...items.filter(x=>!x.ok),...items.filter(x=>x.ok)].slice(0,6).map(x=>x.ok?`<li>${icon('check').replace('<svg','<svg class="ok"')}<span class="done">${esc(x.title)}</span></li>`
    :`<li>${icon('alert').replace('<svg','<svg class="w"')}<span>${esc(x.short)}</span><a class="adm-link" href="${x.href}">${x.action}</a></li>`).join('')}</ul></section>
  <section class="adm-card"><div class="adm-ch"><h2>Status layanan</h2>${link('/admin/integrations','Integrasi')}</div><ul class="adm-svc">
   ${service('wallet','Pembayaran',services.mid?'Midtrans, QRIS dan virtual account':shop.bank?'Transfer bank, dikonfirmasi admin':'Rekening belum diisi',services.mid?st(shop.live?'g':'y',shop.live?'Produksi':'Sandbox'):st(shop.bank?'n':'r',shop.bank?'Manual':'Belum diatur'))}
   ${service('truck','Pengiriman',services.bite?'Biteship, tarif kurir otomatis':'Tarif manual per kota',services.bite?st('g','Aktif'):st('n','Manual'))}
   ${service('mail','Email toko',services.gmail?'Gmail, '+mail+' email dalam antrean':'Gmail belum tersambung',services.gmail?st('g','Aktif'):st('n','Nonaktif'))}
   ${service('shop','Mode toko',shop.live?'Menerima pesanan asli':'Pesanan hanya untuk uji',shop.live?st('g','Live'):st('y','Mode uji'))}
  </ul></section>
 </div></div>`
 rowLinks(work)
}

/* Pesanan: table with search and status filter; an order opens in a panel on the right. */
function ordersTab({root,work,top,orders,shop,api,esc,fmt,date,labels,receipt}){
 const counts=Object.fromEntries(Object.keys(labels).map(k=>[k,orders.filter(o=>o.status===k).length]))
 top({title:'Pesanan',sub:orders.length?orders.length+' pesanan'+(shop.live?'':'. Toko masih mode uji, pesanan uji diberi tanda Uji.'):'Belum ada pesanan.'})
 work.innerHTML=`<section class="adm-card"><div class="adm-filters">
  <label class="adm-search">${icon('search')}<input id="filter" type="search" placeholder="Cari nomor, nama, email, atau resi" aria-label="Cari pesanan"></label>
  <div class="adm-chips" id="chips">${[['','Semua',orders.length],...Object.entries(labels).map(([k,v])=>[k,v,counts[k]])].map(([k,v,n])=>`<button type="button" data-k="${k}" class="${k?'':'on'}">${v}<em>${n}</em></button>`).join('')}</div></div>
  <div class="adm-tbox"><table class="atbl"><thead><tr><th scope="col">No. pesanan</th><th scope="col">Pembeli</th><th scope="col">Tanggal</th><th scope="col">Kurir</th><th scope="col" class="num">Total</th><th scope="col">Status</th></tr></thead><tbody id="rows"></tbody></table></div>
  <p class="adm-tfoot" id="count"></p></section>
  <dialog class="adm-sheet"><div class="adm-sh"><strong id="heading"></strong><button type="button" class="adm-ico close" aria-label="Tutup">${icon('close')}</button></div><div id="detail"></div></dialog>`
 const q=s=>work.querySelector(s),dialog=q('dialog'),detail=q('#detail')
 q('.close').onclick=()=>dialog.close()
 let status=''
 function render(){
  const text=q('#filter').value.toLowerCase()
  const list=orders.filter(o=>(!status||o.status===status)&&(o.id+' '+o.name+' '+o.email+' '+(o.resi||'')).toLowerCase().includes(text))
  q('#rows').innerHTML=list.map((o,i)=>`<tr class="go" data-i="${i}" tabindex="0"><td><span class="mono">${esc(o.id)}</span>${o.live?'':' <span class="adm-test">Uji</span>'}</td><td><b>${esc(o.name)}</b><small>${esc(o.city)}</small></td>
   <td class="nowrap">${date(o.created)}</td><td>${esc(o.courier||'')}${o.resi?`<small class="mono">${esc(o.resi)}</small>`:''}</td><td class="num"><b>${fmt(o.total)}</b></td><td>${st(ORDER_KIND[o.status],labels[o.status])}</td></tr>`).join('')
  q('#count').textContent=list.length?list.length+' pesanan':''
  if(!list.length)q('#rows').innerHTML=`<tr><td colspan="6" class="adm-empty">${orders.length?'Tidak ada pesanan yang cocok.':'Belum ada pesanan. Pesanan baru akan muncul di sini.'}</td></tr>`
  q('#rows').querySelectorAll('tr.go').forEach(tr=>{
   const o=list[+tr.dataset.i]
   tr.onclick=()=>open(o)
   tr.onkeydown=e=>{if(e.key==='Enter')open(o)}
  })
 }
 q('#filter').oninput=render
 q('#chips').querySelectorAll('button').forEach(b=>b.onclick=()=>{
  status=b.dataset.k
  q('#chips').querySelectorAll('button').forEach(x=>x.classList.toggle('on',x===b))
  render()
 })
 const field=(k,label,v='',options='')=>`<label>${label}<input name="${k}" value="${esc(v)}" ${options}></label>`
 function open(o){
  q('#heading').textContent=(o.live?'Pesanan ':'Pesanan uji ')+o.id
  const verify=o.mid&&o.status==='pending'
  const ship=o.service&&['packed','shipped'].includes(o.status)
  const uncertain=o.bookingStarted&&!o.booking
  const next=verify||(ship&&o.status==='packed'&&!o.resi)?null:{pending:'paid',paid:'packed',packed:'shipped',shipped:'done'}[o.status]
  detail.innerHTML=receipt(o,true)+(verify||ship?`<div class="fields">
  ${o.booking?`<small>Biteship ID · ${esc(o.booking)}</small>`:''}
  ${uncertain?'<p class="notice">Periksa dasbor Biteship. Masukkan ID pesanan yang sudah dibuat, atau kosongkan hanya jika belum ada penjemputan.</p><input id="external" placeholder="ID Biteship">':''}
  <button class="btn out" id="sync">${verify?'Cek pembayaran Midtrans':uncertain?'Rekonsiliasi Biteship':o.booking?'Cek status Biteship':'Pesan penjemputan Biteship'}</button><output id="feedback"></output></div>`:'')+(next?`<form id="statusForm" class="fields">
  ${next==='shipped'?field('resi','Nomor resi',o.resi||'',ship?'readonly':'required minlength="3"'):''}
  <button class="btn pri" value="${next}">${next==='paid'?'Konfirmasi pembayaran':'Tandai '+labels[next]}</button>
  ${next==='paid'?'<button class="btn out" value="cancelled">Batalkan dan kembalikan stok</button>':''}<output></output></form>`:'')
  const d=s=>detail.querySelector(s)
  if(verify||ship)d('#sync').onclick=async e=>{
   const btn=e.currentTarget
   if(ship&&!o.booking&&!confirm(uncertain?'Sudah memeriksa pesanan di Biteship?':'Pesan penjemputan sekarang? '+(o.live?'Biaya pengiriman dapat ditagihkan.':'Mode uji.')))return
   btn.disabled=true
   try{
    const result=await api(verify?'verify':uncertain?'reconcile':'book',{id:o.id,booking:d('#external')?.value.trim()})
    if(verify&&result.status==='pending')d('#feedback').textContent='Pembayaran belum diterima.'
    else location.reload()
   }catch(e){d('#feedback').textContent=e.message+(ship?' Muat ulang dan periksa Biteship.':'')}
   finally{btn.disabled=false}
  }
  if(next)d('#statusForm').onsubmit=async e=>{
   e.preventDefault()
   const status=e.submitter.value
   if(!confirm(status==='paid'?'Dana sudah masuk ke rekening toko?':'Ubah status menjadi '+labels[status]+'?'))return
   try{await api('status',{id:o.id,status,resi:d('[name=resi]')?.value});location.reload()}
   catch(e){d('#statusForm output').textContent=e.message}
  }
  dialog.showModal()
 }
 render()
 const wanted=typeof location!=='undefined'&&new URLSearchParams(location.search).get('id')
 const hit=wanted&&orders.find(o=>o.id===wanted)
 if(hit)open(hit)
}

/* Pengaturan: one form in sections, saved with the button in the top bar. */
function settingsTab({root,work,top,shop,services,P,api,esc}){
 const unchecked=P.filter(p=>shown(p)&&!p.verified).length
 const field=(k,label,v='',options='')=>`<label>${label}<input name="${k}" value="${esc(v)}" ${options}></label>`
 const area=(k,label,v)=>`<label class="wide">${label}<textarea rows="3" name="${k}">${esc(v)}</textarea></label>`
 const sec=(id,title,desc,body)=>`<section class="adm-card" id="${id}"><div class="adm-ch"><div><h2>${title}</h2>${desc?`<p>${desc}</p>`:''}</div></div><div class="adm-sec fields split">${body}</div></section>`
 const parts=[['kontak','Kontak toko'],['pembayaran','Pembayaran'],['pengiriman','Pengiriman'],['marketplace','Toko marketplace'],['garansi','Garansi dan retur'],['mode','Mode toko']]
 top({title:'Pengaturan',sub:'Kontak, pembayaran, pengiriman, dan mode toko.',actions:`<output id="saveMsg" role="status"></output><button class="btn pri" type="submit" form="editor" id="save">${icon('check')}Simpan perubahan</button>`})
 work.innerHTML=`<div class="adm-edit">${sectionNav(parts)}<form id="editor" class="adm-form">
 ${sec('kontak','Kontak toko','Tampil di footer, halaman kontak, dan tombol WhatsApp.',
  field('wa','WhatsApp Business (62…)',shop.wa)+field('contact','Alamat dan jam operasional',shop.contact)
  +field('notify','Email notifikasi pesanan baru (perlu Gmail aktif di Integrasi)',shop.notify||'','type="email" placeholder="admin@contoh.com"'))}
 ${sec('pembayaran','Pembayaran',services.mid?'Midtrans aktif. Rekening di bawah dipakai jika Midtrans dimatikan.':'Pembeli transfer ke rekening ini, lalu admin mengonfirmasi pembayarannya.',
  area('bank','Bank, nomor rekening, dan nama penerima',shop.bank)+'<p class="wide muted">Pembayaran otomatis lewat QRIS dan virtual account diatur di <a href="/admin/integrations"><u>Integrasi</u></a>.</p>')}
 ${sec('pengiriman','Pengiriman',services.bite?'Biteship aktif, jadi tarif manual di bawah tidak digunakan.':'Tarif per kg berdasarkan zona kota. Isi 0 untuk menonaktifkan layanan di zona itu.',
  area('cities','Kota dan zona (satu per baris, misalnya Jakarta=1)',Object.entries(shop.cities).map(x=>x.join('=')).join('\n'))
  +shop.couriers.map((c,i)=>`<div class="wide"><b class="lbl">${esc(c.n)}</b><div class="rates">${[1,2,3,4].map(z=>field('r'+i+z,'Zona '+z,c.r[z],'type="number" min="0" required')).join('')}</div></div>`).join(''))}
 ${sec('marketplace','Toko marketplace','Link toko resmi tampil di halaman Toko Resmi dan di halaman produk.',
  field('st_tokopedia','Link toko Tokopedia',shop.stores?.tokopedia||'','type="url" placeholder="https://www.tokopedia.com/..."')
  +field('st_shopee','Link toko Shopee',shop.stores?.shopee||'','type="url" placeholder="https://shopee.co.id/..."')
  +field('st_tiktok','Link toko TikTok Shop',shop.stores?.tiktok||'','type="url" placeholder="https://www.tiktok.com/..."'))}
 ${sec('garansi','Garansi dan retur','Tampil di halaman Garansi dan Retur.',area('returns','Ketentuan garansi dan retur',shop.returns))}
 ${sec('mode','Mode toko',shop.live?'Toko sedang menerima pesanan asli.':'Toko masih mode uji. Pembeli melihat tanda uji dan pembayaran memakai Sandbox.',
  `<p class="wide muted">Profil Sandbox dan Produksi diatur di <a href="/admin/integrations"><u>Integrasi</u></a>. Centang di bawah untuk memakai profil Produksi.</p>
  ${unchecked?`<p class="wide notice">${unchecked} produk yang tampil belum dicek owner, jadi harga dan stoknya masih contoh. Lihat <a href="/admin/readiness"><u>Kesiapan</u></a> sebelum menerima pesanan asli.</p>`:''}
  <label class="wide notice check"><input type="checkbox" name="live" ${shop.live?'checked':''}> Terima pesanan asli. Saya sudah memeriksa stok, harga, foto, berat, tarif, dan rekening.</label>`)}
 </form></div>`
 bindSections(work)
 saving(root,work.querySelector('#editor'),async d=>{
  const cities={}
  for(const line of d.cities.trim().split('\n')){
   const parts=line.split('=')
   if(parts.length!==2||!parts[0].trim()||!Number(parts[1]))throw Error('Periksa daftar kota dan zona.')
   cities[parts[0].trim()]=Number(parts[1])
  }
  const rates=shop.couriers.map((_,i)=>[0,...[1,2,3,4].map(z=>Number(d['r'+i+z]))])
  await api('settings',{...d,version:shop.version,live:!!d.live,cities,rates,stores:{tokopedia:d.st_tokopedia.trim(),shopee:d.st_shopee.trim(),tiktok:d.st_tiktok.trim()}})
 })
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
