import openpyxl, json, re, sys, urllib.parse
wb=openpyxl.load_workbook(sys.argv[1]); ws=wb['Isi oleh owner']
rows=list(ws.iter_rows(values_only=True)); h=rows[0]
prods=[]
for r in rows[1:]:
    d=dict(zip(h,r))
    if not d['SKU']: continue
    nums=[int(x.replace('.','')) for x in re.findall(r'Rp([\d.]+)', d['Harga reseller (referensi, bukan harga jual)'] or '')]
    price=max(nums) if nums else 0
    price=int(-(-price//1000)*1000)  # bulatkan ke atas ke ribuan
    cat=d['Kategori'].split(' > ')[-1]
    hint=d['Petunjuk dari reseller (BELUM terverifikasi)'] or ''
    short=f"{d['Nama produk di website'].split(' – ')[-1]} resmi Sakkai Pro, kode model {d['Kode model']}."
    if hint: short+=f" Petunjuk spesifikasi: {hint.replace(' (judul listing)','')} (belum diverifikasi pabrik)."
    prods.append([d['SKU'],d['Nama produk di website'],cat,price,short,d['Kode model'],d['Variasi pencarian (alias)'] or ''])
json.dump(prods,open('/tmp/h2/products.json','w'),ensure_ascii=False)
print(len(prods)); print(prods[0]); print(prods[-1])
