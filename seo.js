// Search engine support: every page gets its own address, title, description,
// canonical link, social preview tags and, for products, Google product data (JSON-LD).
// The page also carries readable content before store.js runs, for crawlers that do not run scripts.
import {ALL,HOME,INFO_TITLES,productDesc} from './public/catalog.js'
import {article,staticPage,guideList,storeLinks} from './public/markup.js'

const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const fmt=n=>'Rp'+Math.round(n).toLocaleString('id-ID')
const json=o=>JSON.stringify(o).replace(/</g,'\\u003c')
const link=p=>'/produk/'+encodeURIComponent(p.slug)
const PRIVATE=['keranjang','checkout','akun','cek-pesanan','pesanan','admin','cari']

// The site's public address, used in canonical links and the sitemap. Set STORE_URL in production (.env).
export function siteUrl(req){
 const env=(process.env.STORE_URL||'').replace(/\/+$/,'')
 if(/^https?:\/\/[\w.-]+(:\d+)?$/.test(env))return env
 const host=String(req.headers.host||'')
 return 'http://'+(/^[\w.-]+(:\d+)?$/.test(host)?host:'localhost')
}
// Pages are hidden from search engines until INDEXING=1, so a test server never shows up in Google.
export const indexing=()=>process.env.INDEXING==='1'

function card(p){
 return `<a class="card" href="${link(p)}"><div class="ph">${p.photo?`<img src="${esc(p.photo)}" alt="${esc(p.title)}">`:''}</div><div class="cb"><div class="cat">${esc(p.sub)}</div><div class="cn">${esc(p.card)}</div><div class="cp">${fmt(p.sim)}</div></div></a>`
}
const grid=list=>`<div class="grid">${list.map(card).join('')}</div>`
const crumb=(...parts)=>`<div class="crumb"><a href="/">Beranda</a> / ${parts.join(' / ')}</div>`

function breadcrumbLd(base,items){
 return {'@context':'https://schema.org','@type':'BreadcrumbList',itemListElement:items.map(([name,path],i)=>({'@type':'ListItem',position:i+1,name,item:base+path}))}
}
const abs=(base,u)=>u.startsWith('/')?base+u:u
function productLd(base,p){
 const images=[p.photo,...(p.gallery||[])].filter(Boolean).map(u=>abs(base,u))
 return {'@context':'https://schema.org','@type':'Product',name:p.title,sku:p.sku,mpn:p.m,
  brand:{'@type':'Brand',name:'Sakkai Pro'},category:p.sub,description:p.desc||productDesc(p),
  ...(images.length?{image:images}:{}),...(p.gtin?{gtin:p.gtin}:{}),
  ...(p.specs?.length?{additionalProperty:p.specs.map(x=>({'@type':'PropertyValue',name:x.k,value:x.v}))}:{}),
  offers:{'@type':'Offer',url:base+link(p),priceCurrency:'IDR',price:String(Math.round(p.sim)),
   availability:'https://schema.org/'+(p.stock>0?'InStock':'OutOfStock'),itemCondition:'https://schema.org/NewCondition',
   seller:{'@type':'Organization',name:'Sakkai Pro'}}}
}

