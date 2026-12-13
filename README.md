# SimpulWarga • SiagaLawu — Platform Peringatan Dini, Evakuasi Spasial, & Ketangguhan Desa Lereng Gunung Lawu

Dikembangkan oleh **Tim Semar Muda (Universitas Sebelas Maret)** untuk **MAGMA API Hackathon 2026** (PVMBG – Badan Geologi – Kementerian ESDM).

---

## 1. Deskripsi Aplikasi
**SimpulWarga • SiagaLawu** adalah platform ketangguhan bencana geologi (*Geological Disaster Resilience*) lintas provinsi untuk masyarakat dan sekolah di lereng Gunung Lawu — mencakup sisi barat (**Kabupaten Karanganyar**, Jawa Tengah) dan sisi timur (**Kabupaten Magetan**, Jawa Timur). Sistem mengintegrasikan data resmi **MAGMA Open API v2** secara *real-time* melalui proxy server-side yang patuh batas kuota, analisis dampak spasial berbasis **PostgreSQL + PostGIS**, peta interaktif **React + Leaflet + WMS PVMBG**, **Bot Warga (Telegram & WhatsApp Webhook Adapter)**, serta perangkat keras/virtual **IoT Early Warning System (ESP32 + MQTT)** dengan **Mode Simulasi Latihan Terisolasi**.

## 2. Permasalahan yang Diselesaikan
1. **Kesenjangan informasi lintas wilayah administratif:** Lereng Gunung Lawu berada di dua provinsi (Jawa Tengah & Jawa Timur) dan dua kabupaten (Karanganyar & Magetan) dengan koordinasi evakuasi yang membutuhkan satu peta rujukan terpadu.
2. **Kebutuhan rute evakuasi dinamis berbasis level bahaya:** Titik kumpul lokal di dekat lereng dapat berubah status menjadi **TIDAK AMAN** apabila berada di dalam zona bahaya aktif pada Level III/IV.
3. **Kesiapsiagaan desa dan sekolah (SPAB):** Pemerintah desa dan sekolah memerlukan sarana simulasi latihan evakuasi yang realistis (peta, notifikasi bot warga, dan sirine posko IoT) tanpa mencemari atau memodifikasi data resmi PVMBG.

## 3. Fitur Utama & Cara Kerja
- **Pemantauan Resmi MAGMA Indonesia (Server-Side Proxy & Cache):**
  - *Worker* terjadwal (APScheduler) menyinkronkan data dari `/api/v2/volcano/list`, `/api/v2/volcano/var`, `/api/v2/volcano/ven/latest`, `/api/v2/volcano/vona/latest`, `/api/v2/volcano/visual`, `/api/v2/volcano/helicorder`, `/api/v2/ground-movement/latest`, `/api/v2/earthquake-tsunami/latest`, dan `/api/public/geohazard/my-location`.
  - Bearer token disimpan eksklusif di Redis dengan pembatasan login maksimal **1 kali/jam** dan *rate-limit guard* di bawah 60 req/menit & 5.000 req/hari.
  - Seluruh tampilan menampilkan status dan teks rekomendasi asli PVMBG tanpa modifikasi, atribusi `"MAGMA Indonesia, PVMBG"`, stempel waktu pembaruan, serta *disclaimer* non-kanal resmi.
- **Peta Evakuasi Spasial GIS (Karanganyar & Magetan):**
  - Visualisasi batas 14 desa lereng Lawu, poligon KRB I–III, jalur evakuasi, fasilitas kesehatan (Puskesmas/RSUD), posko BPBD, dan overlay WMS PVMBG.
  - Fitur **"Cari Rute Evakuasi Saya"** memanfaatkan `ST_Intersects` & `ST_DistanceSphere` di PostGIS sekaligus pengecekan `/api/public/geohazard/my-location` untuk merekomendasikan titik kumpul aman terdekat beserta tautan Google Maps & OpenStreetMap.
- **Mode Simulasi Skenario Terisolasi (JWT Protected):**
  - Admin BPBD, Pemdes, atau Sekolah yang terautentikasi JWT dapat memicu skenario latihan Level I–IV dengan penanda mencolok **`MODE SIMULASI / LATIHAN AKTIF`** tanpa mengubah *state* resmi MAGMA.
- **Bot Peringatan Warga (Telegram & WhatsApp Adapter):**
  - Mendukung pendaftaran desa (`/start`), pengecekan status (`/status`), pencarian rute lewat koordinat GPS (`/rute`), serta *broadcast* terstruktur per desa terdampak.
