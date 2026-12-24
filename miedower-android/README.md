# MieDower Android Application (Native Kotlin + Jetpack Compose)

Aplikasi Android native untuk sistem pemesanan mandiri **Mie Dower** yang terintegrasi langsung dengan website produksi `https://miedower.vercel.app` tanpa mengubah backend, database, autentikasi, maupun alur bisnis yang sudah berjalan.

## Arsitektur

- **Bahasa & UI:** Kotlin + Jetpack Compose + Material 3
- **Splash Screen:** `androidx.core:core-splashscreen`
- **QR Scanner Native:** CameraX (`1.7.0`) + Google ML Kit Barcode Scanning (`17.3.0`)
- **Integrasi Website:** Android `WebView` aman dengan JS + DOM Storage + CookieManager (tanpa menonaktifkan validasi SSL)
- **Deep Linking:** `https://miedower.vercel.app/order?outlet=...&table=...&token=...`
- **Monitoring Koneksi:** `ConnectivityManager` (`NetworkMonitor`)

## Alur Aplikasi

1. Pelanggan membuka aplikasi **Mie Dower** → tampil **Splash Screen** lalu **Halaman Utama (Home)** dengan tombol utama **SCAN QR MEJA**.
2. Menekan **SCAN QR MEJA** → meminta izin kamera Android (`CAMERA`) secara runtime lalu membuka scanner native di dalam aplikasi dengan viewfinder, animasi garis scan, tombol flash/senter, dan tombol kembali.
3. Setelah QR terbaca, `QrUrlValidator` memastikan:
   - Skema URL adalah `https`
   - Domain adalah `miedower.vercel.app`
   - Path adalah `/order`
   - Parameter `outlet`, `table` (bilangan bulat > 0), dan `token` tersedia lengkap
4. Seluruh parameter URL (termasuk `token`) **dipertahankan utuh** tanpa hardcode/perubahan, lalu dibuka langsung di dalam `OrderWebViewScreen`.
5. Tombol **Back** Android:
   - Saat di scanner → kembali ke Home.
   - Saat di WebView → mundur ke riwayat halaman sebelumnya jika tersedia, atau kembali ke Home.

## Struktur Folder

```text
miedower-android/
├── build.gradle.kts
├── settings.gradle.kts
├── gradle.properties
└── app/
    ├── build.gradle.kts
    ├── proguard-rules.pro
    └── src/main/
        ├── AndroidManifest.xml
        ├── res/
        └── java/com/miedower/app/
            ├── MainActivity.kt
            ├── util/
            │   ├── QrUrlValidator.kt
            │   └── NetworkMonitor.kt
            └── ui/
                ├── theme/
                │   ├── Color.kt
                │   ├── Theme.kt
                │   └── Type.kt
                └── screens/
                    ├── HomeScreen.kt
                    ├── QrScannerScreen.kt
                    └── OrderWebViewScreen.kt
```

## Cara Menjalankan di Android Studio

1. Buka **Android Studio** → **Open** → pilih folder `d:\apk2\miedower-android`.
2. Tunggu proses **Gradle Sync** selesai.
3. Sambungkan HP Android (aktifkan *USB Debugging*) atau jalankan Emulator, lalu klik **Run (▶)**.

## Cara Build APK (Debug & Release)

Jalankan dari terminal PowerShell di dalam folder `d:\apk2\miedower-android`:

```powershell
$env:JAVA_HOME="C:\Program Files\Android\Android Studio\jbr"

# Build APK Debug
.\gradlew.bat assembleDebug

# Build APK Release
.\gradlew.bat assembleRelease
```

Lokasi hasil file APK:
- **APK Debug:** `app\build\outputs\apk\debug\app-debug.apk`
- **APK Release:** `app\build\outputs\apk\release\app-release.apk`

> **Catatan distribusi produksi:** Saat ini `buildTypes.release` menggunakan `signingConfigs.debug` agar APK Release dapat langsung diuji lokal. Sebelum upload ke Google Play Store atau distribusi publik, buat keystore rilis pribadi (`keytool` / Android Studio **Generate Signed Bundle / APK**) dan arahkan `signingConfig` ke keystore tersebut.
