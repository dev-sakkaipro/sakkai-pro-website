/* Admin dashboard building blocks shared by admin.js and admin-catalog.js:
   line icons, the white logo for the dark sidebar, status labels and the top bar. */

const PATHS={
 home:'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
 orders:'M5 8h14l-1 12H6zM9 8V6.5a3 3 0 0 1 6 0V8',
 products:'M12 3l8.5 4.5v9L12 21l-8.5-4.5v-9zM3.5 7.5L12 12l8.5-4.5M12 12v9',
 categories:'M3.5 12.5V4.5a1 1 0 0 1 1-1h8l8 8-9 9zM8 8h.01',
 pages:'M14 3H6.5a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h11a1 1 0 0 0 1-1V7.5zM14 3v4.5h4.5M9 13h6M9 17h4',
 guides:'M3 5.5h6a3 3 0 0 1 3 3V20a2.5 2.5 0 0 0-2.5-2.5H3zM21 5.5h-6a3 3 0 0 0-3 3V20a2.5 2.5 0 0 1 2.5-2.5H21z',
 readiness:'M10 6.5h10M10 12h10M10 17.5h10M3.5 6.5l1.5 1.5 2.5-2.5M3.5 12l1.5 1.5 2.5-2.5M3.5 17.5l1.5 1.5 2.5-2.5',
 settings:'M4 6.5h9M17 6.5h3M4 12h3M11 12h9M4 17.5h11M19 17.5h1M15 4.5v4M9 10v4M17 15.5v4',
 integrations:'M9 3v5M15 3v5M6.5 8h11v3.5a5.5 5.5 0 0 1-11 0zM12 17v4',
 shop:'M4 9.5L5.5 4h13L20 9.5M4 9.5h16M4 9.5a2.7 2.7 0 0 0 5.3 0 2.7 2.7 0 0 0 5.4 0 2.7 2.7 0 0 0 5.3 0M5 12v8h14v-8M10 20v-4.5h4V20',
 logout:'M15 4h4a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4M10 8l-4 4 4 4M6 12h10',
 menu:'M4 7h16M4 12h16M4 17h16',
 close:'M6 6l12 12M18 6L6 18',
 search:'M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM15.5 15.5L20 20',
 plus:'M12 5v14M5 12h14',
 upload:'M12 15V4M7.5 8.5L12 4l4.5 4.5M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4',
 download:'M12 4v11M7.5 10.5L12 15l4.5-4.5M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4',
 image:'M4 4.5h16a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-13a1 1 0 0 1 1-1zM21 16l-5-5-9 9M9 8.2a1.8 1.8 0 1 0 0 3.6 1.8 1.8 0 0 0 0-3.6z',
 external:'M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5',
 next:'M9 6l6 6-6 6',
 check:'M5 12.5l4.5 4.5L19 7.5',
 alert:'M12 3.5l9 16H3zM12 10v4M12 17h.01',
 wallet:'M4 6.5h16a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-11a1 1 0 0 1 1-1zM3 10.5h18M7 15.5h3',
 clock:'M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17zM12 7.5V12l3 2',
 truck:'M3 6h11v10H3zM14 10h4l3 3v3h-7M7 16.2a1.8 1.8 0 1 0 0 3.6 1.8 1.8 0 0 0 0-3.6zM17 16.2a1.8 1.8 0 1 0 0 3.6 1.8 1.8 0 0 0 0-3.6z',
 mail:'M4 5.5h16a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-11a1 1 0 0 1 1-1zM3.5 7L12 13l8.5-6'
}
export const icon=name=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${PATHS[name]}"/></svg>`

// The footer logo of the shop (white words, owl in a white outline); the shapes live in index.html.
const OWL='<g transform="translate(0.000 0.000) scale(0.129088) translate(-242.000 -261.333)"><use href="#sp-sil" fill="#FFFFFF"/><use href="#sp-noR" fill="#2A1810"/></g>'
export const LOGO=`<svg class="adm-logo-full" role="img" aria-label="Sakkai Pro" viewBox="0 0 350.65 100.00">${OWL}<g transform="translate(119.398 37.000) scale(0.520231) translate(-416.500 -713.000)"><use href="#sp-word" fill="#FFFFFF"/></g><g transform="translate(340.548 36.000) scale(0.151685) translate(-999.000 -228.000)"><use href="#sp-R" fill="#FFFFFF"/></g></svg>`
export const MARK=`<svg class="adm-logo-mark" role="img" aria-label="Sakkai Pro" viewBox="0 0 100 100">${OWL}</svg>`

