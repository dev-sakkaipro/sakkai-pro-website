import {panel} from './admin.js'
async function api(route,data={}){
 const response=await fetch('/api/'+route,{method:'POST',headers:{'Content-Type':'application/json','X-Shop':'1'},body:JSON.stringify(data)})
 const result=await response.json()
 if(!response.ok)throw Error(result.error)
 return result
}
const {products:P,user,settings}=await api('store').catch(e=>{document.querySelector('#app').textContent='Toko belum dapat dimuat. Muat ulang halaman.';throw e})
const {mid,bite}=settings.services
const returned=new URLSearchParams(location.search).get('order')
if(returned&&/^SP-[A-F0-9]+$/.test(returned))history.replaceState(null,'','/#/cek-pesanan?id='+returned)
if(mid){
 document.querySelector('#methods').textContent='QRIS · Virtual Account'
 document.querySelector('#processor').textContent='Midtrans'
}
const {cities:CITIES,couriers:COURIERS}=settings
document.querySelector('#contact').textContent=settings.contact||'Sakkai Pro Indonesia'
document.querySelector('#testbar').hidden=settings.live
const IMG=Object.fromEntries(['AA-501','AA-103','AA-410'].map(m=>['hero-'+m,'/images/hero-'+m+'.webp']))
const labels={pending:'Menunggu pembayaran',paid:'Pembayaran diterima',packed:'Dikemas',shipped:'Dikirim',done:'Selesai',cancelled:'Dibatalkan'}
const date=t=>new Date(t).toLocaleString('id-ID',{dateStyle:'medium',timeStyle:'short'})
const ctx=()=>({api,P,user,labels,date,esc,fmt,CATS,auth,bindAuth,logout,receipt,toast})
document.addEventListener('click',e=>{if(e.target.closest('[data-chat]')){e.preventDefault();openChat()}})
const CATS = {
  pompa:{name:'Pompa',title:'Pompa Air Celup & Power Head Aquarium',desc:'Pompa air celup dan power head Sakkai Pro untuk sirkulasi akuarium, aquascape, kolam, dan hidroponik. Pilih berdasarkan debit air dan tinggi angkat.'},
  filter:{name:'Filter',title:'Filter Aquarium: Gantung, Internal, Canister & Sponge',desc:'Filter gantung (hang on), filter internal, filter canister eksternal, filter atas, dan sponge filter Sakkai Pro. Pilih sesuai volume air akuarium Anda.'},
  lampu:{name:'Lampu',title:'Lampu LED Aquascape & Aquarium',desc:'Lampu LED gantung Sakkai Pro seri H untuk akuarium 20 sampai 60 cm. Pilih sesuai panjang akuarium.'},
  aerator:{name:'Aerator',title:'Aerator & Pompa Udara Aquarium',desc:'Aerator Sakkai Pro 1 lubang, 2 lubang, dan AC/DC untuk menambah oksigen di akuarium.'},
  media:{name:'Media Filter',title:'Media Filter Aquarium',desc:'Media filter biologis dan mekanis Sakkai Pro: rumah bakteri, kapas, dan busa filter.'}
};
const bySlug=s=>P.find(p=>p.slug===s);
const $=(s,el=document)=>el.querySelector(s);
const fmt=n=>'Rp'+Math.round(n).toLocaleString('id-ID');
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const norm=s=>(s||'').toLowerCase().replace(/sak+ai\s*pro/g,' ').replace(/[^a-z0-9]/g,'');
const imgOf=p=>esc(p.photo);
function pic(p,cls=''){const s=imgOf(p);return s?`<img class="${cls}" src="${s}" alt="${esc(p.title)}">`:`<div class="noimg"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-8 8"/></svg>Foto belum tersedia</div>`;}
const ICON={
 pompa:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="5" y="9" width="11" height="11" rx="2"/><path d="M8 9V6h5v3M16 13h3a2 2 0 0 1 2 2v1"/><path d="M9 14h3"/></svg>',
 filter:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M5 4h14l-1.5 16h-11z"/><path d="M7 9h10M7.5 13h9M8 17h8"/></svg>',
 lampu:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="2.5" y="7" width="19" height="4" rx="1.5"/><path d="M4 11l-1 4M20 11l1 4M8 14v2M12 14v3M16 14v2"/></svg>',
 aerator:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="8" cy="16" r="3"/><circle cx="15" cy="10" r="2.2"/><circle cx="10" cy="6" r="1.5"/><circle cx="18" cy="17" r="1.6"/></svg>',
 media:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="4" y="4" width="16" height="16" rx="2"/><path d="M4 9h16M4 14h16M9 4v16M14 4v16"/></svg>'
};
const CHEV='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="m9 6 6 6-6 6"/></svg>';

