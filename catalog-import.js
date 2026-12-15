// Turns rows from a product sheet into product changes, for Admin → Produk → Impor data.
// Rows arrive as objects keyed by column name without case, spaces or punctuation
// ("HARGA JUAL (Rp)" is "hargajualrp"), as public/sheet.js reads them.
//
// mode 'owner': the owner's sheet, official data. A row that gives price, stock and package weight
//   marks the product as checked by the owner (verified).
// mode 'riset': public research such as the Deep Research tables. Only specifications, box contents,
//   package size and warranty are taken, never price or stock, and never over a product the owner has
//   already checked. Market prices are shown for reference only.

const EMPTY=/^(-+|—|\?|n\/?a|tidak ditemukan|tidak ada|belum ada|kosong)$/i
const val=(r,k)=>{const v=String(r[k]??'').trim();return EMPTY.test(v)?'':v}
export const code=s=>String(s??'').toLowerCase().replace(/[^a-z0-9]/g,'')
const number=new Intl.NumberFormat('id-ID',{maximumFractionDigits:2})
const rupiah=n=>'Rp'+number.format(n)

// "1,3" and "1.3" are both 1.3; "1.250,5" is 1250.5.
function decimal(v){
 v=v.replace(/\s/g,'').replace(/(kg|cm|m|w)$/i,'')
 if(v.includes('.')&&v.includes(','))v=v.replace(/\./g,'').replace(',','.')
 else v=v.replace(',','.')
 return /^\d+(\.\d+)?$/.test(v)?Number(v):NaN
}
// "Rp120.000", "120000" and "120.000,00" are all 120000.
function whole(v){
 v=v.replace(/^rp\.?/i,'').replace(/\s/g,'').replace(/[.,]\d{1,2}$/,'').replace(/[.,]/g,'')
 return /^\d+$/.test(v)?Number(v):NaN
}
const SPECS=[['dayaw','Daya','W'],['debitljam','Debit','L/jam'],['tinggiangkatheadm','Tinggi angkat','m'],['outputudaralmenit','Output udara','L/menit'],['kapasitasakuariumlitercm','Kapasitas akuarium',''],['ukuranproduk','Ukuran produk','']]
const specText=(v,unit)=>(/^[\d.,]+$/.test(v)&&!Number.isNaN(decimal(v))?(number.format(decimal(v))+' '+unit).trim():v).slice(0,120)
const show=v=>v==null||v===''||(Array.isArray(v)&&!v.length)?'kosong':Array.isArray(v)?v.map(x=>typeof x==='object'?x.k+': '+x.v:x).join('; '):typeof v==='object'?v.l+' × '+v.w+' × '+v.h+' cm':String(v)

