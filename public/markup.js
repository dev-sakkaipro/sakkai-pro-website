/* Article text format, shared by the browser and the server. Plain text in, safe HTML out.
   ## Judul bagian          → subheading
   :: Teks pembuka          → lead paragraph
   > Jawaban singkat        → highlighted answer box
   - butir                  → bullet list
   | a | b |                → table (first row = header)
   [[bandingkan:AA-501,AA-502]] → comparison table of those products
   **tebal**  *miring*  [teks](/produk/AA-501)  [teks](chat) → opens the shop assistant
   Everything is escaped first, so no HTML typed into an article ever reaches the page. */
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const fmt=n=>'Rp'+Math.round(n).toLocaleString('id-ID')

function inline(text){
 return esc(text)
  .replace(/\*\*(.+?)\*\*/g,'<b>$1</b>')
  .replace(/\*(.+?)\*/g,'<i>$1</i>')
  .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g,(all,label,href)=>{
   if(href==='chat')return `<a href="/" data-chat>${label}</a>`
   if(/^\/[\w\-/.?=&;%#]*$/.test(href)&&!href.startsWith('//'))return `<a href="${href}">${label}</a>`
   if(/^https:\/\/[\w.-]+(\/[\w\-/.?=&;%#]*)?$/.test(href))return `<a href="${href}" target="_blank" rel="noopener">${label}</a>`
   return label
  })
}

function compare(slugs,products){
 const ms=slugs.map(s=>products.find(p=>p.slug===s)).filter(Boolean)
 if(!ms.length)return ''
 const head=ms.map(p=>`<th><a href="/produk/${encodeURIComponent(p.slug)}">${p.photo?`<img src="${esc(p.photo)}" alt="${esc(p.m)}">`:''}<div style="margin-top:6px">${esc(p.m)}</div></a></th>`).join('')
 const rows=[['Detail',p=>esc(p.spec||'—')],['Harga',p=>fmt(p.sim)]].map(([name,cell])=>`<tr><th>${name}</th>${ms.map(p=>`<td>${cell(p)}</td>`).join('')}</tr>`).join('')
 return `<div style="overflow-x:auto"><table class="cmp"><tr><th></th>${head}</tr>${rows}</table></div>`
}

export function render(text,products=[]){
 const out=[],lines=String(text??'').replace(/\r/g,'').split('\n')
 let i=0
 while(i<lines.length){
  const line=lines[i].trim()
  if(!line){i++;continue}
  let m
  if((m=line.match(/^\[\[bandingkan:([\w,-]+)\]\]$/))){out.push(compare(m[1].split(','),products));i++;continue}
  if(line.startsWith('## ')){out.push(`<h2>${inline(line.slice(3))}</h2>`);i++;continue}
  if(line.startsWith(':: ')){out.push(`<p class="lead">${inline(line.slice(3))}</p>`);i++;continue}
  if(line.startsWith('> ')){out.push(`<div class="answer">${inline(line.slice(2))}</div>`);i++;continue}
  if(line.startsWith('- ')){
   const items=[]
   while(i<lines.length&&lines[i].trim().startsWith('- '))items.push(`<li>${inline(lines[i++].trim().slice(2))}</li>`)
   out.push(`<ul>${items.join('')}</ul>`);continue
  }
  if(line.startsWith('|')){
   const rows=[]
   while(i<lines.length&&lines[i].trim().startsWith('|'))rows.push(lines[i++].trim().replace(/^\||\|$/g,'').split('|').map(c=>c.trim()))
   out.push(`<table class="cmp">${rows.map((r,n)=>`<tr>${r.map(c=>n?`<td>${inline(c)}</td>`:`<th>${inline(c)}</th>`).join('')}</tr>`).join('')}</table>`);continue
  }
  const para=[line];i++
  while(i<lines.length&&lines[i].trim()&&!/^(## |:: |> |- |\||\[\[)/.test(lines[i].trim()))para.push(lines[i++].trim())
  out.push(`<p>${inline(para.join(' '))}</p>`)
 }
 return out.join('\n')
}

// The whole article page: breadcrumb, title and body, the same markup the shop always used.
export function article(a,cats,products=[]){
 const cat=a.cat&&cats[a.cat]?`<a href="/kategori/${esc(a.cat)}">${esc(cats[a.cat].name)}</a> / `:''
 return `<article class="article"${a.wide?' style="max-width:none"':''}><div class="crumb"><a href="/">Beranda</a> / ${cat}${esc(a.crumb||'Panduan')}</div>
<h1 class="pg-h1">${esc(a.title)}</h1>
${render(a.body,products)}
</article>`
}

// Official marketplace stores, as set in admin Pengaturan.
export const STORE_NAMES={tokopedia:'Tokopedia',shopee:'Shopee',tiktok:'TikTok Shop'}
export function storeLinks(stores={},label='Toko resmi kami'){
 const links=Object.entries(STORE_NAMES).filter(([k])=>stores[k]).map(([k,n])=>`<a class="btn out" href="${esc(stores[k])}" target="_blank" rel="noopener">${n}</a>`)
 return links.length?`<div class="stores"><b>${esc(label)}</b><div>${links.join('')}</div></div>`:''
}

// Fixed pages (Tentang Kami, FAQ, Toko resmi, Syarat, Privasi).
export function staticPage(pg,stores={}){
 const extra=pg.key==='toko-resmi'?(storeLinks(stores,'Daftar toko resmi')||'<p class="notice">Daftar toko marketplace resmi segera diumumkan.</p>'):''
 return `<article class="article"><div class="crumb"><a href="/">Beranda</a> / ${esc(pg.title)}</div>
<h1 class="pg-h1">${esc(pg.title)}</h1>
${render(pg.body)}
${extra}
</article>`
}

// The list at /panduan.
export function guideList(articles){
 return `<div class="crumb"><a href="/">Beranda</a> / Panduan</div><h1 class="pg-h1">Panduan memilih</h1>
<p class="lead">Panduan dan perbandingan untuk memilih pompa, filter, lampu, dan aerator yang pas.</p>
<div class="guides">${articles.map(a=>`<a class="gcard" href="/panduan/${encodeURIComponent(a.slug)}"><span class="k">${esc(a.kicker)}</span><b>${esc(a.cardTitle)}</b><span>${esc(a.teaser)}</span></a>`).join('')}</div>`
}
