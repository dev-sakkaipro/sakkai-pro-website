/* Product sheets in and out of the admin.
   Reads Excel (.xlsx), CSV or tab-separated text (also pasted straight from Excel or Google Sheets),
   and the CSV block inside a Deep Research report (.md). Writes a plain .xlsx for the owner to fill.
   No libraries: an .xlsx is a zip of XML files. Runs in the browser and in Node for the tests. */

const decoder=new TextDecoder()
const u16=(b,i)=>b[i]|b[i+1]<<8
const u32=(b,i)=>(b[i]|b[i+1]<<8|b[i+2]<<16|b[i+3]<<24)>>>0

// Column names are compared without case, spaces or punctuation: "HARGA JUAL (Rp)" is "hargajualrp".
export const key=s=>String(s??'').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]/g,'')

async function inflate(bytes){
 const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'))
 return new Uint8Array(await new Response(stream).arrayBuffer())
}
async function unzip(b,want){
 let end=b.length-22
 while(end>=0&&u32(b,end)!==0x06054b50)end--
 if(end<0)throw Error('File Excel tidak bisa dibaca. Simpan ulang sebagai .xlsx atau CSV.')
 const files={}
 let p=u32(b,end+16)
 for(let n=u16(b,end+10);n>0;n--){
  if(u32(b,p)!==0x02014b50)throw Error('File Excel tidak bisa dibaca.')
  const method=u16(b,p+10),size=u32(b,p+20),full=u32(b,p+24),nameLength=u16(b,p+28),local=u32(b,p+42)
  const name=decoder.decode(b.subarray(p+46,p+46+nameLength))
  p+=46+nameLength+u16(b,p+30)+u16(b,p+32)
  if(!want(name))continue
  if(full>20*1024*1024)throw Error('File Excel terlalu besar.')
  const start=local+30+u16(b,local+26)+u16(b,local+28),data=b.subarray(start,start+size)
  if(method!==0&&method!==8)throw Error('Format kompresi Excel ini tidak didukung. Simpan ulang sebagai CSV.')
  files[name]=decoder.decode(method===8?await inflate(data):data)
 }
 return files
}

const ENTITY={lt:'<',gt:'>',quot:'"',apos:"'",amp:'&'}
const unescapeXml=s=>s.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi,(m,c)=>c[0]==='#'?String.fromCodePoint(c[1].toLowerCase()==='x'?parseInt(c.slice(2),16):+c.slice(1)):ENTITY[c]??m)
const texts=x=>[...x.replace(/<rPh\b[\s\S]*?<\/rPh>/g,'').matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map(m=>unescapeXml(m[1])).join('')
const column=letters=>[...letters].reduce((n,ch)=>n*26+ch.charCodeAt(0)-64,0)-1
// Excel keeps 1.3 as 1.3000000000000003 now and then.
const tidy=v=>/^-?\d+\.\d{7,}$/.test(v)?String(+Number(v).toFixed(6)):v

function sheetRows(xml,shared){
 const rows=[]
 for(const row of xml.matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>/g)){
  const cells=[]
  for(const c of row[1].matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)){
   const attrs=c[1],body=c[2]||''
   const ref=/\br="([A-Z]+)\d+"/.exec(attrs),type=/\bt="(\w+)"/.exec(attrs)?.[1]
   let v
   if(type==='inlineStr')v=texts(body)
   else{
    const m=/<v>([\s\S]*?)<\/v>/.exec(body)
    v=m?unescapeXml(m[1]):''
    if(type==='s')v=shared[+v]??''
    else if(type==='b')v=v==='1'?'TRUE':'FALSE'
    else if(!type||type==='n')v=tidy(v)
   }
   cells[ref?column(ref[1]):cells.length]=v
  }
  rows.push(Array.from(cells,x=>x??''))
 }
 return rows
}