export function plan(mode,rows,products,today){
 const index=new Map()
 for(const p of products)for(const k of [p.sku,p.m,p.slug].map(code))if(k&&!index.has(k))index.set(k,p)
 const seen=new Set()
 return rows.map((r,n)=>{
  const ref=val(r,'sku')||val(r,'kodemodel')
  const p=index.get(code(val(r,'sku')))||index.get(code(val(r,'kodemodel')))
  const out={n,ref,slug:p?.slug||'',title:p?.card||'',set:{},changes:[],notes:[],error:'',pick:false}
  if(!p){out.error='Tidak ada produk dengan SKU atau kode model ini. Tambahkan produknya dulu.';return out}
  if(seen.has(p.slug)){out.error='Produk ini sudah ada di baris sebelumnya.';return out}
  seen.add(p.slug)
  if(mode==='riset'&&p.verified){out.error='Data produk ini sudah dicek owner, jadi data riset tidak dipakai.';return out}
  const errors=[],set=out.set
  const change=(field,label,to,from=p[field],format=show)=>{
   if(JSON.stringify(to)===JSON.stringify(from??(Array.isArray(to)?[]:null)))return
   set[field]=to;out.changes.push([label,from==null?'kosong':format(from),format(to)])
  }
  const kg=n=>number.format(n)+' kg'
  let price,stock,weight
  if(mode==='owner'){
   const name=val(r,'namaprodukdiwebsite')
   if(name)name.length<=150?change('title','Nama di website',name):errors.push('Nama produk lebih dari 150 huruf.')
   if(val(r,'hargajualrp')){price=whole(val(r,'hargajualrp'));price>=1&&price<=1e9?change('sim','Harga',price,p.sim,rupiah):errors.push('Harga jual tidak terbaca.')}
   if(val(r,'stok')){stock=whole(val(r,'stok'));stock>=0&&stock<=1e6?change('stock','Stok',stock):errors.push('Stok tidak terbaca.')}
   const source=val(r,'sumberverifikasispek')
   if(source)change('source','Sumber data',source.slice(0,300))
  }
  if(val(r,'beratpaketkg')){
   weight=decimal(val(r,'beratpaketkg'))
   weight>0&&weight<=100?change('w','Berat paket',Math.round(weight*1000)/1000,p.w,kg):errors.push('Berat paket (kg) tidak terbaca.')
  }
  const dims=['panjangpaketcm','lebarpaketcm','tinggipaketcm'].map(k=>val(r,k))
  if(dims.every(Boolean)){
   const [l,w,h]=dims.map(v=>Math.ceil(decimal(v)))
   ;[l,w,h].every(x=>x>=1&&x<=500)?change('dims','Ukuran paket',{l,w,h},p.dims):errors.push('Ukuran paket tidak terbaca.')
  }else if(dims.some(Boolean))out.notes.push('Ukuran paket tidak lengkap, dilewati.')
  const warranty=val(r,'garansi')
  if(warranty)warranty.length<=300?change('warranty','Garansi',warranty):errors.push('Garansi lebih dari 300 huruf.')
  const specs=[...(p.specs||[])]
  for(const [k,label,unit] of SPECS){
   const v=val(r,k)
   if(!v)continue
   const i=specs.findIndex(s=>s.k.toLowerCase()===label.toLowerCase()),item={k:label,v:specText(v,unit)}
   i<0?specs.push(item):specs[i]=item
  }
  if(specs.length>30)errors.push('Spesifikasi lebih dari 30 baris.')
  else change('specs','Spesifikasi',specs,p.specs||[])
  const box=val(r,'isikemasan')
  if(box){
   const items=box.split(/\n|;|,(?![^(]*\))/).map(s=>s.trim()).filter(Boolean)
   items.length<=20&&items.every(s=>s.length<=80)?change('box','Isi kemasan',items,p.box||[]):errors.push('Isi kemasan: maksimal 20 barang, masing-masing 80 huruf.')
  }
  if(mode==='owner'){
   if(price>=1&&stock>=0&&weight>0){
    if(!p.verified){set.verified=true;set.verifiedAt=today;out.changes.push(['Status data','contoh','dicek owner'])}
   }else if(!p.verified)out.notes.push('Belum ditandai dicek owner: perlu '+[!(price>=1)&&'harga',!(stock>=0)&&'stok',!(weight>0)&&'berat paket'].filter(Boolean).join(', ')+'.')
  }else{
   const low=val(r,'hargapasarminrp'),mid=val(r,'hargapasarmedianrp'),high=val(r,'hargapasarmaksrp')
   const range=[low,high].map(whole).filter(x=>x>0)
   if(range.length)out.notes.push('Harga pasar '+range.map(rupiah).join(' sampai ')+(whole(mid)>0?', median '+rupiah(whole(mid)):'')+' (referensi, bukan harga jual).')
   for(const [k,label] of [['ketersediaan','Ketersediaan'],['konflikdata','Konflik data'],['fiturlain','Fitur lain'],['tingkatkeyakinan','Keyakinan']])if(val(r,k))out.notes.push(label+': '+val(r,k).slice(0,300))
  }
  if(errors.length){out.error=errors.join(' ');out.set={};out.changes=[];return out}
  const confidence=val(r,'tingkatkeyakinan')
  const doubtful=mode==='riset'&&/rendah/i.test(confidence)&&!/tinggi|sedang/i.test(confidence)
  out.pick=out.changes.length>0&&!doubtful
  if(!out.changes.length)out.notes.unshift('Tidak ada perubahan.')
  else if(doubtful)out.notes.unshift('Keyakinan RENDAH: tidak dicentang. Centang hanya kalau sudah dicek.')
  return out
 })
}
