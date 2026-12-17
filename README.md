# Sakkai Pro v3

**Open [Admin → Integrasi](http://127.0.0.1:3000/admin/integrations)** after starting the server. Configure Midtrans, Biteship and Gmail there. No `.env` file or restart is needed. See [INTEGRATIONS.md](INTEGRATIONS.md) for setup and upgrade instructions. The steps below describe the default manual mode.

Indonesian storefront, admin dashboard and SQLite backend. Use Node.js 24 or newer. There are no packages to install.

## Start locally

1. Extract the entire ZIP to a writable folder. Install [Node.js](https://nodejs.org/) if needed.
2. On Windows double-click `Start-Windows.cmd`. Alternatively open a terminal in the Sakkai folder and run `npm start`.
3. Copy the generated password from the first launch. Leave the terminal open. Visit [the store](http://127.0.0.1:3000/) and [the admin panel](http://127.0.0.1:3000/admin). Sign in as `admin`. Use a separate browser profile to test the customer experience.
4. Press Ctrl+C to stop the server. Restart with the same command. To replace a lost admin password stop the server, run `npm run reset-admin` and save the new password. This signs out existing admin sessions.

## Test a purchase

The store starts in **Mode uji**. Use fictional contact details. Test orders persist and use the same inventory as real orders. Never send money in test mode.

- Add AA-501, open Keranjang, then Checkout. Enter a name, phone number, email and full address including postal code. Select Jakarta and JNE REG. With the original data one unit totals Rp110.000.
- Click **Buat pesanan**. Keep your order number. Use **Cek Pesanan** with the number and checkout email to refresh status. Signed-in customers also have **Akun → Riwayat pesanan** for orders made while signed in.
- In **Admin → Pesanan** open the order. Confirm payment, mark it packed, enter a tracking number, then mark delivered. In real use, verify payment in your bank before confirming. For unpaid orders, cancellation returns stock. Reservations stay in place until staff act.
- Run `npm test` for an isolated API integration test with a temporary database.

## Before opening for orders

- Finish or cancel pending test orders. Review inventory again after any test purchases. Test orders remain labeled Uji. The summary counts orders from the selected mode only.
- **Produk** lets you add products or edit price in rupiah, available quantity, weight in grams, name, category, photo URL and specifications. All 30 imported products begin with 10 units each. Prices and weights came from the sample. Set stock to zero to stop purchases. Verify descriptions, compatibility tips, photos and usage rights. One item, Super Bio Magic 500 gr, needs a photo. Change fixed hero artwork in public/images and editorial guides in public/store.js as needed.
- In **Pengaturan**, enter the business WhatsApp number starting with 62, contact details, return policy and bank transfer instructions. Only enter payment details you intend to give customers. Check the city list and courier rates. Each city maps to one of four zones. Shipping costs the zone rate times the combined weight rounded up to the next kilogram. Zero disables a service in a zone. Delivery estimates are sample text in seed.json, imported at first start.
- Review the privacy notice, policies and seller claims before publishing. Select **Terima pesanan asli** and save when ready. This activates your separate Produksi profile for new orders. Hosting is separate.
- Payments use manual bank transfer. Customers can open WhatsApp to confirm. Staff book shipments separately and enter tracking numbers. Configure the providers to enable automated email, hosted payment and Biteship. Refund processing remains manual. The shopping assistant uses local rules.

## Hosting and data

For a VPS, [DEPLOY.md](DEPLOY.md) and `deploy/install.sh` set up everything below: the service, HTTPS, the settings and nightly backups.

Run a single Node process with persistent writable storage. Serve the app at the domain root through an HTTPS reverse proxy. Forward to 127.0.0.1:3000 on the same host. Set SECURE_COOKIE=1 when serving over HTTPS. Keep the data directory private. Configure request limits at the proxy. Built-in rate limits use the connecting address, or with TRUST_PROXY=1 the address the proxy forwards. Review limits for expected traffic.

| Environment variable | Default |
|---|---|
| HOST | 127.0.0.1 |
| PORT | 3000 |
| DATA_DIR | data inside the app folder |
| ADMIN_PASSWORD | Random on first start or reset. For hosting, supply a private 12–128 character value through your host's secret settings before initial startup. |
| SECURE_COOKIE | 0 for local HTTP |
| STORE_URL | Public https address of the shop, used for payment return links, canonical links and the sitemap. |
| INDEXING | 0. Every page carries noindex and robots.txt blocks crawlers. Set 1 only on the real shop. |
| TRUST_PROXY | 0. Set 1 behind a reverse proxy on the same server, so rate limits use the visitor address from X-Forwarded-For. |

The first start imports seed.json once. Later changes are stored in data/shop.sqlite. Back up the whole data directory, including integrations.key: `node deploy/backup.js` does this while the server runs (see DEPLOY.md). Store the backup privately. Losing the key prevents recovery of saved integration profiles. To restore, stop the server and put the backed-up directory in place. Keep backups private. Orders contain customer contact details and addresses. Use the same DATA_DIR for password resets.

## Search engines (SEO)

Every page has its own address: `/produk/AA-501`, `/kategori/filter`, `/panduan` and `/panduan/...`, `/info/...`, `/tentang`, `/faq`, `/toko-resmi`. Old `#/` links still work and are moved to the new address. The server sends each page with its own title, description, canonical link, social preview tags and readable content, and product pages carry Google product data (JSON-LD: price in IDR, stock, SKU, brand) and breadcrumbs. `/sitemap.xml` lists the public pages and `/robots.txt` keeps cart, checkout, account, order and admin pages out. Category, article and page content comes from the database; the text format lives in `public/markup.js`, shared by the browser and the server.

## Catalog data

Products, categories and articles are stored in the database. On the first start they come from `seed.json`; a shop created before categories and articles moved there gets them on its next start, and edits made later are kept.

- **Categories** (`category`): key, name, title, description, order. A product's category must be one of these keys.
- **Articles** (`article`): slug, title, meta title, description, card title, kicker and teaser for the home page, breadcrumb, category, wide layout, order, status, and the body. The body uses the short text format described at the top of `public/markup.js` (headings, lead, answer box, lists, tables, links, `[[bandingkan:AA-501,AA-502]]` comparison tables). Everything is escaped, so no HTML in an article reaches the page.
- **Product details** besides price, stock and weight: `short`, `desc`, `gallery` (up to 8 photos), `specs` (name and value pairs), `box`, `warranty`, `dims` (cm), `market` (Tokopedia, Shopee, TikTok Shop links), `gtin`, `faq`, and `status` (`tampil`, `sembunyi`, `arsip`). A detail changes only when a save sends it. Hidden and archived products are left out of the shop, the sitemap and checkout; the admin still sees them.

- **Pages** (`page`): About (`/tentang`), FAQ (`/faq`), Official stores (`/toko-resmi`), Terms (`/info/syarat`) and Privacy (`/info/privasi`). Each has a title, a search description and a body in the same text format. The seed texts are drafts: words in square brackets, such as `[nama perusahaan]` or `[kota]`, must be filled in, and the brand owner should approve the terms and privacy texts before launch. A page missing from the database is added from `seed.json` on the next start.

Old order links `/pesanan/SP-…` open `/cek-pesanan?id=SP-…`.

## Official marketplace stores

The shop's own Tokopedia, Shopee and TikTok Shop addresses go in **Pengaturan**. They appear on the home page, on `/toko-resmi` and in the sitemap data; each product can also link to its own listing (`market`). Only links on those three sites are accepted.

## Forgotten passwords

`/akun/lupa-sandi` asks for an email and always gives the same answer, so it does not reveal who has an account. When Gmail is active in Integrasi and the account exists, it sends a link to `/akun/atur-sandi` that works once, for one hour. The link uses the shop address (`STORE_URL` or the address in Integrasi), never the address the request came from. Without Gmail the page tells customers to ask the admin on WhatsApp.

## Admin menus

The admin is a dashboard of its own: a dark menu on the left in four groups (Utama, Katalog, Konten, Toko), a top bar with the page title, its buttons and the Mode uji or Live label, and one address per page: `/admin` (Ringkasan), `/admin/orders`, `/admin/products`, `/admin/products/AA-501` (one product), `/admin/products/baru`, `/admin/categories`, `/admin/pages`, `/admin/guides`, `/admin/readiness`, `/admin/settings` and `/admin/integrations`. Old `/admin/content` links go to Halaman. On tablets the menu shows icons only, and on phones it opens from the ☰ button. The code is in `public/admin.js` (frame, Ringkasan, Pesanan, Pengaturan, Integrasi), `public/admin-catalog.js` (Produk, Kategori, Halaman, Panduan, Kesiapan and the sheet tools) and `public/admin-ui.js` (icons, labels, top bar); the styles are at the end of `public/shop.css`.

- **Ringkasan**: money received, orders waiting for payment or shipping, low stock, the latest orders, products that need attention, readiness for going live and the state of Midtrans, Biteship and Gmail. The numbers next to Pesanan and Kesiapan in the menu count what still needs the admin.
- **Pesanan**: a table with search and status filters; an order opens in a panel on the right with its status buttons. `/admin/orders?id=SP-…` opens one order directly.
- **Produk**: a table with search, category and status filters. Each product opens on its own page with Dasar, Foto, Isi halaman produk, Pengiriman and Marketplace sections, the status and "checked by the owner" tick on the right, and a preview of the catalog card. The top bar has **Impor data**, **Foto massal** and **Unduh sheet produk** (see below). Photos are shrunk to 1600 px and converted to WebP in the browser, then uploaded (JPEG, PNG or WebP, at most 5 MB). They are stored in `DATA_DIR/uploads`, named by the SHA-256 of their content, so back up that folder with the database.
- **Kategori**: add, rename, reorder; a category still used by a product cannot be deleted.
- **Halaman** and **Panduan** (the Konten group): edit the fixed pages and write articles, both with a live preview. Pages that still contain words in square brackets show **Perlu dilengkapi**. New articles start hidden.
- **Kesiapan**: what is still sample data or missing before taking real orders: products not checked by the owner, temporary reseller photos, missing descriptions, specifications and package sizes, draft pages, store links, contact, payment and email. One button hides every product the owner has not checked.
- **Pengaturan**: one form in sections (Kontak toko, Pembayaran, Pengiriman, Toko marketplace, Garansi dan retur, Mode toko). Besides contact, bank and rates, an admin email that receives "new order" and "payment received" messages (needs Gmail in Integrasi), and the official marketplace store links.

## Product data from sheets

**Impor data** reads an Excel file (.xlsx), a CSV file, a table pasted from Excel or Google Sheets, or a Deep Research report (.md, the CSV block with the model codes). Columns are found by their header, so their order does not matter: SKU, Kode model, Nama produk di website, HARGA JUAL (Rp), STOK, BERAT PAKET (kg), PANJANG/LEBAR/TINGGI PAKET (cm), GARANSI, DAYA (W), DEBIT (L/jam), TINGGI ANGKAT / HEAD (m), OUTPUT UDARA (L/menit), KAPASITAS AKUARIUM (liter / cm), UKURAN PRODUK, ISI KEMASAN, SUMBER VERIFIKASI SPEK. Rows are matched to products by SKU or model code. Nothing is saved until the admin has looked at the list of changes and pressed **Simpan baris yang dicentang**.

- **Sheet dari owner** is official data. A row with price, stock and package weight marks the product as checked by the owner (`verified`, with the date).
- **Hasil riset Deep Research** is public research. Only specifications, box contents, package weight and size, and warranty are taken. Price and stock are never changed, products the owner has checked are skipped, and rows with confidence RENDAH start unticked. Market prices are shown for reference only.

**Unduh sheet produk** downloads the products in the same layout. Price, stock and weight stay empty for products the owner has not checked, so the sheet can go to the owner and come back through Impor data. The source note (`source`) is visible only to the admin.

**Foto massal** takes many photos at once and assigns them by file name: `AA-501.jpg` becomes the main photo, `AA-501-2.jpg`, `AA-501-3.jpg` and so on go to the gallery (AA501 and AA 501 work too). The code is in `public/sheet.js` (reading and writing sheets, no libraries) and `catalog-import.js` (the import rules).

## Admin two-step sign-in (2FA)

Stop the server, run `npm run admin-2fa` with the same DATA_DIR, and add the printed key to an authenticator app (Google Authenticator, Authy, 1Password). From then on the admin sign-in asks for the 6-digit code; each code works once. `npm run admin-2fa-off` turns it off. Both sign the admin out.

## Source

- public/index.html contains the original branding and responsive storefront styles.
- public/store.js handles catalog, search, guides, cart, checkout, tracking and accounts.
- public/admin.js and public/shop.css contain the management interface and additional styles.
- server.js serves the frontend and JSON API, checks stock and totals, and records order history.
- integrations.js stores encrypted integration profiles.
- providers.js connects to Midtrans, Biteship and Gmail.
- test.js exercises the API, including persistence across a restart.
