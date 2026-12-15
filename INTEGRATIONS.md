# Admin → Integrasi

1. Start the app using `Start-Windows.cmd` or `npm start`. Sign in at [Admin → Integrasi](http://127.0.0.1:3000/#/admin/integrations).
2. Select **Sandbox**. The badge beside the selector identifies which profile the storefront currently uses. Editing a profile does not open the store for real orders.
3. If you have a public HTTPS site, enter its origin under **URL publik toko**. Use **Salin** to copy the Midtrans notification URL. Leave the site field blank for local tests.
4. Enable the services you want. Enter credentials in their own fields. Use the provider steps below for the required details. Keep unused integrations disabled.
5. Choose **Simpan profil Sandbox**. Changes apply without restarting Node. Refresh existing checkout tabs after a change. Saving validates the format locally. Verify the account connections with the steps below.
6. To prepare the real store, select **Produksi** and enter production details there. To activate it, review the production checklist below and switch on **Pengaturan → Terima pesanan asli**. Turning this off selects Sandbox again. Finish pending payments first. Both modes share inventory. Existing orders retain their original mode.

## Managing credentials

The admin form shows a saved indicator instead of the stored value. Leave a secret empty to keep it. Enter a replacement to rotate it. To pause a service, clear **Aktifkan** and save. To also remove a credential, select **Hapus kunci tersimpan** and save. The server blocks disabling Midtrans while payments are pending and Biteship while shipments are outstanding. When changing the sender, enter the matching Google App Password.

Disabled Midtrans uses manual bank transfer. Disabled Biteship uses the shipping table in Pengaturan. Disabled Gmail pauses queued messages for that profile and skips creation of new notifications. When Gmail is enabled again, pending messages resume.

## Upgrading from v1 or v2

Stop the old server and back up the complete data folder. Extract v3 into a new folder and copy the old data folder beside server.js, or reuse your existing DATA_DIR. Keep only one server running. Your administrator, products and orders are preserved. If upgrading with a working private .env, you can keep it unchanged beside server.js. The previous settings initialize their matching profile until its first admin save. From then on the saved profile takes precedence, including disabled services. Other server settings, such as the port and HTTPS cookie option, still use the hosting environment.

The app encrypts profile data in SQLite using AES-256-GCM and generates `integrations.key` inside the private data directory. Back up this file with the matching database. Anyone with both files can decrypt the settings. Do not publish the data folder, share backups, or commit credentials. Use localhost or HTTPS when entering secrets. Rotate any previously shared credentials.

### Midtrans

1. In Midtrans Sandbox create a fresh Server Key with the SB-Mid-server- prefix. Enable Midtrans and paste the key into **Server Key**. The app uses Snap redirect, so a client key is unnecessary.
2. Check that QRIS and the desired virtual account channels are active in your merchant account. Checkout requests other_qris, BCA, BNI, BRI, Permata, CIMB and Mandiri bill payment. Midtrans determines which are available.
3. For deployment set **URL publik toko** to your public HTTPS origin, such as `https://shop.example.com`. In Midtrans set **Payment Notification URL** to `https://shop.example.com/api/midtrans/notification` using your actual domain. Accept POST requests without sign-in or redirects at this endpoint. The server validates the notification signature and checks the order ID, amount and status with Midtrans.
4. On localhost leave **URL publik toko** blank. Use **Cek Pesanan** or **Admin → Pesanan → Cek pembayaran Midtrans** to refresh. A background task also checks batches of pending orders every minute. Keep the server running.
5. Click **Buat pesanan**, save the order ID, then **Bayar via Midtrans**. Use the Midtrans sandbox simulator only. Try QRIS and a VA separately. Confirm the order changes to **Pembayaran diterima**. Only verified settlement advances a Midtrans order. A browser redirect never confirms payment.

The Snap page lasts one hour. A payment method already selected can have a different validity period. A verified cancellation, denial or expiry returns stock. An unused page with no transaction found after two hours is also released. Keep the same merchant account while orders are pending. If Snap cannot create a link, refresh Cek Pesanan after fixing the configuration. Check the merchant dashboard before intervening on an uncertain transaction. Refunds are handled outside this app.

### Biteship

1. Enable Biteship and paste a fresh testing key into **API Key**. Fill in the pickup contact name, phone with digits only, complete address and five-digit origin postal code. Enable the relevant JNE, TIKI or J&T services in Biteship.
2. Enter a city and destination postal code in checkout. Click **Cek ongkir Biteship**. Select a rate. The server quotes again before reserving inventory. If the total changed, refresh the quote. This uses unit weights in grams and declared values. Review volumetric pricing and any additional carrier fees separately.
3. In **Admin → Pesanan**, mark a paid order packed. Click **Pesan penjemputan Biteship** only when the package is ready. This requests immediate pickup. Production bookings can incur charges.
4. Use **Cek status Biteship** to fetch the waybill and delivery state. A pickup booking alone does not mark a parcel shipped. Confirm handoff manually once a waybill exists or sync pickup and delivery using the same button. Shipping updates require staff to refresh or update the order. Customers see the last saved status and waybill.
5. If booking times out, reload the admin page and search Biteship for the store order reference. Reconcile an existing order by its Biteship ID. Only clear the booking lock if the dashboard confirms no booking exists. Do not duplicate a pickup.

### Gmail SMTP

1. Enable [2-Step Verification](https://myaccount.google.com/security) and create a [Google App Password](https://myaccount.google.com/apppasswords) for the store. Some managed accounts restrict this feature.
2. Enable Gmail and enter the full sender email and 16-character Google App Password. Allow outbound TLS connections to smtp.gmail.com on port 465.
3. Save the profile and choose **Kirim tes ke pengirim**. This sends an actual email to the configured sender. Check the inbox and spam folder. Next, submit a sandbox order. All sandbox mail goes to the sender's real inbox with an [UJI] prefix. In production, mail goes to the checkout email. Events cover order creation, payment, packing, shipment with the waybill, completion and cancellation.
4. If the queue stays nonzero, check the server log, outbound port, App Password and Gmail sending limits. SQLite retains failed messages for retry, with increasing delays up to an hour. Keep the server running. Queues are separated by environment. Delivery can repeat after an interrupted send. Notifications are only queued for new events while email is configured.

## Production checklist

Review the Produksi profile and save matching production credentials. Set **URL publik toko** in that profile. Serve the site over HTTPS and set SECURE_COOKIE=1 in the hosting environment. Configure the production notification URL. Confirm rates, inventory, product information, return terms, pickup contact and sender address. Check the service labels in Admin before enabling real orders. A missing provider key selects the manual alternative. Complete a sandbox purchase and independently check payment, shipping and email before opening the storefront.

## Verification and references

`npm test` runs the baseline, admin settings and provider simulation tests with fake HTTPS and SMTP responses. No provider credentials or paid calls are required.

- [Midtrans Snap](https://docs.midtrans.com/docs/snap-snap-integration-guide) and [transaction status](https://docs.midtrans.com/docs/get-status-api-requests)
- [Biteship shipping rates](https://biteship.com/en/docs/api/rates/retrieve) and [order creation](https://biteship.com/en/docs/api/orders/create)
- [Gmail App Passwords](https://support.google.com/accounts/answer/185833)