// A coloured status label: g green (paid, done, checked), y yellow (waiting, unchecked),
// b blue (on its way), r red (cancelled, low stock), n grey (hidden, inactive).
export const st=(kind,text)=>`<span class="adm-st ${kind}">${text}</span>`
export const ORDER_KIND={pending:'y',paid:'g',packed:'b',shipped:'b',done:'n',cancelled:'r'}
export const PRODUCT_STATUS={tampil:'Tampil',sembunyi:'Disembunyikan',arsip:'Arsip'}
export const visibility=p=>{const s=p.status||'tampil';return st(s==='tampil'?'g':'n',PRODUCT_STATUS[s]||s)}
export const checked=p=>p.verified?st('g','Dicek owner'):st('y','Belum dicek owner')

// Fills the top bar of the page: title, a line under it, an optional trail of links and the buttons.
export function setTop(root,{title='',sub='',crumb='',chips='',actions=''},esc=String){
 const q=s=>root.querySelector(s)
 q('#admTitle').innerHTML=esc(title)+chips
 q('#admSub').textContent=sub
 q('#admCrumb').innerHTML=crumb
 q('#admActs').innerHTML=actions
}
export const link=(href,text)=>`<a class="adm-link" href="${href}">${text}${icon('next')}</a>`
export const thumb=(p,esc)=>p.photo?`<img class="adm-th" src="${esc(p.photo)}" alt="" loading="lazy">`:`<span class="adm-th none">${icon('image')}</span>`

// Saves a form with the Simpan button in the top bar (#save, form="editor") and shows the result next to it.
export function saving(root,form,callback,done=()=>location.reload()){
 const button=root.querySelector('#save'),out=root.querySelector('#saveMsg')
 form.onsubmit=async e=>{
  e.preventDefault()
  button.disabled=true;out.textContent='Menyimpan…';out.classList.remove('bad')
  try{const result=await callback(Object.fromEntries(new FormData(form)));out.textContent='Tersimpan.';done(result)}
  catch(err){out.textContent=err.message;out.classList.add('bad');button.disabled=false}
 }
}

// The list of sections on the left of a long form. Clicking scrolls to the section,
// and the section in view is highlighted.
export const sectionNav=parts=>`<nav class="adm-secnav" aria-label="Bagian">${parts.map(([id,title],i)=>`<a href="#${id}" class="${i?'':'on'}">${title}</a>`).join('')}</nav>`
export function bindSections(scope){
 const links=[...scope.querySelectorAll('.adm-secnav a')]
 const select=id=>links.forEach(a=>a.classList.toggle('on',a.getAttribute('href')==='#'+id))
 links.forEach(a=>a.onclick=e=>{
  e.preventDefault()
  const id=a.getAttribute('href').slice(1)
  scope.querySelector('#'+id)?.scrollIntoView({behavior:'smooth',block:'start'})
  select(id)
 })
 if(typeof IntersectionObserver==='undefined'||!links.length)return
 const seen=new IntersectionObserver(entries=>{
  const top=entries.filter(e=>e.isIntersecting).sort((a,b)=>a.boundingClientRect.top-b.boundingClientRect.top)[0]
  if(top)select(top.target.id)
 },{rootMargin:'-90px 0px -60% 0px'})
 links.forEach(a=>{const s=scope.querySelector(a.getAttribute('href'));if(s)seen.observe(s)})
}

// A click anywhere on a table row follows the row's first link.
export function rowLinks(scope){
 scope.querySelectorAll('tr.go').forEach(tr=>tr.onclick=e=>{if(!e.target.closest('a,button,input,select,label'))tr.querySelector('a')?.click()})
}