- **Perangkat IoT EWS Desa & Sekolah (ESP32 + Virtual Monitor):**
  - Mempublikasikan payload JSON ke broker **Eclipse Mosquitto** (`siagalawu/alert/broadcast` & `siagalawu/desa/{bps_code}/alert`) untuk menyalakan LED strobo, pola sirine buzzer, dan teks LCD 16x2 secara serentak pada perangkat fisik ESP32 maupun **Monitor IoT Virtual** berbasis MQTT WebSocket di web.
- **Edukasi Kebencanaan Interaktif:**
  - Panduan pra/saat/pasca erupsi, *checklist* **Tas Siaga Bencana** (`localStorage`), dan kuis kesiapsiagaan siswa & warga.

## 4. Pemanfaatan API MAGMA Indonesia
| Endpoint MAGMA | Fungsi dalam Aplikasi | Mekanisme Cache & Kepatuhan |
| --- | --- | --- |
| `POST /data/api/login/stakeholder` | Mengambil Bearer token server-side dari `APP_ID` & `SECRET_KEY` | Token di-cache di Redis; lock keras maksimal 1x login/jam |
| `GET /api/v2/volcano/list` & `/volcano/var` | Status resmi gunung api & rekomendasi asli PVMBG (Lawu + gunung api aktif Jateng/DIY/Jatim) | Scheduler 90s–300s + Redis cache + stempel `fetched_at` |
| `GET /api/v2/volcano/ven/latest` & `/vona/latest` | Kejadian letusan terkini & peringatan abu penerbangan (VONA) | Redis cache 180s |
| `GET /api/v2/volcano/visual` & `/helicorder` | Citra CCTV & drum seismogram gunung api | Redis cache 300s |
| `GET /api/v2/ground-movement/latest` & `/earthquake-tsunami/latest` | Analisis gerakan tanah (longsor) & gempa bumi | Redis cache 180s–300s |
| `GET /api/public/geohazard/my-location` | Pengecekan kerawanan titik koordinat (gerakan tanah, gempa bumi, KRB) | Proxy backend + cache 300s |
| `GET /api/public/geohazard/map-layer/wms` & `/layers` | Overlay tile WMS PVMBG (`version=1.1.1`, `tiled=true`) di peta Leaflet | Langsung oleh Leaflet WMS layer |

## 5. Teknologi yang Digunakan (100% Open Source)
- **Backend:** Python 3.12, FastAPI, APScheduler, SQLAlchemy, GeoAlchemy2, Shapely, HTTPX, PyJWT, bcrypt, SlowAPI.
- **Database & Cache:** PostgreSQL 16 + PostGIS 3.4, Redis 7.
- **Frontend Web GIS:** React 18, Vite, Tailwind CSS, Leaflet (`react-leaflet`), `mqtt.js`, `lucide-react`.
- **Bot & IoT:** `python-telegram-bot`, Webhook Adapter WhatsApp, Eclipse Mosquitto 2 (MQTT + WebSocket), Firmware ESP32 (Arduino C++ + `PubSubClient` + `ArduinoJson` + `LiquidCrystal_I2C`).
- **Infrastruktur & Keamanan:** Docker, Docker Compose, Nginx Reverse Proxy (HTTPS/TLS).

Daftar lengkap nama, versi, sumber, lisensi, serta hasil pemindaian `pip-audit` dan `npm audit` tersedia di [docs/DEPENDENCIES_AND_SECURITY.md](docs/DEPENDENCIES_AND_SECURITY.md). Dokumentasi penggunaan asisten AI tersedia di [docs/AI_USAGE.md](docs/AI_USAGE.md).

## 6. Petunjuk Instalasi & Pengujian Lokal (Docker Compose)

### Prasyarat
- Docker & Docker Compose v2
- Kredensial `APP_ID` dan `SECRET_KEY` resmi MAGMA Open API v2

### Langkah Menjalankan
1. Salin template konfigurasi dan isi kredensial pada `.env`:
   ```bash
   cp .env.example .env
   # Isi APP_ID, SECRET_KEY, POSTGRES_PASSWORD, dan JWT_SECRET di .env
   ```
2. Bangkitkan sertifikat TLS lokal untuk Nginx HTTPS:
   ```bash
   ./nginx/generate-certs.sh
   ```
3. Bangun dan jalankan seluruh kontainer:
   ```bash
   docker compose up -d --build
   ```
4. Akses aplikasi:
   - **Web GIS & Dashboard (HTTPS):** `https://localhost`
   - **API Docs (FastAPI OpenAPI):** `http://localhost:8000/docs`
   - **MQTT Broker / WebSocket:** `localhost:1883` / `ws://localhost:9001`

### Menjalankan Pengujian Otomatis
```bash
docker exec simpulwarga-backend pytest -v
```

### Panduan Demonstrasi
Lihat [docs/DEMO_GUIDE.md](docs/DEMO_GUIDE.md) untuk skenario demonstrasi *end-to-end* lengkap beserta akun demo pengujian juri.