/* state */
const store={get(k,d){try{return JSON.parse(localStorage.getItem(k))??d}catch(e){return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};
let cart=store.get('sp_cart',[]);
if(!Array.isArray(cart))cart=[];
cart=cart.filter(i=>i&&bySlug(i.s)&&Number.isInteger(i.q)&&i.q>0&&i.q<=99);
function saveCart(){store.set('sp_cart',cart);const n=cart.reduce((a,b)=>a+b.q,0);const b=$('#cartCount');b.textContent=n;b.hidden=!n;}
function addToCart(slug,q=1){
 const it=cart.find(x=>x.s===slug),n=(it?.q||0)+q
 if(!Number.isInteger(q)||n>Math.min(99,bySlug(slug).stock))return toast('Periksa jumlah dan stok tersedia')
 if(it)it.q=n;else cart.push({s:slug,q})
 saveCart();toast('Ditambahkan ke keranjang')
}
function toast(t){const el=$('#toast');el.textContent=t;el.classList.add('on');clearTimeout(el._t);el._t=setTimeout(()=>el.classList.remove('on'),1800);}

/* search */
function search(q){
  const n=norm(q);if(!n)return[];
  const toks=q.toLowerCase().replace(/sak+ai\s*pro/g,' ').split(/[^a-z0-9]+/).filter(t=>t.length>1);
  return P.map(p=>{
    const mn=norm(p.m);let s=0,exact=false;
    if(mn===n){s=100;exact=true}
    else if(n.length>=4&&n.includes(mn)){s=95;exact=true}
    else if(n.length>=2&&mn.startsWith(n))s=80;
    else{const hay=(p.card+' '+p.t+' '+CATS[p.c].name+' '+p.sub).toLowerCase();const hits=toks.filter(t=>hay.includes(t)).length;if(hits)s=10*hits+(hits===toks.length?20:0);}
    return{p,s,exact};
  }).filter(x=>x.s>0).sort((a,b)=>b.s-a.s);
}
const qEl=$('#q'),sugg=$('#sugg');let sIdx=-1;
qEl.addEventListener('input',()=>{
  const r=search(qEl.value).slice(0,6);sIdx=-1;
  if(!qEl.value.trim()){sugg.classList.remove('on');return}
  sugg.innerHTML=(r.length?r.map(x=>`<a href="#/produk/${encodeURIComponent(x.p.slug)}">${imgOf(x.p)?`<img src="${imgOf(x.p)}" alt="">`:'<img alt="">'}<div><div class="m">${esc(x.p.card)}</div><div class="s">${x.exact?'Kode model cocok · ':''}${CATS[x.p.c].name} · ${esc(x.p.sub)}</div></div></a>`).join(''):'<div class="hint">Tidak ada yang cocok. Coba kode model, misalnya AA-501, AA 501, atau AA501.</div>')+(r.length?`<div class="hint">Tekan Enter untuk melihat semua hasil “${esc(qEl.value)}”</div>`:'');
  sugg.classList.add('on');
});
qEl.addEventListener('keydown',e=>{
  const items=[...sugg.querySelectorAll('a')];
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();if(!items.length)return;sIdx=(sIdx+(e.key==='ArrowDown'?1:-1)+items.length)%items.length;items.forEach((a,i)=>a.classList.toggle('act',i===sIdx));}
  if(e.key==='Enter'){e.preventDefault();if(sIdx>=0&&items[sIdx]){location.hash=items[sIdx].getAttribute('href');}else if(qEl.value.trim()){location.hash='#/cari?q='+encodeURIComponent(qEl.value.trim());}sugg.classList.remove('on');qEl.blur();}
  if(e.key==='Escape')sugg.classList.remove('on');
});
document.addEventListener('click',e=>{if(!e.target.closest('.search'))sugg.classList.remove('on')});
sugg.addEventListener('click',()=>{sugg.classList.remove('on');qEl.value=''});

/* views */
function nb(t){return esc(t).replace(/([A-Z]{1,4}-[0-9]+[A-Z]*)/g,'<span class="nw">$1</span>')}
function card(p){return `<a class="card" href="#/produk/${encodeURIComponent(p.slug)}"><div class="ph">${pic(p)}</div><div class="cb"><div class="cat">${esc(p.sub)}</div><div class="cn">${nb(p.card)}</div><div class="cp">${fmt(p.sim)}</div></div></a>`}
function setMeta(title,desc){document.title=title;const m=document.querySelector('meta[name=description]');if(desc)m.setAttribute('content',desc);}
const FEATURED=['AA-103','AA-501','H-600','AA-410','AA-502','EF-500','ECO-1200L','AA-1600'];

function shopBlock(list,opts={}){
  const cats=opts.cats||Object.keys(CATS);
  return `<div class="shop">
   <aside class="side"><span class="flb"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 6h16M7 12h10M10 18h4"/></svg>Saring</span>
    <div class="grp"><h4>Kategori Produk <span>⌃</span></h4>${cats.map(k=>`<label><input type="checkbox" data-fc="${k}"> ${CATS[k].name}</label>`).join('')}</div>
    <div class="grp"><h4>Stok <span>⌃</span></h4><label><input type="checkbox" data-fs="1"> Tersedia</label></div>
   </aside>
   <div><div class="grid" id="pgrid">${list.map(card).join('')}</div><div id="pnote"></div></div>
  </div>`;
}
function wireShop(all,limit){
  const grid=$('#pgrid'),note=$('#pnote');
  const upd=()=>{
    const cs=[...document.querySelectorAll('[data-fc]:checked')].map(i=>i.dataset.fc);
    const st=$('[data-fs]:checked');
    let l=cs.length?all.filter(p=>cs.includes(p.c)):all;
    if(st)l=l.filter(p=>p.stock>0)
    note.innerHTML='';
    const shown=limit&&!cs.length?l.slice(0,limit):l;
    grid.innerHTML=shown.map(card).join('')||'<p>Belum ada produk yang sesuai.</p>';
    if(limit&&!cs.length)note.innerHTML=`<div style="text-align:center;margin-top:16px"><a class="btn out" href="#/semua">Lihat semua ${all.length} produk ${CHEV}</a></div>`;
  };
  document.querySelectorAll('[data-fc],[data-fs]').forEach(i=>i.addEventListener('change',upd));
  upd();
}

function vHome(){
  setMeta('Sakkai Pro – Toko Resmi Perlengkapan Akuarium & Aquascape','Toko online resmi Sakkai Pro: pompa air celup, filter gantung, filter canister, lampu LED aquascape, aerator dan media filter.');
  const feat=FEATURED.map(bySlug);
  const all=[...feat,...P.filter(p=>!FEATURED.includes(p.slug))];
  return `
  <section class="hero">
    <div class="txt">
      <h1>Perlengkapan akuarium dan aquascape</h1>
      <p>Temukan pompa, filter, lampu, dan aerator.</p>
      <div><a class="btn white" href="#/semua">Lihat Produk ${CHEV}</a></div>
    </div>
    <div class="stage" aria-hidden="true">
      <div class="bubbles"><span style="width:14px;height:14px;left:8%;top:62%"></span><span style="width:9px;height:9px;left:12%;top:48%"></span><span style="width:6px;height:6px;left:15%;top:38%"></span><span style="width:11px;height:11px;right:9%;top:22%"></span></div>
      <div class="shelf"></div>
      ${IMG['hero-AA-501']?`<img class="i2" src="${IMG['hero-AA-501']}" alt="">`:''}
      ${IMG['hero-AA-103']?`<img class="i3" src="${IMG['hero-AA-103']}" alt="">`:''}
      ${IMG['hero-AA-410']?`<img class="i4" src="${IMG['hero-AA-410']}" alt="">`:''}
    </div>
  </section>

  <h2 class="sec">Belanja per kategori</h2>
  <div class="catchips">${Object.keys(CATS).map(k=>`<a class="chip" href="#/kategori/${k}">${ICON[k]}${CATS[k].name}</a>`).join('')}</div>

  <h2 class="sec">Produk pilihan</h2>
  ${shopBlock(all)}

  <div class="why">
    <div><b>Produk resmi</b><span>Dijual langsung oleh Sakkai Pro, bukan pihak ketiga.</span></div>
    <div><b>Garansi resmi</b><span>Klaim garansi lewat admin dengan nomor pesanan. </span></div>
    <div><b>Bayar aman</b><span>${mid?'QRIS dan virtual account via Midtrans.':'Transfer bank dengan konfirmasi admin.'}</span></div>
    <div><b>Pilihan pengiriman</b><span>JNE, TIKI, J&amp;T. Ongkir dan estimasi tampil saat checkout.</span></div>
  </div>

  <h2 class="sec">Panduan memilih</h2>
  <div class="guides">
    <a class="gcard" href="#/panduan/filter-akuarium-60-cm"><span class="k">Panduan</span><b>Filter akuarium 60 cm pakai apa?</b><span>Hitung volume air, lalu pilih jenis filter yang pas.</span></a>
    <a class="gcard" href="#/panduan/perbedaan-aa501-aa502-aa503"><span class="k">Perbandingan</span><b>Perbedaan AA-501, AA-502, dan AA-503</b><span>Bandingkan tiga filter gantung ultra tipis.</span></a>
    <a class="gcard" href="#/panduan/pompa-aerator-atau-filter"><span class="k">Dasar</span><b>Butuh pompa, aerator, atau filter?</b><span>Fungsi masing-masing alat dan kapan dipakai.</span></a>
  </div>`;
}
function afterHome(){const feat=FEATURED.map(bySlug);wireShop([...feat,...P.filter(p=>!FEATURED.includes(p.slug))],8);}

function vCategory(k){
  const all=k?P.filter(p=>p.c===k):P;const C=k?CATS[k]:{name:'Semua Produk',title:'Semua Produk Sakkai Pro',desc:'Katalog resmi Sakkai Pro: pompa, filter, lampu, aerator, dan media filter.'};
  setMeta(C.title+' | Sakkai Pro',C.desc);
  return `<div class="crumb"><a href="#/">Beranda</a> / ${C.name}</div>
  <h1 class="pg-h1">${C.title}</h1><p class="lead">${C.desc}</p>
  ${k==='filter'?`<div class="subchips" style="margin-bottom:16px">${[...new Set(all.map(p=>p.sub))].map(s=>`<a class="chip" href="#/cari?q=${encodeURIComponent(s)}" style="padding:6px 14px">${esc(s)}</a>`).join('')}<a class="chip" href="#/panduan/filter-akuarium-60-cm" style="padding:6px 14px;border-style:dashed">Panduan: filter 60 cm pakai apa?</a></div>`:''}
  <div class="toolbar"><span>${all.length} produk</span></div>
  ${shopBlock(all,{cats:k?[k]:Object.keys(CATS)})}`;
}
function afterCategory(k){wireShop(k?P.filter(p=>p.c===k):P,0);}

function vSearch(q){
  const r=search(q);setMeta('Hasil pencarian “'+q+'” | Sakkai Pro');
  const ex=r.filter(x=>x.exact);
  return `<div class="crumb"><a href="#/">Beranda</a> / Pencarian</div>
  <h1 class="pg-h1">Hasil untuk “${esc(q)}”</h1>
  <p class="lead">${r.length?`${r.length} produk ditemukan.${ex.length?' Kode model yang cocok ditampilkan paling atas.':''}`:'Belum ada produk yang cocok.'} Pencarian mengenali penulisan AA-501, AA 501, dan AA501 sebagai produk yang sama.</p>
  ${r.length?`<div class="grid">${r.map(x=>card(x.p)).join('')}</div>`:`<div class="empty">Coba kata lain, misalnya “pompa”, “filter gantung”, atau kode model. Atau tanya <a href="#/" data-chat style="color:var(--g800);text-decoration:underline">Asisten Sakkai Pro</a>.</div>`}`;
}

function vProduct(slug){
  const p=bySlug(slug);if(!p)return vNotFound();
  setMeta(p.title+' | Sakkai Pro Official',`${p.title}. Produk resmi Sakkai Pro, kode model ${p.m}. Cek harga, stok, spesifikasi, dan garansi. Pembayaran online, kirim JNE, TIKI, J&T.`);
  const rel=P.filter(x=>x.c===p.c&&x!==p).slice(0,4);
  return `<div class="crumb"><a href="#/">Beranda</a> / <a href="#/kategori/${p.c}">${CATS[p.c].name}</a> / ${esc(p.m)}</div>
  <div class="pdp">
    <div><div class="gal">${pic(p)}</div></div>
    <div>
      <div class="tags"><span class="tag">Produk resmi Sakkai Pro</span><span class="tag grey">Kode model ${esc(p.m)}</span><span class="tag grey">SKU ${p.sku}</span></div>
      <h1>${nb(p.title)}</h1>
      <div class="price">${fmt(p.sim)}</div>
      <div class="stock">${p.stock?'Stok: '+p.stock:'Stok habis'}</div>
      <div class="buy">
        <span class="qlb">Jumlah</span><div class="qty"><button data-q="-1" aria-label="Kurangi">−</button><input id="qty" value="1" inputmode="numeric" aria-label="Jumlah"><button data-q="1" aria-label="Tambah">+</button></div>
        <button class="btn pri" id="addCart" ${p.stock?"":"disabled"}>Tambah ke keranjang</button>
        <button class="btn wa" data-wa="${esc(p.m)}"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm5.3 14.2c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .2-3.3-.7-2.8-1.1-4.5-4-4.7-4.2-.1-.2-1.1-1.5-1.1-2.8s.7-2 1-2.3c.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.8 2c.1.2.1.4 0 .5l-.3.5-.4.4c-.1.1-.3.3-.1.6.2.3.7 1.2 1.5 1.9 1 .9 1.9 1.2 2.2 1.3.3.1.4.1.6-.1l.8-1c.2-.3.4-.2.6-.1l1.9.9c.3.1.5.2.5.3.1.2.1.7-.1 1.4z"/></svg>Tanya via WhatsApp</button>
      </div>
      <div class="infol">
        <div><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 7h11v9H3zM14 10h4l3 3v3h-7"/><circle cx="7" cy="17.5" r="1.6"/><circle cx="17" cy="17.5" r="1.6"/></svg><span><b>Pengiriman JNE, TIKI, J&amp;T.</b> Ongkir dan estimasi dihitung otomatis saat checkout sesuai alamat.</span></div>
        <div><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 10h18"/></svg><span>${mid?'<b>Midtrans.</b> Bayar dengan QRIS atau virtual account.':'<b>Transfer bank.</b> Admin memeriksa pembayaran sebelum pengemasan.'}</span></div>
        <div><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 3 4 6v6c0 4.5 3.4 8 8 9 4.6-1 8-4.5 8-9V6z"/><path d="m9 12 2 2 4-4"/></svg><span><b>Garansi resmi.</b> <a href="#/info/garansi">Lihat ketentuan retur</a></span></div>
      </div>
    </div>
  </div>
  <div class="two" style="margin-top:30px">
    <div><h2 class="sec" style="margin-top:0">Spesifikasi</h2>
      <table class="spec"><tr><th>Merek</th><td>Sakkai Pro</td></tr><tr><th>Kode model</th><td>${esc(p.m)}</td></tr><tr><th>Kategori</th><td>${CATS[p.c].name} · ${esc(p.sub)}</td></tr><tr><th>Berat paket</th><td>${Math.round(p.w*1000)} g</td></tr>${p.spec?`<tr><th>Detail</th><td class="pre">${esc(p.spec)}</td></tr>`:''}</table>
    </div>
    <div class="faq"><h2 class="sec" style="margin-top:0">Pertanyaan umum</h2>
      <details open><summary>Apakah ${esc(p.m)} ini produk original?</summary><p>Ya. Produk dijual langsung oleh Sakkai Pro melalui toko resmi ini.</p></details>
      <details><summary>Berapa lama pengiriman?</summary><p>Tergantung kurir dan kota tujuan. Estimasi tampil di halaman checkout sebelum Anda membayar.</p></details>
      <details><summary>Bagaimana cara klaim garansi?</summary><p>Hubungi admin lewat WhatsApp dengan menyebutkan nomor pesanan dan kode model.</p></details>
    </div>
  </div>
  <h2 class="sec">Produk terkait</h2><div class="grid">${rel.map(card).join('')}</div>
  <div class="mbar"><button class="btn wa ic" data-wa="${esc(p.m)}" aria-label="Tanya via WhatsApp"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm5.3 14.2c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .2-3.3-.7-2.8-1.1-4.5-4-4.7-4.2-.1-.2-1.1-1.5-1.1-2.8s.7-2 1-2.3c.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.8 2c.1.2.1.4 0 .5l-.3.5-.4.4c-.1.1-.3.3-.1.6.2.3.7 1.2 1.5 1.9 1 .9 1.9 1.2 2.2 1.3.3.1.4.1.6-.1l.8-1c.2-.3.4-.2.6-.1l1.9.9c.3.1.5.2.5.3.1.2.1.7-.1 1.4z"/></svg></button><button class="btn pri grow" id="addCart2" ${p.stock?"":"disabled"}>Tambah ke keranjang</button></div>`;
}
function afterProduct(slug){
  const q=$('#qty');document.querySelectorAll('[data-q]').forEach(b=>b.onclick=()=>{q.value=Math.max(1,(+q.value||1)+(+b.dataset.q))});
  $('#addCart').onclick=()=>addToCart(decodeURIComponent(slug),Math.max(1,+q.value||1));
  $('#addCart2').onclick=()=>$('#addCart').click();
}

function cartLines(){return cart.map(it=>({...it,p:bySlug(it.s)})).filter(x=>x.p)}
function vCart(){
  setMeta('Keranjang | Sakkai Pro');
  const L=cartLines();const sub=L.reduce((a,x)=>a+x.p.sim*x.q,0);
  if(!L.length)return `<div class="crumb"><a href="#/">Beranda</a> / Keranjang</div><h1 class="pg-h1">Keranjang</h1><div class="empty">Keranjang masih kosong. <a href="#/semua" style="color:var(--g800);text-decoration:underline">Lihat produk</a></div>`;
  return `<div class="crumb"><a href="#/">Beranda</a> / Keranjang</div><h1 class="pg-h1">Keranjang</h1>
  <div class="co"><div>${L.map(x=>`<div class="cartrow">${imgOf(x.p)?`<img class="ci" src="${imgOf(x.p)}" alt="">`:'<img class="ci" alt="">'}<div class="inf"><a href="#/produk/${encodeURIComponent(x.p.slug)}"><b>${esc(x.p.card)}</b></a><div class="muted" style="font-size:13px">${x.p.sku} · ${fmt(x.p.sim)}</div><button class="rm" data-rm="${esc(x.s)}">Hapus</button></div><div class="qty" style="height:38px"><button data-cq="-1" data-s="${esc(x.s)}">−</button><input value="${x.q}" readonly><button data-cq="1" data-s="${esc(x.s)}">+</button></div><b class="st">${fmt(x.p.sim*x.q)}</b></div>`).join('')}</div>
  <div class="sum"><div class="l"><span>Subtotal</span><b>${fmt(sub)}</b></div><div class="l muted"><span>Ongkir</span><span>dihitung di checkout</span></div><div class="l t"><span>Total sementara</span><span>${fmt(sub)}</span></div><a class="btn pri full" style="margin-top:12px" href="#/checkout">Lanjut ke checkout</a></div></div>
  <div class="mbar"><div class="mt grow">Total sementara<b>${fmt(sub)}</b></div><a class="btn pri" href="#/checkout">Checkout</a></div>`;
}
function afterCart(){
  document.querySelectorAll('[data-rm]').forEach(b=>b.onclick=()=>{cart=cart.filter(x=>x.s!==b.dataset.rm);saveCart();route(true)});
  document.querySelectorAll('[data-cq]').forEach(b=>b.onclick=()=>{const it=cart.find(x=>x.s===b.dataset.s);if(+b.dataset.cq>0&&it.q>=Math.min(99,bySlug(it.s).stock))return toast("Batas stok tercapai");it.q=Math.max(1,it.q+(+b.dataset.cq));saveCart();route(true)});
}

let co={city:'',courier:''};
function rates(city,kg){const z=CITIES[city];if(!z)return[];return COURIERS.filter(c=>c.r[z]).map(c=>({...c,price:c.r[z]*Math.max(1,Math.ceil(Math.round(kg*1000)/1000)),eta:c.e[z]}))}
function vCheckout(){
  setMeta('Checkout | Sakkai Pro');
  const L=cartLines();if(!L.length)return vCart();
  const sub=L.reduce((a,x)=>a+x.p.sim*x.q,0);const kg=L.reduce((a,x)=>a+x.p.w*x.q,0);
  return `<div class="crumb"><a href="#/keranjang">Keranjang</a> / Checkout</div><h1 class="pg-h1">Checkout</h1>
  <div class="co"><div>
    <div class="box"><h3><span class="n">1</span>Data pembeli</h3><div class="f">
      <label>Nama lengkap<input id="nm" autocomplete="name"></label><label>No. HP / WhatsApp<input id="hp" autocomplete="tel"></label>
      <label class="w">Email untuk cek pesanan<input id="em" value="${user&&user!=='admin'?esc(user):''}"></label></div></div>
    <div class="box"><h3><span class="n">2</span>Alamat pengiriman</h3><div class="f">
      <label class="w">Alamat lengkap<textarea id="al" rows="2"></textarea></label>
      ${bite?`<label>Kota / kabupaten<input id="city" autocomplete="address-level2"></label><label>Kode pos<input id="postal" inputmode="numeric" maxlength="5" autocomplete="postal-code"></label><button type="button" class="btn out w" id="quote">Cek ongkir Biteship</button>`:`<label class="w">Kota / kabupaten tujuan<select id="city"><option value="">Pilih kota…</option>${Object.keys(CITIES).map(c=>`<option ${co.city===c?'selected':''}>${c}</option>`).join('')}</select></label>`}</div></div>
    <div class="box"><h3><span class="n">3</span>Pilih kurir</h3><div class="ship" id="ship"></div>
<p class="muted">Berat paket ${kg.toFixed(2)} kg · ${bite?'Tarif Biteship berdasarkan kode pos.':'Tarif per kg, dibulatkan ke atas.'}</p></div>
  </div>
  <div class="sum"><b>Ringkasan pesanan</b>
    <div style="margin:10px 0">${L.map(x=>`<div class="l"><span>${esc(x.p.card)} × ${x.q}</span><span>${fmt(x.p.sim*x.q)}</span></div>`).join('')}</div>
    <div class="l"><span>Subtotal</span><span>${fmt(sub)}</span></div>
    <div class="l"><span>Ongkir</span><span id="ongkir">–</span></div>
    <div class="l t"><span>Total</span><span id="total">${fmt(sub)}</span></div>
    <div id="coerr"></div>
    <button class="btn pri full" style="margin-top:12px" id="payBtn" disabled>Buat pesanan</button>
    <div class="muted" style="font-size:12px;margin-top:8px;text-align:center">${mid?'Pilih QRIS atau virtual account setelah membuat pesanan.':'Petunjuk transfer muncul setelah pesanan dibuat.'}</div>
  </div></div>
  <div class="mbar"><div class="mt grow"><span id="mlabel">Pilih kurir dulu</span><b id="mtotal">${fmt(sub)}</b></div><button class="btn pri" id="payBtn2" disabled>Buat pesanan</button></div>`;
}
function afterCheckout(){
  const L=cartLines();if(!L.length)return afterCart();
  const sub=L.reduce((a,x)=>a+x.p.sim*x.q,0);const kg=L.reduce((a,x)=>a+x.p.w*x.q,0);
  const city=$('#city'),ship=$('#ship'),pay=$('#payBtn');
  let options=[]
  const choices=()=>bite?options:rates(co.city,kg)
  const draw=()=>{
    co.city=city.value;const R=choices();
    if(bite&&!R.length){ship.textContent='Masukkan kode pos lalu cek ongkir.';co.courier=''}
    else if(!co.city){ship.innerHTML='<div class="muted" style="font-size:14px">Pilih kota tujuan dulu untuk melihat ongkir.</div>';co.courier='';}
    else if(!R.length){ship.innerHTML='<div class="err">Ongkir untuk alamat ini tidak tersedia. Periksa kembali alamat atau <a href="javascript:void 0" data-wa="ongkir" style="text-decoration:underline">hubungi admin</a>.</div>';co.courier='';}
    else{if(!R.find(r=>r.id===co.courier))co.courier=R[0].id;ship.innerHTML=R.map(r=>`<label><input type="radio" name="kurir" value="${r.id}" ${r.id===co.courier?'checked':''}><div><div class="nm">${esc(r.n)}</div><div class="eta">Estimasi ${esc(r.eta)}</div></div><span class="pr">${fmt(r.price)}</span></label>`).join('');}
    const r=R.find(r=>r.id===co.courier);
    $('#ongkir').textContent=r?fmt(r.price):'–';$('#total').textContent=fmt(sub+(r?r.price:0));pay.disabled=!r;
    $('#mtotal').textContent=fmt(sub+(r?r.price:0));$('#mlabel').textContent=r?'Total termasuk ongkir':'Pilih kurir dulu';$('#payBtn2').disabled=!r;
    ship.querySelectorAll('input').forEach(i=>i.onchange=()=>{co.courier=i.value;draw()});
  };
  if(bite){
   const postal=$('#postal'),btn=$('#quote')
   let seq=0
   city.oninput=postal.oninput=()=>{seq++;options=[];draw()}
   btn.onclick=async()=>{
    const token=++seq
    options=[];draw()
    if(!city.value.trim()){ship.textContent='Masukkan kota tujuan.';return}
    btn.disabled=true;ship.textContent='Memeriksa tarif…'
    try{
     const data=await api('rates',{items:cart,postal:postal.value})
     if(token!==seq)return
     options=data;draw()
     if(!options.length)ship.textContent='Tidak ada layanan untuk tujuan ini.'
    }catch(e){if(token===seq)ship.textContent=e.message}
    finally{btn.disabled=false}
   }
  }else city.onchange=draw
  draw()
  $('#payBtn2').onclick=()=>pay.click();
  const request=crypto.randomUUID?.()||Array.from(crypto.getRandomValues(new Uint8Array(18)),n=>n.toString(16).padStart(2,'0')).join('')
  pay.onclick=async()=>{
   const r=choices().find(x=>x.id===co.courier)
   if(!r||pay.disabled)return
   pay.disabled=true;$('#payBtn2').disabled=true
   try{
    const o=await api('checkout',{request,postal:bite?$('#postal').value:'',version:settings.version,items:cart,city:co.city,courier:r.id,total:sub+r.price,name:$('#nm').value,hp:$('#hp').value,email:$('#em').value,address:$('#al').value})
    cart=[];saveCart()
    for(const i of o.items)bySlug(i.s).stock-=i.q
    recent=o
    location.hash='#/cek-pesanan?id='+o.id
   }catch(e){$('#coerr').textContent=e.message;toast(e.message);draw()}
  }
}
let recent
function receipt(o,admin=false){
 const payment=o.status==='pending'?(o.mid?`<h3>QRIS &amp; Virtual Account</h3>${o.live?'':'<p class="notice">Mode uji Midtrans. Jangan transfer uang asli.</p>'}
 ${o.payURL?`<a class="btn pri full" target="_blank" rel="noopener" href="${esc(o.payURL)}">Bayar via Midtrans ↗</a>`:'Pembayaran belum tersedia. Coba cek status kembali.'}
 <p>Setelah membayar, cek kembali status pesanan.</p>`:o.live?`<h3>Transfer bank</h3><p class="pre">${esc(o.bank)}</p><p>Transfer tepat ${fmt(o.total)}. Cantumkan nomor pesanan pada berita transfer.</p><button class="btn wa" data-wa="${o.id}">Konfirmasi via WhatsApp</button>`:'<p class="notice">Pesanan uji. Jangan transfer uang.</p>'):''
 return `<section class="box receipt"><div class="row"><strong>${o.id}</strong><span class="pill">${labels[o.status]}</span></div>
 ${admin?`<p>${esc(o.name)} · ${esc(o.hp)} · ${esc(o.email)}<br>${esc(o.address)}, ${esc(o.city)} ${esc(o.postal||"")}</p>`:'<p>Simpan nomor pesanan dan email untuk melacak pengiriman.</p>'}
 ${o.items.map(i=>`<div class="row"><span>${esc(i.card)} × ${i.q}</span>${fmt(i.price*i.q)}</div>`).join('')}
 <div class="row"><span>${esc(o.courier)} · ${esc(o.city)} · ${esc(o.eta)}</span>${fmt(o.ship)}</div>
 <div class="row total"><b>Total</b><b>${fmt(o.total)}</b></div>
 ${o.resi?`<p>Nomor resi <strong>${esc(o.resi)}</strong></p>`:''}
 ${o.shippingStatus?`<p>Biteship · ${esc(o.shippingStatus)}</p>`:''}
 ${admin?'':payment}
 ${o.history.map(h=>`<div class="row log"><span>${labels[h.status]}</span>${date(h.time)}</div>`).join('')}</section>`
}
function vTrack(qs){
 const id=qs.get('id')||''
 return `<h1 class="pg-h1">Cek pesanan</h1><div class="co"><div id="result">${recent?.id===id?receipt(recent):''}</div><form class="box fields" id="trackF"><label>Nomor pesanan<input name="code" required value="${esc(id)}"></label><label>Email pemesanan<input name="email" type="email" required value="${esc(recent?.id===id?recent.email:user&&user!=='admin'?user:'')}"></label><button class="btn pri">Cek status</button><output></output></form></div>`
}
function afterTrack(){
 const f=$('#trackF')
 f.onsubmit=async e=>{
 e.preventDefault()
 try{recent=await api('track',{id:f.code.value,email:f.email.value});$('#result').innerHTML=receipt(recent);$('output',f).textContent='';$('#result').scrollIntoView({block:'center'})}
 catch(e){$('output',f).textContent=e.message}
 }
}
function auth(admin=false){
 return `<form class="box fields" id="auth"><h3>${admin?'Masuk sebagai admin':'Masuk atau daftar'}</h3>
 <label>${admin?'Nama pengguna':'Email'}<input name="email" autocomplete="username" required ${admin?'value="admin" readonly':'type="email"'}></label>
 <label>Kata sandi<input name="password" type="password" autocomplete="current-password" minlength="8" maxlength="128" required></label>
 <button class="btn pri" value="login">Masuk</button>${admin?'':'<button class="btn out" value="register">Buat akun baru</button>'}<output></output></form>`
}
function bindAuth(){
 const f=$('#auth')
 f.onsubmit=async e=>{e.preventDefault();try{await api(e.submitter?.value||'login',Object.fromEntries(new FormData(f)));location.reload()}catch(e){$('output',f).textContent=e.message}}
}
async function logout(){await api('logout');location.reload()}
function vAccount(){
 return `<h1 class="pg-h1">Akun saya</h1>${user?`<div class="row">${esc(user)} ${user==='admin'?'<a class="btn out" href="#/admin">Panel admin</a>':''}<button class="btn out" id="logout">Keluar</button></div><h2 class="sec">Riwayat pesanan</h2><div id="history"></div>`:auth()}`
}
async function afterAccount(){
 if(!user)return bindAuth()
 $('#logout').onclick=logout
 const el=$('#history')
 try{el.innerHTML=(await api('history')).map(o=>receipt(o)).join('')||'Belum ada pesanan dari akun ini.'}catch(e){el.textContent=e.message}
}
function vInfo(k){
 const info={kontak:['Kontak',settings.contact||'Sakkai Pro Indonesia'],garansi:['Garansi & Retur',settings.returns],pengiriman:['Info pengiriman',bite?'Cek tarif Biteship menggunakan kode pos tujuan saat checkout.':'Ongkir dihitung dari berat paket dan kota tujuan. Kota yang tersedia: '+Object.keys(CITIES).join(', ')+'.'],privasi:['Privasi','Toko menyimpan data kontak, alamat, dan riwayat belanja untuk memproses pesanan dan pengiriman. Saat layanan aktif, data yang diperlukan untuk pembayaran, pengiriman dan pemberitahuan diteruskan ke Midtrans, Biteship dan Gmail. Keranjang tersimpan di perangkat Anda. Hubungi toko untuk pertanyaan terkait data Anda.']}
 if(!Object.hasOwn(info,k))return vNotFound()
 const [title,body]=info[k]
 return `<h1 class="pg-h1">${title}</h1><div class="box"><p class="pre">${esc(body)}</p>${settings.wa?'<button class="btn wa" data-wa="">WhatsApp</button>':''}</div>`
}
function openModal(html){$('#mbox').innerHTML=html;$('#modal').classList.add('on')}
function closeModal(){$('#modal').classList.remove('on')}
$('#modal').addEventListener('click',e=>{if(e.target.id==='modal'||e.target.closest('[data-close]'))closeModal()});
function waModal(model){
  const text=model?.startsWith('SP-')?`Halo Admin Sakkai Pro, saya ingin mengonfirmasi transfer untuk pesanan ${model}.`:`Halo Admin Sakkai Pro, saya mau tanya${model&&model!=='ongkir'?` tentang ${model}`:model==='ongkir'?' soal ongkir ke alamat saya':''}: `;
  openModal(`<div class="mhead"><div><b>Chat dengan admin</b><small>WhatsApp Business resmi Sakkai Pro</small></div><button data-close aria-label="Tutup">×</button></div>
  <div class="mbody"><div class="muted" style="font-size:13px;margin-bottom:6px">Pesan yang sudah terisi otomatis:</div>
  <div style="background:#DCF8C6;border-radius:10px;padding:10px 12px;font-size:14px">${esc(text)}</div>
  <p class="muted" style="font-size:13px">Tombol ini membuka WhatsApp dengan pesan di atas, sudah berisi kode model, supaya admin langsung tahu produk yang ditanyakan.</p>

  ${settings.wa?`<a class="btn wa full" target="_blank" rel="noopener" href="https://wa.me/${settings.wa}?text=${encodeURIComponent(text)}">Buka WhatsApp</a>`:'WhatsApp belum tersedia.'}</div>`);
}
document.addEventListener('click',e=>{const w=e.target.closest('[data-wa]');if(w){e.preventDefault();waModal(w.dataset.wa||'')}});

const GUIDES={
 'filter-akuarium-60-cm':()=>{setMeta('Filter Aquarium 60 cm Pakai Apa? Cara Memilih | Sakkai Pro','Cara memilih filter untuk akuarium 60 cm: hitung volume air, pahami jenis filter gantung, internal, canister, dan sponge.');
  return `<article class="article"><div class="crumb"><a href="#/">Beranda</a> / <a href="#/kategori/filter">Filter</a> / Panduan</div>
  <h1 class="pg-h1">Filter akuarium 60 cm pakai apa?</h1>
  <div class="answer"><b>Jawaban singkat:</b> hitung dulu volume air. Akuarium 60 × 30 × 30 cm berisi sekitar <b>54 liter</b> sebelum dikurangi pasir, batu, dan dekorasi. Pilih filter yang kapasitasnya sesuai volume itu menurut spesifikasi pabrik. Untuk akuarium ukuran ini biasanya dipakai filter gantung, filter internal, atau canister kecil.</div>
  <h2>1. Hitung volume air</h2><p>Rumusnya: panjang × lebar × tinggi air (cm) ÷ 1.000 = liter. Pakai tinggi <i>air</i>, bukan tinggi kaca.</p>
  <table class="cmp"><tr><th>Ukuran akuarium</th><th>Tinggi air</th><th>Perkiraan volume</th></tr><tr><td>60 × 30 × 36 cm</td><td>30 cm</td><td>±54 liter</td></tr><tr><td>60 × 35 × 40 cm</td><td>35 cm</td><td>±73 liter</td></tr><tr><td>60 × 40 × 45 cm</td><td>40 cm</td><td>±96 liter</td></tr></table>
  <h2>2. Pilih jenis filter</h2>
  <ul><li><b>Filter gantung (hang on).</b> Dipasang di bibir kaca, praktis dan tidak makan tempat di dalam akuarium. Lihat <a href="#/produk/AA-501">AA-501</a>, <a href="#/produk/AA-502">AA-502</a>, <a href="#/produk/AA-503">AA-503</a>.</li>
  <li><b>Filter internal.</b> Diletakkan di dalam air, cocok untuk akuarium kecil sampai sedang. Lihat <a href="#/produk/FG-800L">FG-800L</a>, <a href="#/produk/ECO-1200L">ECO-1200L</a>.</li>
  <li><b>Filter canister (eksternal).</b> Ruang media lebih besar dan selang bisa disembunyikan, sering dipilih untuk aquascape. Lihat <a href="#/produk/EF-400">EF-400</a>, <a href="#/produk/EF-500">EF-500</a>.</li>
  <li><b>Sponge filter.</b> Lembut untuk burayak dan udang, butuh aerator. Lihat <a href="#/produk/AA-1330">AA-1330</a>.</li></ul>
  <h2>3. Masih ragu?</h2><p>Tanyakan ke <a href="#/" data-chat>Asisten Sakkai Pro</a>. Asisten akan menanyakan ukuran akuarium Anda dan menyarankan model yang tersedia.</p>
</article>`},
 'perbedaan-aa501-aa502-aa503':()=>{setMeta('Perbedaan Sakkai Pro AA-501, AA-502, dan AA-503 | Sakkai Pro','Perbandingan filter gantung ultra tipis Sakkai Pro AA-501, AA-502, dan AA-503: debit, daya, ukuran, dan kapasitas akuarium.');
  const ms=['AA-501','AA-502','AA-503'].map(bySlug);
  return `<article class="article" style="max-width:none"><div class="crumb"><a href="#/">Beranda</a> / <a href="#/kategori/filter">Filter</a> / Perbandingan</div>
  <h1 class="pg-h1">Perbedaan Sakkai Pro AA-501, AA-502, dan AA-503</h1>
  <p class="lead">Ketiganya filter gantung ultra tipis. Perbedaannya ada di debit air, daya, ukuran, dan kapasitas akuarium yang didukung.</p>
  <div style="overflow-x:auto"><table class="cmp"><tr><th></th>${ms.map(p=>`<th><a href="#/produk/${p.slug}">${imgOf(p)?`<img src="${imgOf(p)}" alt="${p.m}">`:''}<div style="margin-top:6px">${p.m}</div></a></th>`).join('')}</tr>
${['Detail','Harga'].map(r=>`<tr><th>${r}</th>${ms.map(p=>`<td>${r==='Harga'?fmt(p.sim):esc(p.spec||'—')}</td>`).join('')}</tr>`).join('')}</table></div></article>`},
 'pompa-aerator-atau-filter':()=>{setMeta('Butuh Pompa, Aerator, atau Filter? Bedanya Apa | Sakkai Pro','Penjelasan singkat fungsi pompa air, aerator, dan filter akuarium, serta kapan masing-masing dipakai.');
  return `<article class="article"><div class="crumb"><a href="#/">Beranda</a> / Panduan</div><h1 class="pg-h1">Butuh pompa, aerator, atau filter?</h1>
  <div class="answer"><b>Jawaban singkat:</b> <b>filter</b> membersihkan air, <b>pompa air</b> menggerakkan air (sirkulasi, air mancur, sump, kolam), dan <b>aerator</b> menambah oksigen lewat gelembung udara. Banyak akuarium memakai filter dan aerator sekaligus.</div>
  <h2>Pompa air celup &amp; power head</h2><p>Dipakai untuk mengalirkan air ke filter atas, sump, air mancur, kolam, atau hidroponik. Pilih berdasarkan debit dan tinggi angkat. <a href="#/kategori/pompa">Lihat pompa</a></p>
  <h2>Aerator</h2><p>Memompa udara lewat selang dan batu aerasi. Berguna untuk ikan yang butuh banyak oksigen, sponge filter, atau sebagai cadangan. Model AC/DC tetap bisa menyala dengan baterai saat listrik padam. <a href="#/kategori/aerator">Lihat aerator</a></p>
  <h2>Filter</h2><p>Menyaring kotoran dan menjadi rumah bakteri baik yang mengurai racun dari sisa pakan dan kotoran ikan. <a href="#/kategori/filter">Lihat filter</a> · <a href="#/panduan/filter-akuarium-60-cm">Panduan filter 60 cm</a></p>
</article>`},
};
function vNotFound(){setMeta('Halaman tidak ditemukan | Sakkai Pro');return `<div class="empty" style="margin-top:30px">Halaman tidak ditemukan. <a href="#/" style="color:var(--g800);text-decoration:underline">Kembali ke beranda</a></div>`}


/* skeleton screens: shown for 400 ms on every page change, shaped like the page that is loading */
const SKEL_MS=100;
const sk=(c='',st='')=>`<span class="sk ${c}"${st?` style="${st}"`:''}></span>`;
const skT=(w,c='')=>sk('sk-t '+c,`width:${w}%`);
const skCard=()=>`<div class="card sk-card"><div class="ph sk"></div><div class="cb">${skT(42,'sk-xs')}${skT(80)}${skT(55,'sk-sm')}</div></div>`;
const skGrid=n=>`<div class="grid">${Array.from({length:n},skCard).join('')}</div>`;
const skHead=lead=>sk('sk-crumb')+sk('sk-h1')+(lead?skT(64,'sk-lead')+skT(38,'sk-lead'):'');
const skShop=n=>`<div class="shop"><aside class="side sk-side">${sk('sk-sideh')}${[72,58,66,52,70,60].map(w=>skT(w)).join('')}</aside><div>${skGrid(n)}</div></div>`;
const skBox=(rows=2)=>`<div class="sk-box">${sk('hd')}<div class="sk-f">${Array.from({length:rows*2},()=>sk()).join('')}</div></div>`;
const skSum=()=>`<div class="sum">${skT(40)}${skT(100)}${skT(100)}${skT(70)}${sk('sk-btn')}</div>`;
const skMbar=wa=>`<div class="mbar sk-mbar">${wa?sk('','width:46px;flex:none'):`<div class="grow">${skT(55,'sk-xs')}${skT(75)}</div>`}${sk('',wa?'flex:1':'width:150px;flex:none')}</div>`;
const skArticle=()=>sk('sk-crumb')+sk('sk-h1','width:62%')+sk('sk-answer')+[96,88,92,70].map(w=>skT(w)).join('')+sk('sk-sec')+[94,86,90,60].map(w=>skT(w)).join('');
const skMissing=()=>`<div class="sk-box" style="margin-top:30px;height:64px"></div>`;
const SKEL_TALL=['','semua','kategori','cari','produk','panduan','checkout','pesanan','cek-pesanan'];
function skeletonFor(pr){
  const n=cartLines().length;
  if((pr[0]==='produk'&&!bySlug(pr[1]))||(pr[0]==='kategori'&&!CATS[pr[1]])||(pr[0]==='panduan'&&!GUIDES[pr[1]])||(pr[0]==='info'&&!INFO[pr[1]])||(pr[0]==='pesanan'&&!orders[pr[1]]))return skMissing();
  switch(pr[0]){
    case undefined:return `<div class="sk sk-hero dk">${sk('a dk2')}${sk('b dk2')}${sk('c dk2')}${sk('d dk2')}</div>${sk('sk-sec')}<div class="sk-chiprow">${Array.from({length:5},()=>sk()).join('')}</div>${sk('sk-sec')}${skShop(8)}`;
    case 'semua':case 'kategori':return skHead(true)+sk('sk-t','width:90px;margin:14px 0 16px')+skShop(8);
    case 'cari':return skHead(true)+skGrid(8);
    case 'produk':return sk('sk-crumb')+`<div class="pdp"><div><div class="gal sk"></div></div><div><div class="sk-tags">${sk()}${sk()}${sk('','width:90px')}</div>${sk('sk-pdh','width:92%')}${sk('sk-pdh','width:58%')}${sk('sk-price')}${skT(46)}<div class="sk-buy">${sk('','width:110px')}${sk('','width:190px')}${sk('','width:190px')}</div><div class="sk-box" style="padding:12px 14px">${[88,80,70].map(w=>skT(w)).join('')}</div></div></div>`+`<div class="two" style="margin-top:30px"><div>${sk('sk-sec','margin-top:0')}${[100,100,100,100,100,100].map(w=>skT(w)).join('')}</div><div>${sk('sk-sec','margin-top:0')}${[90,80,85,75].map(w=>sk('sk-t','height:40px;border-radius:10px;width:'+w+'%')).join('')}</div></div>`+skMbar(true);
    case 'keranjang':
      if(!n)return skHead()+skT(52);
      return skHead()+`<div class="co"><div>${Array.from({length:Math.min(n,4)},()=>`<div class="cartrow sk-row">${sk('ci')}<div class="inf">${skT(70)}${skT(45,'sk-sm')}</div>${sk('qty')}${sk('st')}</div>`).join('')}</div>${skSum()}</div>`+skMbar();
    case 'checkout':
      if(!n)return skHead()+skT(52);
      return skHead()+`<div class="co"><div>${skBox(2)}${skBox(2)}${skBox(1)}</div>${skSum()}</div>`+skMbar();
    case 'pesanan':return sk('sk-crumb')+sk('sk-status')+`<div class="co"><div>${skBox(2)}</div>${skSum()}</div>`;
    case 'cek-pesanan':return skHead(true)+`<div class="co"><div>${skBox(1)}${skBox(1)}</div>${skSum()}</div>`;
    case 'panduan':return `<div class="article"${pr[1]==='perbedaan-aa501-aa502-aa503'?' style="max-width:none"':''}>${skArticle()}</div>`;
    case 'info':return skHead(true)+[92,84,60].map(w=>skT(w)).join('');
    case 'akun':return skHead()+`<div class="co"><div class="sk-box">${sk('hd')}${sk('','height:40px;margin-bottom:12px')}${sk('','height:40px')}${sk('sk-btn','width:90px')}</div><div class="sk-box">${sk('hd')}${skT(60)}</div></div>`;
    default:return skMissing();
  }
}
let routeTimer=0;
/* router */
function route(instant){
  const h=location.hash.slice(1)||'/';const [path,qstr]=h.split('?');const qs=new URLSearchParams(qstr||'');const pr=path.split('/').filter(Boolean);
  const app=$('#app');let html,after;
  clearTimeout(routeTimer);
  const setRouteState=()=>{document.body.dataset.route=pr[0]||'beranda';document.body.classList.toggle('has-mbar',!!app.querySelector('.mbar'));};
  if(instant!==true){
    const tall=SKEL_TALL.includes(pr[0]||'')||(pr[0]==='keranjang'&&cartLines().length);
    app.innerHTML=`<div class="skel${tall?' tall':''}" aria-hidden="true">${skeletonFor(pr)}</div>`;app.setAttribute('aria-busy','true');
    window.scrollTo(0,0);setRouteState();
    if(['checkout','keranjang','pesanan'].includes(pr[0])&&$('#chat').classList.contains('on'))$('#chatClose').click();
    routeTimer=setTimeout(()=>route(true),SKEL_MS);return;
  }
  app.removeAttribute('aria-busy');
  switch(pr[0]){
    case undefined:html=vHome();after=afterHome;break;
    case 'semua':html=vCategory(null);after=()=>afterCategory(null);break;
    case 'kategori':html=Object.hasOwn(CATS,pr[1])?vCategory(pr[1]):vNotFound();after=()=>Object.hasOwn(CATS,pr[1])&&afterCategory(pr[1]);break;
    case 'produk':html=vProduct(pr[1]);after=()=>bySlug(pr[1])&&afterProduct(pr[1]);break;
    case 'cari':html=vSearch(qs.get('q')||'');break;
    case 'keranjang':html=vCart();after=afterCart;break;
    case 'checkout':html=vCheckout();after=afterCheckout;break;
    case 'admin':html='<div id="panel"></div>';after=()=>panel(ctx(),pr[1]);break;
    case 'cek-pesanan':html=vTrack(qs);after=afterTrack;break;
    case 'panduan':html=Object.hasOwn(GUIDES,pr[1])?GUIDES[pr[1]]():vNotFound();break;
    case 'info':html=vInfo(pr[1]);break;
    case 'akun':html=vAccount();after=afterAccount;break;
    default:html=vNotFound();
  }
  app.innerHTML=html;after&&after();
  setRouteState();
}
window.addEventListener('hashchange',()=>route());

/* Rule-based shopping assistant */
const cbody=$('#cbody');let cst={};
function cmsg(html,who='bot'){const d=document.createElement('div');d.className='msg '+who;d.innerHTML=html;cbody.appendChild(d);cbody.scrollTop=cbody.scrollHeight;return d}
function chips(list){const d=document.createElement('div');d.className='qchips';d.innerHTML=list.map(t=>`<button>${esc(t)}</button>`).join('');d.querySelectorAll('button').forEach(b=>b.onclick=()=>{d.remove();ask(b.textContent)});cbody.appendChild(d);cbody.scrollTop=cbody.scrollHeight}
function mini(p,why){return `<a class="mini" href="#/produk/${encodeURIComponent(p.slug)}">${imgOf(p)?`<img src="${imgOf(p)}" alt="">`:''}<span><b>${esc(p.card)}</b><br><span style="font-weight:400;color:#62656A;font-size:12px">${why||fmt(p.sim)}</span></span></a>`}
function openChat(prefill){$('#chat').classList.add('on');$('#chatBtn').style.display='none';if(window.innerWidth<=720)document.body.classList.add('chat-open');if(prefill)ask(prefill)}
window.openChat=openChat;
$('#chatBtn').onclick=()=>openChat();$('#cback').onclick=()=>$('#chatClose').click();$('#chatClose').onclick=()=>{$('#chat').classList.remove('on');$('#chatBtn').style.display='';document.body.classList.remove('chat-open')};
$('#cform').onsubmit=e=>{e.preventDefault();const v=$('#cin').value.trim();if(!v)return;$('#cin').value='';ask(v)};
function findModel(s){const n=norm(s);let best=null;P.forEach(p=>{const mn=norm(p.m);if(mn.length>=4&&n.includes(mn)&&(!best||mn.length>norm(best.m).length))best=p});return best}
function ask(t){cmsg(esc(t),'me');setTimeout(()=>reply(t),350)}
function reply(t){
  const s=t.toLowerCase();const nums=(s.match(/\d+(?:[.,]\d+)?/g)||[]).map(x=>parseFloat(x.replace(',','.')));
  const model=findModel(s);
  if(/pesanan|resi|lacak|status|kiriman|paket saya/.test(s)){cst={};cmsg(`Status pesanan bisa dicek di halaman <a href="#/cek-pesanan">Cek Pesanan</a> dengan nomor pesanan dan email.`);return}
  if(model&&!/akuarium|aquarium|tank/.test(s)){cst={};cmsg(`Ini ${esc(model.title)}.`+mini(model,fmt(model.sim)+' · Stok '+model.stock));chips(['Bandingkan dengan model lain','Hubungi admin']);return}
  if(/bandingkan/.test(s)){cmsg(`Untuk filter gantung, lihat <a href="#/panduan/perbedaan-aa501-aa502-aa503">perbandingan AA-501, AA-502, dan AA-503</a>.`);return}
  if(/admin|manusia|cs\b|whatsapp|wa\b/.test(s)){waModal(cst.model||'');cmsg('Saya buka chat WhatsApp admin dengan pesan yang sudah terisi.');return}
  if(/lampu|led|light/.test(s)||cst.kind==='lampu'){
    cst.kind='lampu';const L=nums.find(n=>n>=10&&n<=200);
    if(!L){cmsg('Panjang akuariumnya berapa cm?');return}
    cst={};const lamps=P.filter(p=>p.len);const exact=lamps.find(p=>Math.abs(p.len-L)<=2);
    if(exact){cmsg(`Untuk akuarium ${L} cm, seri lampu yang panjangnya sesuai adalah:`+mini(exact,`Panjang ${exact.len} cm sesuai kode model`)+`<div style="margin-top:6px;font-size:12.5px">Periksa daya dan jenis dudukan di halaman produk.</div>`);}
    else if(L>60){cmsg(`Lampu seri H di katalog ini sampai 60 cm. Untuk akuarium ${L} cm, saya sambungkan ke admin supaya dicek model lain yang cocok.`);chips(['Hubungi admin'])}
    else{const near=lamps.filter(p=>p.len<=L).pop()||lamps[0];cmsg(`Belum ada lampu yang panjangnya persis ${L} cm. Yang paling mendekati tanpa melebihi kaca:`+mini(near,`Panjang ${near.len} cm`))}
    return}
  if(/aerator|oksigen|gelembung|pompa udara/.test(s)){cst={};cmsg('Pilihan aerator di katalog:'+mini(bySlug('AA-2800'),'1 lubang')+mini(bySlug('AA-410'),'2 lubang')+mini(bySlug('AA-660'),'AC/DC, tetap menyala saat listrik padam')+'<div style="margin-top:6px;font-size:12.5px">Periksa spesifikasi di halaman produk.</div>');return}
  if(/filter|pompa|power ?head|mesin/.test(s)||cst.need){
    if(/filter/.test(s))cst.kind='filter';else if(/pompa|power ?head|mesin/.test(s))cst.kind=cst.kind||'pompa';
    let liters=null,dims=null;
    const lm=s.match(/(\d+(?:[.,]\d+)?)\s*(l\b|liter|ltr)/);
    if(lm)liters=parseFloat(lm[1].replace(',','.'));
    else if(nums.length>=3)dims=nums.slice(0,3);
    else if(nums.length===2&&cst.len)dims=[cst.len,...nums];
    else if(nums.length===1){cst.len=nums[0];cst.need=1;cmsg(`Akuarium ${nums[0]} cm, ya. Boleh tahu <b>lebar</b> dan <b>tinggi air</b>-nya (cm)? Atau langsung volume airnya dalam liter. Saya bantu pilih ${cst.kind==='pompa'?'pompa':'filter'} yang sesuai.`);return}
    else{cst.need=1;cmsg(`Boleh tahu ukuran akuariumnya (panjang × lebar × tinggi air, cm) atau volume airnya dalam liter? Saya bantu pilih ${cst.kind==='pompa'?'pompa':'filter'} yang sesuai.`);return}
    if(dims)liters=Math.round(dims[0]*dims[1]*dims[2]/1000);
    const kind=cst.kind||'filter';cst={};
    let out=dims?`Akuarium ${dims.join(' × ')} cm berisi sekitar <b>${liters} liter</b> air (sebelum dikurangi pasir, batu, dan dekorasi).`:`Volume air sekitar <b>${liters} liter</b>.`;
    out+=`<div style="margin-top:6px">Periksa spesifikasi dan konfirmasikan kapasitas dengan admin sebelum membeli.</div>`;
    if(kind==='pompa'){out+='<div style="margin-top:6px">Untuk pompa, saya juga perlu tahu <b>tinggi angkat</b>, yaitu jarak dari pompa ke ujung keluaran air. Kandidat untuk dibandingkan:</div>'+['AA-103','AA-104','AA-1600'].map(m=>mini(bySlug(m),'Pompa celup')).join('')}
    else{const set=liters>150?['EF-400','EF-500']:['AA-501','AA-502','AA-503'];out+=`<div style="margin-top:6px">Kandidat dari kategori ${liters>150?'filter canister':'filter gantung'} untuk dibandingkan:</div>`+set.map(m=>mini(bySlug(m),'Filter akuarium')).join('')}
    cmsg(out);chips(kind==='pompa'?['Hubungi admin']:['Hubungi admin','Bandingkan AA-501, AA-502, AA-503']);return}
  if(/bayar|pembayaran|kartu|qris|transfer|virtual account|\bva\b|cod/.test(s)){cmsg(mid?'Pilih QRIS atau virtual account di halaman Midtrans.':'Pembayaran melalui transfer bank. Simpan nomor pesanan untuk cek status.');return}
  if(/ongkir|kurir|kirim|pengiriman|jne|tiki|j&t|jnt/.test(s)){cmsg('Pengiriman memakai JNE, TIKI, dan J&amp;T Express. Ongkir dan estimasi tiba dihitung otomatis di halaman checkout setelah Anda mengisi alamat.');return}
  if(/harga|stok|ready|berapa/.test(s)){cmsg('Sebutkan kode modelnya, misalnya AA-501.');return}
  cmsg('Maaf, saya belum yakin bisa menjawab itu dengan tepat. Mau saya sambungkan ke admin lewat WhatsApp?');chips(['Hubungi admin','Filter untuk akuarium 60 cm','Lampu untuk akuarium 60 cm']);
}
cbody.addEventListener('click',e=>{if(e.target.closest('a[href^="#/"]')&&window.innerWidth<720)$('#chatClose').click()});
function chatInit(){cmsg('Halo! Saya Asisten Sakkai Pro. Saya bisa bantu pilih pompa, filter, lampu, atau aerator sesuai ukuran akuarium Anda.');chips(['Filter untuk akuarium 60 cm','Lampu untuk akuarium 60 cm','Aerator yang cocok','Cek status pesanan'])}

saveCart();chatInit();route(true)
