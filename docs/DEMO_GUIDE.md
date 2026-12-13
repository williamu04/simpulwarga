# Panduan Demonstrasi Aplikasi (Demo Flow) — SimpulWarga / SiagaLawu

Panduan ini disiapkan untuk memudahkan dewan juri dan tim penguji menelusuri seluruh alur fitur *end-to-end* dalam 3–5 menit.

## Prasyarat Menjalankan Demo
1. Pastikan file `.env` sudah terisi `APP_ID` dan `SECRET_KEY` resmi MAGMA Open API v2.
2. Jalankan seluruh stack dengan Docker Compose:
   ```bash
   ./nginx/generate-certs.sh
   docker compose up -d --build
   ```
3. Buka browser ke `https://localhost` (terima *self-signed certificate* untuk pengujian lokal).

---

## Alur Demonstrasi 5 Langkah

### 1. Verifikasi Data Resmi & Kepatuhan Atribusi
- Pada tab **Peta Evakuasi GIS**, perhatikan banner atas yang selalu menampilkan:
  - Sumber resmi: **MAGMA Indonesia, PVMBG**
  - Stempel waktu pembaruan terakhir (`fetched_at` dalam WIB)
  - *Disclaimer* eksplisit bahwa aplikasi bukan kanal peringatan resmi PVMBG
- Panel kiri menampilkan status resmi Gunung Lawu dari MAGMA API v2 beserta teks rekomendasi asli tanpa modifikasi.

### 2. Data Resmi MAGMA Lintas-Domain
- Buka tab **Data Resmi MAGMA**.
- Tunjukkan daftar gunung api aktif di Jawa Tengah, DIY, dan Jawa Timur (Merapi, Semeru, Bromo, Slamet, Kelud, Sumbing, Sundoro, Arjuno Welirang, Dieng) lengkap dengan rekomendasi asli PVMBG, kejadian letusan terkini (`VEN`), `VONA`, citra `CCTV`, `Helicorder`, `Gempa Bumi`, dan `Gerakan Tanah`.

### 3. Pencarian Rute Evakuasi Spasial (PostGIS + MAGMA Location Awareness)
- Kembali ke tab **Peta Evakuasi GIS**.
- Klik salah satu desa di lereng barat (**Gondosuli / Blumbang / Tawangmangu**, Kab. Karanganyar) atau lereng timur (**Sarangan / Ngancar**, Kab. Magetan), atau tekan **Gunakan GPS / Demo**.
- Sistem memanggil `GET /api/geohazard/check` yang menggabungkan:
  - Point-in-polygon **MAGMA Public API** (`/api/public/geohazard/my-location`) untuk status Gerakan Tanah & Gempa Bumi.
  - Kueri **PostGIS** (`ST_Intersects`, `ST_DistanceSphere`) untuk mencari Titik Kumpul **AMAN** dan RSUD/Puskesmas terdekat beserta tautan rute Google Maps & OpenStreetMap.

### 4. Pemicuan Mode Simulasi Terisolasi -> Bot -> IoT EWS
- Buka tab **Monitor IoT Virtual** terlebih dahulu di tab/jendela lain (atau aktifkan tombol **Aktifkan Audio Sirine Demo**).
- Buka tab **Simulasi & Bot Warga**, login menggunakan akun demo BPBD:
  - Username: `bpbd_lawu` | Password: `bpbdlawu2026`
- Pilih **Level III — Siaga**, lalu klik **Jalankan Simulasi**.
- Perhatikan perubahan instan secara *real-time*:
  1. Banner oranye mencolok **MODE SIMULASI / LATIHAN AKTIF** muncul di seluruh halaman (data resmi MAGMA tetap utuh).
  2. Di tab **Peta Evakuasi GIS**, zona KRB-III & KRB-II menyala merah/oranye, desa terdampak tersorot, dan pos lokal di dalam zona bahaya (*Balai Desa Gondosuli*, *Lapangan Telaga Sarangan*) otomatis ditandai **TIDAK AMAN**.
  3. Di tabel **Log Diseminasi Multi-Kanal**, pesan berlabel `[SIMULASI LATIHAN]` terkirim ke **MQTT**, **Telegram Bot**, dan **WhatsApp Webhook Adapter**.
  4. Di tab **Monitor IoT Virtual**, strobo LED ESP32 berkedip **ORANYE**, LCD 16x2 menampilkan `[SIM] SIAGA LEVEL`, dan sirine berbunyi pola `CONTINUOUS_PULSE`.
- Klik **Hentikan Simulasi** / **Reset** untuk mengembalikan sistem ke kondisi normal resmi MAGMA.

### 5. Edukasi Kebencanaan
- Buka tab **Edukasi Kebencanaan** untuk melihat panduan pra/saat erupsi, mencoba *checklist* **Tas Siaga Bencana** (tersimpan di `localStorage`), dan mengerjakan kuis kesiapsiagaan.
