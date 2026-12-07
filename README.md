# Aplikasi Absensi Guru Sekolah (SMKN 1 Gunungputri)

Sistem pencatatan kehadiran guru per jam pelajaran oleh sekretaris kelas melalui aplikasi mobile Android, dengan pengelolaan data master, pemantauan real-time, notifikasi pengingat, dan rekapitulasi laporan oleh Admin melalui panel web desktop.

---

## Daftar Isi

1. [Struktur Repositori](#struktur-repositori)
2. [Prasyarat Sistem](#prasyarat-sistem)
3. [Akun Default (Hasil Seeder)](#akun-default-hasil-seeder)
4. [Cara Menjalankan Desktop (Backend & Web Admin)](#cara-menjalankan-desktop-backend--web-admin)
5. [Cara Menjalankan Mobile dengan Expo Go](#cara-menjalankan-mobile-dengan-expo-go)
6. [Cara Build APK Android (EAS Build)](#cara-build-apk-android-eas-build)
7. [Menjalankan di Perangkat Lain (HP Lain / Laptop Lain)](#menjalankan-di-perangkat-lain-hp-lain--laptop-lain)
8. [Troubleshooting Singkat](#troubleshooting-singkat)
9. [Dokumentasi Terkait](#dokumentasi-terkait)

---

## Struktur Repositori

- `backend/` — REST API (Laravel 11 + Laravel Sanctum) & Panel Admin Web Desktop (Filament v3, akses `/admin`).
- `mobile/` — Aplikasi Mobile Android Sekretaris Kelas (React Native + Expo SDK 58 + Expo Router + TypeScript).
- `docs/` — Dokumentasi teknis ([`API.md`](docs/API.md), [`DECISIONS.md`](docs/DECISIONS.md), [`DEPLOY.md`](docs/DEPLOY.md)).
- `START-DEVELOPMENT.bat` — Skrip shortcut Windows untuk menyalakan backend Laravel, membuka browser admin, dan menjalankan Metro Bundler Expo sekaligus.
- [`RENCANA_APLIKASI_ABSENSI_GURU.md`](RENCANA_APLIKASI_ABSENSI_GURU.md) — Spesifikasi lengkap sistem.

---

## Prasyarat Sistem

Pastikan komponen berikut sudah terpasang di komputer/laptop:

- **Laragon** (atau web server PHP + MySQL/MariaDB terpisah):
  - **PHP** `^8.2`
  - **MySQL / MariaDB**
- **Composer** `2.x`
- **Node.js** `20+` dan **npm**
- **Git**
- **Aplikasi Expo Go** di HP Android (khusus mode development UI)
- *(Opsional)* **ngrok** jika HP dan laptop tidak berada di satu jaringan Wi-Fi yang sama
- *(Opsional untuk Build APK)* Akun di [expo.dev](https://expo.dev)

---

## Akun Default (Hasil Seeder)

Data awal dari `backend/database/seeders/DatabaseSeeder.php`:

| Peran | Login Menggunakan | Kata Sandi | Keterangan |
|---|---|---|---|
| **Admin Web (Desktop)** | `admin@gmail.com` | `admin123` | Login di `http://localhost:8000/admin` |
| **Sekretaris X IPA 1** | NIS `1022001` atau `sekretaris1@sekolah.test` | `password` | Wajib ganti password saat login pertama |
| **Sekretaris X IPA 1 (Cadangan)** | NIS `1022002` atau `sekretaris2@sekolah.test` | `password` | Wajib ganti password saat login pertama |
| **Sekretaris X IPA 2** | NIS `1022003` atau `sekretaris3@sekolah.test` | `password` | Wajib ganti password saat login pertama |

> **Catatan:** Aplikasi mobile mendukung login menggunakan **NIS**, **Email**, atau **Nama**.

---

## Cara Menjalankan Desktop (Backend & Web Admin)

Panel Desktop berjalan sebagai aplikasi web di browser melalui backend Laravel + Filament (`/admin`) sekaligus menjadi API server bagi aplikasi mobile.

### Langkah 1: Nyalakan Database di Laragon
1. Buka **Laragon**.
2. Klik **Start All** (pastikan layanan **MySQL** berjalan; **Apache/Nginx** diperlukan jika ingin membuka lewat virtual host `.test`).
3. Pastikan database bernama `absensi_guru` sudah ada di MySQL.

### Langkah 2: Jalankan Backend Laravel
Buka terminal (PowerShell / CMD / Laragon Terminal) dan jalankan:

```powershell
cd c:\laragon\www\absensi-guru\backend
php artisan serve --host=0.0.0.0 --port=8000
```

> **Penting:** Flag `--host=0.0.0.0` wajib dipakai supaya server tidak hanya terbuka di `localhost`, tetapi juga bisa diakses oleh HP melalui IP Wi-Fi laptop atau tunnel ngrok.

### Langkah 3: Buka Panel Admin Desktop di Browser
Akses salah satu alamat berikut di browser laptop:
- `http://localhost:8000/admin` *(menggunakan `php artisan serve`)*
- `http://absensi-guru.test/admin` *(jika memakai virtual host Laragon)*

Login menggunakan akun Admin (`admin@gmail.com` / `admin123`).

Untuk memfilter absensi berdasarkan kategori mata pelajaran, isi kolom **Kategori Mapel** pada **Data Master > Mata Pelajaran**, lalu pilih kategori pada filter **Absensi > Data Absensi**.

Nama dan NIP penandatangan pada ekspor Excel Rekap Kehadiran dapat diatur melalui **Sistem > Pengaturan**. Tanggal ekspor terisi otomatis dan lokasi tanda tangan menggunakan **Gunungputri**.

### Alternatif 1-Klik di Windows
Di laptop utama (`c:\laragon\www\absensi-guru`), Anda juga bisa menjalankan langsung file `START-DEVELOPMENT.bat` yang otomatis:
1. Menjalankan `php artisan serve --host=0.0.0.0 --port=8000` di jendela baru.
2. Membuka `http://localhost:8000/admin` di browser default.
3. Menyalakan `npx expo start` di folder `mobile/`.

*(Opsional)* Jika hanya ingin mengetes tampilan mobile di browser desktop, jalankan:
```powershell
cd c:\laragon\www\absensi-guru\mobile
npx expo start --web
```
*(Beberapa fitur native seperti biometrik sidik jari/Face ID, SecureStore native, dan push notification Android tidak berjalan penuh di mode browser web).*

---

## Cara Menjalankan Mobile dengan Expo Go

### Langkah 1: Pastikan Backend Laravel Sudah Aktif
Biarkan terminal server Laravel tetap berjalan:
```powershell
cd c:\laragon\www\absensi-guru\backend
php artisan serve --host=0.0.0.0 --port=8000
```

### Langkah 2: Tentukan Mode Koneksi HP <-> Laptop

#### Opsi A — Satu Jaringan Wi-Fi (LAN Lokal)
1. Hubungkan laptop dan HP ke **Wi-Fi yang sama**.
2. Cek alamat IPv4 laptop lewat PowerShell/CMD:
   ```powershell
   ipconfig
   ```
   Catat alamat IPv4 (contoh: `192.168.1.15`).
3. Izinkan port `8000` di Windows Firewall (cukup sekali, jalankan PowerShell **as Administrator**):
   ```powershell
   New-NetFirewallRule -DisplayName "Laravel Dev Server 8000" -Direction Inbound -LocalPort 8000 -Protocol TCP -Action Allow
   ```
4. Edit file `mobile/.env`:
   ```env
   EXPO_PUBLIC_API_URL=http://192.168.1.15:8000/api
   ```
   *(Ganti `192.168.1.15` dengan IP laptop Anda).*

#### Opsi B — Beda Jaringan / Pakai Kuota HP (Ngrok)
1. Buka terminal baru lalu jalankan:
   ```powershell
   ngrok http 8000
   ```
2. Salin URL HTTPS `Forwarding` yang muncul (contoh: `https://contoh-url.ngrok-free.dev`).
3. Edit file `mobile/.env`:
   ```env
   EXPO_PUBLIC_API_URL=https://contoh-url.ngrok-free.dev/api
   ```

### Langkah 3: Jalankan Metro Bundler untuk Expo Go
Buka terminal baru dan jalankan:

```powershell
cd c:\laragon\www\absensi-guru\mobile
npx expo start -c --go
```

> - Flag `-c` membersihkan cache agar perubahan di `mobile/.env` langsung terbaca.
> - Flag `--go` memastikan bundler langsung membuka mode **Expo Go** (atau jalankan `npx expo start -c` lalu tekan tombol `s` di terminal jika sebelumnya sedang di mode development build).

### Langkah 4: Buka di HP Android
1. Install aplikasi **Expo Go** dari Google Play Store.
2. Buka **Expo Go** -> pilih **Scan QR code** -> arahkan kamera ke QR code di terminal.
3. Jika aplikasi di HP gagal konek karena masih menyimpan alamat server lama:
   - Di halaman **Login**, ketuk **ikon Server** di pojok kanan atas.
   - Masukkan URL API aktif (contoh: `http://192.168.1.15:8000/api` atau URL ngrok + `/api`).
   - Ketuk **Tes Koneksi** hingga muncul status terhubung, lalu ketuk **Simpan & Terapkan**.

> **Catatan Expo Go:** Sejak Expo SDK 53+, remote Push Notification (FCM) tidak didukung di **Expo Go** Android. Untuk mengetes push notification penuh, gunakan **APK Preview** hasil EAS Build atau Development Build.

---

## Cara Build APK Android (EAS Build)

Build APK dilakukan di cloud **EAS Build** untuk menghasilkan file `.apk` mandiri (*standalone*) yang dapat diinstal langsung di HP tanpa Expo Go dan mendukung penuh fitur native termasuk FCM push notification.

### Langkah 1: Pastikan Akun Expo Sudah Login
```powershell
cd c:\laragon\www\absensi-guru\mobile
npx eas-cli whoami
```
Jika belum login:
```powershell
npx eas-cli login
```
*(Project ini saat ini terhubung dengan EAS project ID `cb617b4a-5a8a-4da3-8e35-3ecdcb430159` di bawah akun `@ezar-max`).*

### Langkah 2: Atur Target Server API di `mobile/.env`
Sebelum build, pastikan `mobile/.env` berisi URL backend yang akan dipakai APK (karena `.env` dibundel ke dalam APK):
```env
# Pakai domain server sekolah (produksi) atau URL ngrok yang aktif
EXPO_PUBLIC_API_URL=https://domain-atau-ngrok-anda/api
```
*(Alamat ini tetap bisa diubah kapan saja langsung dari HP melalui tombol **ikon Server** di pojok kanan atas layar Login).*

### Langkah 3: Verifikasi TypeScript & Konfigurasi
```powershell
cd c:\laragon\www\absensi-guru\mobile
npx tsc --noEmit
```
Pastikan:
- Tidak ada error TypeScript (`exit code 0`).
- File `mobile/google-services.json` tersedia agar FCM push notification ikut terkonfigurasi.
- Bila ada perubahan kode/aset/versi (`version` di `mobile/app.json`), disarankan commit ke Git terlebih dahulu.
- *(Catatan)* `mobile/eas.json` memakai `"appVersionSource": "remote"`, sehingga `versionCode` dikelola di server EAS.

### Langkah 4: Jalankan Perintah Build APK
```powershell
cd c:\laragon\www\absensi-guru\mobile
npx eas-cli build -p android --profile preview
```
Tunggu proses upload dan kompilasi di server EAS selesai (biasanya sekitar 8–15 menit).

### Langkah 5: Unduh & Pasang APK
- Setelah build selesai, terminal akan mencetak link halaman install/QR serta **Application Archive URL** berakhiran `.apk`.
- Untuk melihat ulang link build terakhir kapan saja:
  ```powershell
  cd c:\laragon\www\absensi-guru\mobile
  npx eas-cli build:list --limit 1
  ```
- **Tips Penting Sebelum Install:** Jika di HP sebelumnya sudah terpasang versi lama, **uninstall dulu aplikasi lama** sebelum menginstal APK terbaru agar Android/MIUI tidak menggunakan cache ikon lama atau konflik signature/data.

---

## Menjalankan di Perangkat Lain (HP Lain / Laptop Lain)

### A. Ingin Menjalankan di HP Lain (Server tetap di Laptop Utama)

1. **Menggunakan File APK:**
   - Kirim file `.apk` (atau bagikan link download EAS) ke HP baru lalu install.
   - Pastikan server di laptop utama menyala:
     - `php artisan serve --host=0.0.0.0 --port=8000` aktif.
     - Jika HP baru memakai jaringan luar/paket data, **ngrok** juga harus aktif di laptop utama (`ngrok http 8000`).
   - Jika URL ngrok berubah (atau memakai Wi-Fi lokal dengan IP laptop tertentu), buka aplikasi di HP baru -> pada halaman **Login**, ketuk **ikon Server** di pojok kanan atas -> masukkan URL API yang aktif (`http://<IP_LAPTOP>:8000/api` atau `https://<URL_NGROK>/api`) -> klik **Tes Koneksi** -> **Simpan & Terapkan**.
2. **Menggunakan Expo Go:**
   - Install **Expo Go** di HP baru.
   - Pastikan satu Wi-Fi dengan laptop utama (atau jalankan `npx expo start -c --go --tunnel` jika beda jaringan), lalu scan QR code.

---

### B. Ingin Memindahkan & Menjalankan Project di Laptop / PC Lain

Karena folder `backend/vendor/`, `mobile/node_modules/`, file `backend/.env`, dan database lokal **tidak ikut tersimpan di Git**, lakukan langkah berikut di laptop/PC baru:

1. **Install Software Prasyarat**
   Pasang **Laragon** (PHP 8.2+ & MySQL), **Composer**, **Node.js 20+**, **Git**, dan *(opsional)* **ngrok**.

2. **Clone Repositori**
   ```powershell
   git clone https://github.com/ezar-max/absensi-guru.git
   cd absensi-guru
   ```

3. **Setup Backend (`backend/`)**
   ```powershell
   cd backend
   composer install
   copy .env.example .env
   php artisan key:generate
   ```
   Buka `backend/.env`, ubah konfigurasi database agar terhubung ke MySQL Laragon:
   ```env
   APP_NAME="Absensi Guru"
   APP_ENV=local
   APP_DEBUG=true
   APP_TIMEZONE=Asia/Jakarta
   APP_URL=http://localhost:8000

   DB_CONNECTION=mysql
   DB_HOST=127.0.0.1
   DB_PORT=3306
   DB_DATABASE=absensi_guru
   DB_USERNAME=root
   DB_PASSWORD=
   ```
   - Nyalakan MySQL di Laragon, lalu buat database kosong bernama `absensi_guru`.
   - Jalankan migrasi dan seeder:
     ```powershell
     php artisan migrate --seed
     ```
   - *(Opsional untuk Push Notification FCM)*: file private key Firebase tidak ikut di Git. Salin file `firebase-service-account.json` secara manual ke `backend/storage/app/private/firebase-service-account.json`, lalu isi `FCM_PROJECT_ID` dan `FCM_CREDENTIALS` di `backend/.env`.

4. **Setup Mobile (`mobile/`)**
   ```powershell
   cd ..\mobile
   npm install
   ```
   Cek IP laptop baru via `ipconfig` (atau nyalakan `ngrok http 8000`), lalu sesuaikan `mobile/.env`:
   ```env
   EXPO_PUBLIC_API_URL=http://<IP_LAPTOP_BARU>:8000/api
   ```

5. **Buka Firewall Windows Port 8000 (Laptop Baru)**
   Jalankan PowerShell sebagai Administrator:
   ```powershell
   New-NetFirewallRule -DisplayName "Laravel Dev Server 8000" -Direction Inbound -LocalPort 8000 -Protocol TCP -Action Allow
   ```
   *(Jika ingin memakai `START-DEVELOPMENT.bat` di laptop baru, edit dulu path `c:\laragon\www\absensi-guru` di file tersebut jika folder proyek diletakkan di lokasi berbeda).*

6. **Jika Ingin Build APK dengan Akun Expo Sendiri di Laptop Baru**
   - Jalankan `npx eas-cli logout` lalu `npx eas-cli login` dengan akun Expo Anda.
   - Jika memakai akun sendiri (bukan `@ezar-max`), hapus blok `extra.eas.projectId` di `mobile/app.json`, lalu jalankan:
     ```powershell
     npx eas-cli build:configure
     ```
   - Setelah itu jalankan build APK dengan `npx eas-cli build -p android --profile preview`.

---

## Troubleshooting Singkat

- **"Gagal terhubung ke server ... Pastikan HP & Laptop di Wi-Fi yang sama"**
  - Pastikan `php artisan serve --host=0.0.0.0 --port=8000` sedang berjalan (jangan hanya `php artisan serve` tanpa `--host=0.0.0.0`).
  - Cek kembali IP laptop dengan `ipconfig` (IP sering berubah saat pindah Wi-Fi) atau cek apakah ngrok masih aktif.
  - Perbarui URL lewat tombol **ikon Server** di pojok kanan atas layar Login aplikasi mobile.
  - Pastikan port `8000` tidak diblokir Windows Firewall.
- **Perubahan di `mobile/.env` tidak langsung berefek di Expo Go**
  - Hentikan Metro Bundler (`Ctrl + C`), lalu jalankan ulang dengan `npx expo start -c --go`.
- **Ikon/tampilan APK baru terasa tidak berubah setelah install**
  - Uninstall aplikasi versi lama terlebih dahulu di HP, lalu install APK baru.

---

## Dokumentasi Terkait

- Panduan deployment produksi & konfigurasi FCM detail: [`docs/DEPLOY.md`](docs/DEPLOY.md)
- Spesifikasi API Backend: [`docs/API.md`](docs/API.md)
- Catatan keputusan teknis: [`docs/DECISIONS.md`](docs/DECISIONS.md)
- Rencana & spesifikasi sistem: [`RENCANA_APLIKASI_ABSENSI_GURU.md`](RENCANA_APLIKASI_ABSENSI_GURU.md)