async function xlsxRows(bytes){
 const files=await unzip(bytes,n=>n==='xl/workbook.xml'||n==='xl/_rels/workbook.xml.rels'||n==='xl/sharedStrings.xml'||/^xl\/worksheets\/[^/]+\.xml$/.test(n))
 const shared=[...(files['xl/sharedStrings.xml']||'').matchAll(/<si>([\s\S]*?)<\/si>/g)].map(m=>texts(m[1]))
 const targets=Object.fromEntries([...(files['xl/_rels/workbook.xml.rels']||'').matchAll(/<Relationship\b[^>]*>/g)].map(m=>[/Id="([^"]+)"/.exec(m[0])?.[1],/Target="([^"]+)"/.exec(m[0])?.[1]]))
 const order=[...(files['xl/workbook.xml']||'').matchAll(/<sheet\b[^>]*>/g)].map(m=>{
  const t=targets[/r:id="([^"]+)"/.exec(m[0])?.[1]]||''
  return t.startsWith('/')?t.slice(1):'xl/'+t.replace(/^\.\//,'')
 })
 const sheets=[...new Set([...order,...Object.keys(files).filter(n=>n.startsWith('xl/worksheets/'))])].filter(n=>files[n])
 // The first sheet with a SKU or model column: the owner's workbook keeps instructions on another sheet.
 for(const name of sheets){const rows=sheetRows(files[name],shared);if(headerAt(rows)>=0)return rows}
 return sheets.length?sheetRows(files[sheets[0]],shared):[]
}

export function parseDelimited(text){
 text=text.replace(/^﻿/,'')
 const first=text.split('\n',1)[0]
 const count=ch=>first.split(ch).length
 const delimiter=['\t',';',','].reduce((a,b)=>count(b)>count(a)?b:a)
 const rows=[]
 let row=[],cell='',quoted=false
 for(let i=0;i<text.length;i++){
  const ch=text[i]
  if(quoted){if(ch!=='"')cell+=ch;else if(text[i+1]==='"'){cell+='"';i++}else quoted=false}
  else if(ch==='"'&&cell==='')quoted=true
  else if(ch===delimiter){row.push(cell);cell=''}
  else if(ch==='\n'||ch==='\r'){if(ch==='\r'&&text[i+1]==='\n')i++;row.push(cell);rows.push(row);row=[];cell=''}
  else cell+=ch
 }
 if(cell||row.length){row.push(cell);rows.push(row)}
 return rows
}

// Header row: the first of the top rows naming SKU and model code (or at least one of them).
function headerAt(rows){
 const top=rows.slice(0,15).map(r=>r.map(key))
 const both=top.findIndex(r=>r.includes('sku')&&r.includes('kodemodel'))
 return both>=0?both:top.findIndex(r=>r.includes('sku')||r.includes('kodemodel'))
}

// A Deep Research report holds several CSV blocks: the one with model codes is the catalogue table.
export function parseText(text){
 const candidates=[...text.matchAll(/```[^\n]*\n([\s\S]*?)```/g)].map(m=>parseDelimited(m[1].trim()))
 const pipes=text.split('\n').filter(l=>/^\s*\|/.test(l)&&!/^\s*\|[\s:|-]+$/.test(l.trim()))
 if(pipes.length>1)candidates.push(pipes.map(l=>l.trim().replace(/^\||\|$/g,'').split('|').map(s=>s.trim())))
 candidates.push(parseDelimited(text))
 const score=rows=>{const h=headerAt(rows);return h<0?0:rows[h].map(key).includes('kodemodel')?2:1}
 return candidates.reduce((best,rows)=>score(rows)>score(best)?rows:best,candidates[candidates.length-1])
}

// Rows as objects keyed by column name; rows without a SKU or model code are left out.
export function records(rows){
 const h=headerAt(rows)
 if(h<0)throw Error('Tidak ada kolom SKU atau Kode model di baris judul.')
 const keys=rows[h].map(key)
 return rows.slice(h+1).map(r=>{
  const o={}
  keys.forEach((k,i)=>{const v=String(r[i]??'').trim();if(k&&v&&!(k in o))o[k]=v})
  return o
 }).filter(o=>o.sku||o.kodemodel)
}

export async function readSheet(name,bytes){
 if(bytes[0]===0x50&&bytes[1]===0x4b)return records(await xlsxRows(bytes))
 if(bytes[0]===0xd0&&bytes[1]===0xcf)throw Error('File .xls lama belum didukung. Simpan ulang sebagai .xlsx atau CSV.')
 return records(parseText(decoder.decode(bytes)))
}