// Works out the page for a path: status, title, description, structured data and visible content.
export function page(path,{products,cats,articles,pages=[],stores={}}){
 const CATS=cats, guide=k=>articles.find(a=>a.slug===k)
 const fixed=pages.find(x=>x.path===path.replace(/(.)\/$/,'$1'))
 if(fixed)return {status:200,title:fixed.title+' | Sakkai Pro',desc:fixed.desc,ld:[],index:true,image:null,body:staticPage(fixed,stores),crumbs:[['Beranda','/'],[fixed.title,fixed.path]]}
 const pr=path.split('/').filter(Boolean).map(x=>{try{return decodeURIComponent(x)}catch{return x}})
 const out={status:200,title:HOME.title,desc:HOME.desc,ld:[],body:'',index:!PRIVATE.includes(pr[0]),image:null}
 const notFound=()=>Object.assign(out,{status:404,title:'Halaman tidak ditemukan | Sakkai Pro',desc:'',index:false,ld:[],body:'<div class="empty" style="margin-top:30px">Halaman tidak ditemukan. <a href="/">Kembali ke beranda</a></div>'})
 switch(pr[0]){
  case undefined:
   out.body=`<h1 class="pg-h1">${esc(HOME.title)}</h1><p class="lead">${esc(HOME.desc)}</p><div class="catchips">${Object.entries(CATS).map(([k,c])=>`<a class="chip" href="/kategori/${k}">${esc(c.name)}</a>`).join('')}</div>${grid(products)}`
   out.ld.push({'@context':'https://schema.org','@type':'Organization',name:'Sakkai Pro',url:'/'})
   break
  case 'semua': case 'kategori': {
   if(pr[0]==='kategori'&&!Object.hasOwn(CATS,pr[1]??''))return notFound()
   if(pr.length>(pr[0]==='semua'?1:2))return notFound()
   const C=pr[1]?CATS[pr[1]]:ALL, list=pr[1]?products.filter(p=>p.c===pr[1]):products
   Object.assign(out,{title:C.title+' | Sakkai Pro',desc:C.desc,crumbs:[['Beranda','/'],[C.name,path]]})
   out.body=`${crumb(esc(C.name))}<h1 class="pg-h1">${esc(C.title)}</h1><p class="lead">${esc(C.desc)}</p>${grid(list)}`
   break
  }
  case 'produk': {
   const p=pr.length===2&&products.find(x=>x.slug===pr[1])
   if(!p)return notFound()
   const C=CATS[p.c]||{name:p.sub}
   Object.assign(out,{title:p.title+' | Sakkai Pro Official',desc:productDesc(p),image:p.photo,crumbs:[['Beranda','/'],[C.name,'/kategori/'+p.c],[p.m,link(p)]]})
   out.ld.push(p)
   out.body=`${crumb(`<a href="/kategori/${p.c}">${esc(C.name)}</a>`,esc(p.m))}<div class="pdp"><div><div class="gal">${p.photo?`<img src="${esc(p.photo)}" alt="${esc(p.title)}">`:''}</div></div><div><h1>${esc(p.title)}</h1><div class="price">${fmt(p.sim)}</div><div class="stock">${p.stock>0?'Stok: '+p.stock:'Stok habis'}</div><p>Kode model ${esc(p.m)} · SKU ${esc(p.sku)}</p>${p.short?`<p>${esc(p.short)}</p>`:''}${storeLinks(p.market,'Juga di toko resmi')}</div></div>${p.desc?`<h2 class="sec">Deskripsi</h2><p class="pre">${esc(p.desc)}</p>`:''}${p.specs?.length?`<h2 class="sec">Spesifikasi</h2><table class="spec">${p.specs.map(x=>`<tr><th>${esc(x.k)}</th><td>${esc(x.v)}</td></tr>`).join('')}</table>`:p.spec?`<p class="pre">${esc(p.spec)}</p>`:''}${p.faq?.length?`<h2 class="sec">Pertanyaan umum</h2>${p.faq.map(x=>`<h3>${esc(x.q)}</h3><p>${esc(x.a)}</p>`).join('')}`:''}${grid(products.filter(x=>x.c===p.c&&x!==p).slice(0,4))}`
   break
  }
  case 'panduan': {
   if(pr.length===1){Object.assign(out,{title:'Panduan memilih | Sakkai Pro',desc:'Panduan dan perbandingan untuk memilih pompa, filter, lampu, dan aerator Sakkai Pro.',body:guideList(articles)});break}
   const g=pr.length===2&&guide(pr[1])
   if(!g)return notFound()
   Object.assign(out,{title:g.metaTitle+' | Sakkai Pro',desc:g.desc,crumbs:[['Beranda','/'],...(g.cat&&CATS[g.cat]?[[CATS[g.cat].name,'/kategori/'+g.cat]]:[]),[g.crumb||'Panduan',path]]})
   out.body=article(g,CATS,products)
   out.ld.push({'@context':'https://schema.org','@type':'Article',headline:g.title,description:g.desc,author:{'@type':'Organization',name:'Sakkai Pro'}})
   break
  }
  case 'info': {
   const t=pr.length===2&&Object.hasOwn(INFO_TITLES,pr[1])&&INFO_TITLES[pr[1]]
   if(!t)return notFound()
   Object.assign(out,{title:t+' | Sakkai Pro',desc:t+' Sakkai Pro.'})
   out.body=`<h1 class="pg-h1">${esc(t)}</h1>`
   break
  }
  case 'keranjang': case 'checkout': case 'akun': case 'cek-pesanan': case 'pesanan': case 'admin': case 'cari':
   out.title={keranjang:'Keranjang',checkout:'Checkout',akun:'Akun saya','cek-pesanan':'Cek pesanan',pesanan:'Pesanan',admin:'Panel admin',cari:'Pencarian'}[pr[0]]+' | Sakkai Pro'
   break
  default: return notFound()
 }
 return out
}

