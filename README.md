# Mie Dower — QR Table Self-Ordering System

Aplikasi pemesanan makanan mandiri (*self-ordering*) mobile-first berbasis QR Meja untuk restoran **Mie Dower**, terinspirasi dari sistem pemesanan modern (seperti ESB Order) dengan pembayaran otomatis **QRIS (Xendit Sandbox)**, **Bayar di Kasir (QR Pesanan)**, dan **Admin Dashboard Realtime**.

## Tech Stack
- **Framework:** Next.js (App Router, TypeScript)
- **Styling & Animation:** Tailwind CSS, Lucide React, Framer Motion
- **Database, Auth, Storage & Realtime:** Supabase
- **Payment Gateway:** Xendit QRIS API (Sandbox)
- **QR & Charts:** `qrcode.react`, `html5-qrcode`, `recharts`
- **Form Validation:** `react-hook-form` + `zod`

---

## Setup Lokal

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Setup Supabase:**
   - Buat project baru di [Supabase](https://supabase.com).
   - Buka **SQL Editor**, salin isi file `schema.sql`, lalu jalankan (*Run*).
   - Buka **Authentication -> Users**, lalu buat minimal 1 akun Admin/Kasir (Email & Password) untuk login ke `/admin`.

3. **Setup Environment Variables:**
   Salin `.env.local.example` menjadi `.env.local` dan isi nilainya:
   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://your-project-id.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
   SUPABASE_SERVICE_ROLE_KEY=your-supabase-service-role-key
   XENDIT_SECRET_KEY=xnd_development_your_secret_key
   XENDIT_WEBHOOK_TOKEN=your_xendit_callback_verification_token
   NEXT_PUBLIC_BASE_URL=http://localhost:3000
   ```

4. **Jalankan Server Development:**
   ```bash
   npm run dev
   ```
   - Halaman utama (`/`): Menampilkan Lock Screen.
   - Uji akses QR Meja 01 (sesuai seed `schema.sql`):
     `http://localhost:3000/order?outlet=janti&table=1&token=md-janti-t01-8f3a9c21`
   - Panel Admin & Kasir: `http://localhost:3000/admin`

---

## Panduan Deploy ke Vercel & Setup Webhook Xendit Sandbox

### A. Deploy ke Vercel
1. Push repository ke GitHub/GitLab/Bitbucket.
2. Buka [Vercel Dashboard](https://vercel.com), klik **Add New -> Project**, lalu import repository ini.
3. Pada bagian **Environment Variables**, masukkan seluruh variabel dari `.env.local`:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `XENDIT_SECRET_KEY` (gunakan Secret Key *Test Mode* `xnd_development_...`)
   - `XENDIT_WEBHOOK_TOKEN`
   - `NEXT_PUBLIC_BASE_URL` (isi dengan domain Vercel Anda, misalnya `https://mie-dower.vercel.app`)
4. Klik **Deploy**. Setelah selesai, pastikan `NEXT_PUBLIC_BASE_URL` cocok dengan URL produksi Vercel Anda (dan redeploy jika baru diupdate).

### B. Setup Callback URL Webhook di Xendit Dashboard (Sandbox)
1. Login ke [Xendit Dashboard](https://dashboard.xendit.co/) dan pastikan toggle di kiri atas berada pada **Test Mode**.
2. Masuk ke menu **Settings -> Developers -> Webhooks** (atau **Callbacks**).
3. Salin **Callback Verification Token** dari Xendit dan simpan sebagai `XENDIT_WEBHOOK_TOKEN` di Environment Variables Vercel.
4. Pada bagian **QR Codes** (`QR Code Paid` / `QR Payment`):
   - Isi **Callback URL** dengan:
     `https://DOMAIN-VERCEL-ANDA.vercel.app/api/webhooks/xendit`
   - Klik **Test and Save** untuk memastikan endpoint mengembalikan respons HTTP 200.
5. Kini setiap pembayaran QRIS Sandbox (termasuk via tombol *Simulasi Bayar* di halaman status pesanan) akan otomatis memanggil webhook dan memperbarui status pesanan pelanggan secara realtime via Supabase Realtime.


---

## Aplikasi Android (Capacitor + Native QR Scanner)

Aplikasi web **Mie Dower** ini sudah dilengkapi integrasi **Capacitor** dan scanner QR native (`@capacitor-mlkit/barcode-scanning`) serta penanganan tombol Back fisik Android (`@capacitor/app`).

### 1. Generate Project Android
Pastikan `CAPACITOR_SERVER_URL` di `capacitor.config.ts` sudah mengarah ke URL Vercel Anda, lalu jalankan:
```bash
npx cap add android
npx cap sync android
```

### 2. Konfigurasi `android/app/src/main/AndroidManifest.xml`
Tambahkan izin kamera dan internet berikut di dalam `<manifest>`:
```xml
<uses-permission android:name="android.permission.INTERNET" />
<uses-permission android:name="android.permission.CAMERA" />
<uses-feature android:name="android.hardware.camera" android:required="false" />
```
Dan tambahkan metadata Google ML Kit di dalam `<application>` jika diperlukan oleh `@capacitor-mlkit/barcode-scanning`:
```xml
<meta-data
    android:name="com.google.mlkit.vision.DEPENDENCIES"
    android:value="barcode_ui" />
```

### 3. Build APK di Android Studio
1. Buka project Android di Android Studio:
   ```bash
   npx cap open android
   ```
2. Tunggu **Gradle Sync** selesai.
3. Hubungkan HP Android (aktifkan *USB Debugging*) lalu klik **Run** untuk testing, atau pilih **Build -> Build Bundle(s) / APK(s) -> Build APK(s)** untuk menghasilkan file `.apk` siap instal.