/* Writing: a stored (uncompressed) zip is enough for a small sheet. */
const CRC=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xedb88320^(c>>>1):c>>>1;t[n]=c>>>0}return t})()
const crc32=b=>{let c=0xffffffff;for(const x of b)c=CRC[(c^x)&255]^(c>>>8);return (c^0xffffffff)>>>0}
function zip(files){
 const encoder=new TextEncoder(),parts=[],central=[]
 let offset=0
 for(const [name,text] of files){
  const n=encoder.encode(name),data=encoder.encode(text),crc=crc32(data)
  const local=new DataView(new ArrayBuffer(30))
  local.setUint32(0,0x04034b50,true);local.setUint16(4,20,true);local.setUint16(6,0x0800,true);local.setUint16(12,0x21,true)
  local.setUint32(14,crc,true);local.setUint32(18,data.length,true);local.setUint32(22,data.length,true);local.setUint16(26,n.length,true)
  parts.push(new Uint8Array(local.buffer),n,data)
  const entry=new DataView(new ArrayBuffer(46))
  entry.setUint32(0,0x02014b50,true);entry.setUint16(4,20,true);entry.setUint16(6,20,true);entry.setUint16(8,0x0800,true);entry.setUint16(14,0x21,true)
  entry.setUint32(16,crc,true);entry.setUint32(20,data.length,true);entry.setUint32(24,data.length,true);entry.setUint16(28,n.length,true);entry.setUint32(42,offset,true)
  central.push(new Uint8Array(entry.buffer),n)
  offset+=30+n.length+data.length
 }
 const size=central.reduce((s,x)=>s+x.length,0),end=new DataView(new ArrayBuffer(22))
 end.setUint32(0,0x06054b50,true);end.setUint16(8,files.length,true);end.setUint16(10,files.length,true);end.setUint32(12,size,true);end.setUint32(16,offset,true)
 const all=[...parts,...central,new Uint8Array(end.buffer)],out=new Uint8Array(all.reduce((s,x)=>s+x.length,0))
 let p=0
 for(const x of all){out.set(x,p);p+=x.length}
 return out
}
const escapeXml=s=>String(s).replace(/[<>&"]/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;'})[c]).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'')
const letters=i=>(i>=26?letters(Math.floor(i/26)-1):'')+String.fromCharCode(65+i%26)
const NS='xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"'

// rows[0] is the header (bold). Columns listed in `fill` get the yellow "please fill" colour below it.
export function writeXlsx(rows,{sheet='Produk',fill=[],widths=[]}={}){
 const cell=(v,r,c,style)=>{
  const ref=letters(c)+(r+1),s=style?` s="${style}"`:''
  if(typeof v==='number'&&Number.isFinite(v))return `<c r="${ref}"${s}><v>${v}</v></c>`
  return v===''||v==null?(style?`<c r="${ref}"${s}/>`:''):`<c r="${ref}"${s} t="inlineStr"><is><t xml:space="preserve">${escapeXml(v)}</t></is></c>`
 }
 const data=rows.map((row,r)=>`<row r="${r+1}">${row.map((v,c)=>cell(v,r,c,r===0?1:fill.includes(c)?2:0)).join('')}</row>`).join('')
 const cols=widths.length?`<cols>${widths.map((w,i)=>`<col min="${i+1}" max="${i+1}" width="${w}" customWidth="1"/>`).join('')}</cols>`:''
 return zip([
  ['[Content_Types].xml','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>'],
  ['_rels/.rels','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'],
  ['xl/workbook.xml',`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook ${NS} xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="${escapeXml(sheet)}" sheetId="1" r:id="rId1"/></sheets></workbook>`],
  ['xl/_rels/workbook.xml.rels','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>'],
  ['xl/styles.xml',`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet ${NS}><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFFFF2CC"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="0" fontId="0" fillId="2" borderId="0" xfId="0" applyFill="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`],
  ['xl/worksheets/sheet1.xml',`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet ${NS}><sheetViews><sheetView workbookViewId="0"><pane xSplit="3" ySplit="1" topLeftCell="D2" activePane="bottomRight" state="frozen"/></sheetView></sheetViews>${cols}<sheetData>${data}</sheetData></worksheet>`]
 ])
}