// Puts the page's head tags and content into index.html.
export function render(template,info,base,path){
 const index=info.index&&indexing()
 const url=base+(path==='/'?'/':path)
 const ld=info.ld.map(x=>x.slug?productLd(base,x):x.url==='/'?{...x,url:base+'/',logo:base+'/images/hero-1.webp'}:x)
 if(info.crumbs)ld.push(breadcrumbLd(base,info.crumbs))
 const head=[
  `<link rel="canonical" href="${esc(url)}">`,
  `<meta name="robots" content="${index?'index, follow':'noindex, nofollow'}">`,
  `<meta property="og:type" content="${info.ld.some(x=>x.slug)?'product':'website'}">`,
  `<meta property="og:site_name" content="Sakkai Pro">`,
  `<meta property="og:locale" content="id_ID">`,
  `<meta property="og:title" content="${esc(info.title)}">`,
  info.desc?`<meta property="og:description" content="${esc(info.desc)}">`:'',
  `<meta property="og:url" content="${esc(url)}">`,
  info.image?`<meta property="og:image" content="${esc(base+info.image)}">`:'',
  `<meta name="twitter:card" content="${info.image?'summary_large_image':'summary'}">`,
  ...ld.map(x=>`<script type="application/ld+json">${json(x)}</script>`)
 ].filter(Boolean).join('\n')
 return template
  .replace(/<title>[^<]*<\/title>/,()=>`<title>${esc(info.title)}</title>`)
  .replace(/<meta name="description" content="[^"]*">/,()=>info.desc?`<meta name="description" content="${esc(info.desc)}">`:'')
  .replace('</head>',()=>head+'\n</head>')
  .replace('<main id="app" class="wrap"></main>',()=>`<main id="app" class="wrap">${info.body}</main>`)
}

export function sitemap(base,{products,cats,articles,pages=[]}){
 const paths=['/','/semua','/panduan',...pages.map(p=>p.path),...Object.keys(cats).map(k=>'/kategori/'+k),...products.map(link),...articles.map(a=>'/panduan/'+a.slug),...Object.keys(INFO_TITLES).map(k=>'/info/'+k)]
 return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${paths.map(p=>`<url><loc>${esc(base+p)}</loc></url>`).join('\n')}\n</urlset>\n`
}

export function robots(base){
 if(!indexing())return 'User-agent: *\nDisallow: /\n'
 return `User-agent: *\nDisallow: /api/\n${PRIVATE.map(p=>'Disallow: /'+p+'\n').join('')}Allow: /\n\nSitemap: ${base}/sitemap.xml\n`
}
