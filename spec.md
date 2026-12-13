## 1. Spesifikasi Kebutuhan & Kepatuhan Regulasi (Compliance-First)

Sebelum menyusun kode, seluruh desain sistem dikunci agar lolos audit keamanan, lisensi, dan akurasi informasi PVMBG (bobot penilaian teknis 20% + keamanan 7%):

* **Arsitektur Proxy Server-Side & Manajemen Token:** Kredensial (`app_id` dan `secret_key`) serta `Bearer token` disimpan eksklusif di *environment variables* backend (`.env` wajib masuk `.gitignore`, dilengkapi `.env.example`). Endpoint `POST /data/api/login/stakeholder` dibatasi **1 kali per jam** (`429` jika berlebih) dan token berlaku hingga `expired_at`; backend harus menyimpannya di Redis/database hingga mendekati masa kedaluwarsa.


* **Rate Limiting & Caching:** Batas kuota API `/api/v2/**` adalah **60 request/menit** dan **5.000 request/hari** (reset pukul 07:00 WIB / 00:00 UTC), dengan larangan *polling* di bawah 3 detik. Sistem menerapkan *scheduled worker* berbasis *cache* (misalnya interval 60–120 detik untuk status dan 5–15 menit untuk VAR/Visual/Seismik) guna mencegah pemborosan kuota sekaligus menampilkan stempel waktu pembaruan terakhir (*last updated*).


* **Integritas Data & Mode Simulasi Terisolasi:** Status resmi Gunung Lawu (kode gunung api dari `/api/v2/volcano/list`) wajib ditampilkan apa adanya beserta teks rekomendasi asli dari PVMBG, sumber `"MAGMA Indonesia, PVMBG"`, waktu pembaruan, dan *disclaimer* eksplisit bahwa aplikasi bukan kanal peringatan resmi PVMBG. Mode simulasi skenario (Level I–III/IV) harus berjalan pada *state* memori/database terpisah (*sandbox simulation flag*) dengan label visual mencolok **"MODE SIMULASI / LATIHAN"** agar tidak pernah tercampur atau menimpa data resmi MAGMA.


* **Kepatuhan Open Source & Layanan Pihak Ketiga:** Seluruh *framework*, pustaka, dan basis data wajib berlisensi *open-source* dengan inventaris versi dan jenis lisensi terdokumentasi (hasil `npm audit` / `pip-audit` dilampirkan). Untuk kanal pesan instan, **Telegram Bot API** digunakan sebagai jalur utama tanpa hambatan lisensi komersial tertutup, sementara **WhatsApp** diintegrasikan melalui antarmuka abstraksi *webhook/adapter* (mendukung gateway *open-source* atau mode *sandbox* demonstrasi) agar memenuhi ketentuan layanan runtime pihak ketiga.



---

## 2. Arsitektur Sistem (End-to-End Architecture)

Sistem dirancang menggunakan pola **Event-Driven Geospatial Monolith** agar cepat dibangun dalam tenggat hackathon namun tangguh untuk skenario *real-time* maupun simulasi.

```
+-----------------------------------------------------------------------------------+
|                        EKSTERNAL: PVMBG MAGMA OPEN API v2                         |
|  - POST /data/api/login/stakeholder (Auth Token Manager)                          |
|  - GET /api/v2/volcano/list & /volcano/var/{code} (Status & Rekomendasi Lawu)     |
|  - GET /api/v2/volcano/ven/latest & /vona/latest (Kejadian Letusan & Abu)         |
|  - GET /api/v2/volcano/visual & /helicorder (CCTV & Seismogram)                   |
|  - GET /api/public/geohazard/my-location & /map-layer/wms (Spasial & WMS Layer)   |
+-----------------------------------------+-----------------------------------------+
                                          | HTTPS (Server-Side Poller + Cache)
                                          v
+-----------------------------------------------------------------------------------+
|                     BACKEND CORE & GEOSPATIAL ENGINE (FastAPI)                    |
|                                                                                   |
|  +------------------------+   +------------------------+   +-------------------+  |
|  |  MAGMA Sync Worker     |-->|  Redis Cache & State   |-->| Alert & Drill     |  |
|  |  (Scheduler + Rate     |   |  (Official State vs    |   | Orchestrator      |  |
|  |   Limit Guard)         |   |   Simulation State)    |   | (Diff & Rules)    |  |
|  +------------------------+   +------------------------+   +----+----+----+----+  |
|                                                                 |    |    |       |
|  +--------------------------------------------------------------+    |    |       |
|  |  PostGIS Spatial Matcher (ST_Intersects / ST_DWithin / Dijkstra)  |    |       |
|  |  - Mencocokkan Zona KRB Lawu -> Desa Karanganyar & Magetan        |    |       |
|  |  - Menghitung Rute Evakuasi Terdekat ke Titik Kumpul & Faskes     |    |       |
|  +-------------------------------------------------------------------+    |       |
+-----------------------+---------------------------+-----------------------+-------+
                        | REST / WebSocket          | HTTP Webhook          | MQTT
                        v                           v                       v
+-------------------------------+   +-------------------------------+   +-----------+
|   FRONTEND WEB & PETA GIS     |   |      BOT NOTIFIKASI WARGA     |   |  IOT EWS  |
|  - React + Leaflet + WMS      |   |  - Telegram Bot (telegraf/    |   |  DESA     |
|  - Peta KRB, Jalur Evakuasi,  |   |    python-telegram-bot)       |   |  - ESP32  |
|    Titik Kumpul, Faskes       |   |  - WhatsApp Adapter (Webhook) |   |  - Sirine |
|  - Panel Simulasi Level I-III |   |  - Subscribe per Desa/Dusun   |   |  - Strobo |
|  - Modul Edukasi Kebencanaan  |   |  - Cek Rute & Status Mandiri  |   |  - LCD    |
+-------------------------------+   +-------------------------------+   +-----------+

```

### Alur Kerja Inti (Core Data & Alert Flow)

1. **Sinkronisasi Terjadwal:** *Worker* menarik data status Gunung Lawu (`volcano/list`, `volcano/var/{code}`, `volcano/ven/latest`) dan menyimpannya ke PostgreSQL + Redis beserta `fetched_at`.


2. **Deteksi Perubahan Status (*State Diff*):** Sistem membandingkan level aktivitas terbaru (`1` Normal hingga `4` Awas) dengan *state* tersimpan terakhir.


3. **Pemetaan Dampak Spasial (*Spatial Matching*):** Ketika level berubah (atau saat admin desa/sekolah memicu **Mode Simulasi Level I–III**), PostGIS melakukan *spatial join* antara poligon Kawasan Rawan Bencana (KRB I, II, III) / radius bahaya terhadap batas poligon desa di Kabupaten Karanganyar dan Kabupaten Magetan, sekaligus memetakan jalur evakuasi aktif, titik kumpul aman (di luar zona terdampak level tersebut), dan fasilitas kritis (Puskesmas/RSUD, posko BPBD, sekolah).
4. **Diseminasi Multi-Kanal:**
* **Web GIS:** Memperbarui peta interaktif secara *real-time* (overlay WMS PVMBG + GeoJSON jalur evakuasi & titik kumpul).


* **Bot Warga (Telegram & WhatsApp Adapter):** Mengirim pesan terstruktur dalam bahasa yang mudah dipahami warga desa terdaftar sesuai tingkat kerawanan desanya, lengkap dengan tautan langsung ke peta rute evakuasi.
* **Perangkat IoT Desa:** Mempublikasikan *payload* JSON melalui broker MQTT (topik `siagalawu/desa/{kode_desa}/alert`) untuk menyalakan pola bunyi sirine, lampu strobo warna level, dan teks berjalan pada layar LCD posko desa/sekolah.



---

## 3. Entity Relationship Diagram (ERD)

Struktur basis data menggunakan **PostgreSQL 16 + PostGIS 3.4** untuk mendukung kueri geometri spasial (`POLYGON`, `LINESTRING`, `POINT`) secara *native*.

```
+---------------------------+       +-----------------------------------+
|      volcano_status       |       |           hazard_zones            |
+---------------------------+       +-----------------------------------+
| PK id (UUID)              |       | PK id (UUID)                      |
|    volcano_code (VARCHAR) |       |    zone_code (VARCHAR: KRB-I/II/III)|
|    volcano_name (VARCHAR) |       |    min_alert_level (INT: 1..4)    |
|    activity_level (INT)   |       |    description (TEXT)             |
|    status_label (VARCHAR) |       |    source_type (MAGMA_WMS/LOCAL)  |
|    var_noticenumber (STR) |       |    geom (GEOMETRY: MultiPolygon)  |
|    visual_summary (TEXT)  |       +-----------------+-----------------+
|    seismic_summary (TEXT) |                         | Spatial Intersect
|    recommendation (TEXT)  |                         v
|    is_simulation (BOOL)   |       +-----------------------------------+
|    source_updated_at (TS) |       |             villages              |
|    fetched_at (TS)        |       +-----------------------------------+
+-------------+-------------+       | PK id (UUID)                      |
              |                     |    bps_code (VARCHAR, UNIQUE)     |
              | 1:N                 |    name (VARCHAR)                 |
              v                     |    district (VARCHAR)             |
+---------------------------+       |    regency (Karanganyar/Magetan)  |
|       alert_events        |       |    province (Jateng/Jatim)        |
+---------------------------+       |    population_est (INT)           |
| PK id (UUID)              |       |    geom (GEOMETRY: MultiPolygon)  |
| FK volcano_status_id      |       +---+-------------+-------------+---+
|    trigger_type (AUTO/SIM)|           | 1:N         | 1:N         | 1:N
|    prev_level (INT)       |           v             v             v
|    new_level (INT)        |   +---------------+ +---------------+ +-------------------+
|    scenario_title (STR)   |   |  subscribers  | |  iot_devices  | | evacuation_routes |
|    created_by (UUID/NULL) |   +---------------+ +---------------+ +-------------------+
|    created_at (TS)        |   | PK id (UUID)  | | PK id (UUID)  | | PK id (UUID)      |
+-------------+-------------+   | FK village_id | | FK village_id | | FK village_id     |
              |                 |    platform   | |    device_uid | |    route_name     |
              | 1:N             |    (TG/WA)    | |    location   | |    safe_for_level |
              v                 |    chat_id    | |    (POINT)    | |    distance_km    |
+---------------------------+   |    full_name  | |    status     | |    geom           |
|     dispatch_logs         |   |    is_active  | |    last_seen  | |    (LineString)   |
+---------------------------+   +---------------+ +---------------+ +---------+---------+
| PK id (UUID)              |                                                 | N:1
| FK alert_event_id         |       +-----------------------------------+     |
|    channel (TG/WA/MQTT)   |       |     assembly_and_facilities       |<----+
|    target_identifier      |       +-----------------------------------+
|    payload_sent (TEXT)    |       | PK id (UUID)                      |
|    delivery_status (ENUM) |       | FK village_id (NULLABLE)          |
|    sent_at (TS)           |       |    name (VARCHAR)                 |
+---------------------------+       |    type (TITIK_KUMPUL/PUSKESMAS/  |
                                    |          RSUD/POSKO/SEKOLAH)      |
                                    |    capacity (INT)                 |
                                    |    is_safe_zone (BOOL)            |
                                    |    geom (GEOMETRY: Point)         |
                                    +-----------------------------------+

+---------------------------+       +-----------------------------------+
|      admin_users          |       |       education_modules           |
+---------------------------+       +-----------------------------------+
| PK id (UUID)              |       | PK id (UUID)                      |
|    username (VARCHAR)     |       |    title (VARCHAR)                |
|    password_hash (STR)    |       |    target_level (INT: 1..3)       |
|    role (PEMDES/SEKOLAH/  |       |    category (MITIGASI/TAS_SIAGA/  |
|          BPBD/SUPERADMIN) |       |              SIMULASI_SEKOLAH)    |
| FK village_id (NULLABLE)  |       |    content_md (TEXT)              |
+---------------------------+       |    checklist_json (JSONB)         |
                                    +-----------------------------------+

```

---

## 4. Tech Stack (100% Open Source & Terverifikasi)

Seluruh komponen dipilih dari ekosistem *open-source* dengan lisensi permisif (MIT, Apache 2.0, PostgreSQL, BSD) agar mematuhi Pasal 10 Ketentuan Teknis & Keamanan:

| Lapisan Sistem | Teknologi / Pustaka | Lisensi | Alasan Pemilihan |
| --- | --- | --- | --- |
| **Backend API & Worker** | **Python 3.12 + FastAPI + APScheduler** | MIT | Ringan, validasi skema ketat (Pydantic), dukungan *async* untuk *polling* API MAGMA dan *dispatch* bot/MQTT secara paralel. |
| **Database & Spasial** | **PostgreSQL 16 + PostGIS 3.4** | PostgreSQL / GPL-2.0 | Standar industri untuk penyimpanan data relasional sekaligus kueri spasial desa, poligon KRB, titik kumpul, dan jalur evakuasi. |
| **Cache & Rate Guard** | **Redis 7** | BSD-3-Clause | Menyimpan Bearer Token MAGMA, *cache* respons API agar mematuhi batas 60 req/menit, dan state simulasi aktif.

 |
| **Frontend Web & GIS** | **React 18 + Vite + Tailwind CSS + Leaflet (`react-leaflet`)** | MIT / BSD-2-Clause | Leaflet mendukung langsung `L.tileLayer.wms` untuk proxy GeoServer PVMBG (`version: 1.1.1`, `tiled: true`) serta overlay GeoJSON & OpenStreetMap.

 |
| **Bot Notifikasi** | **`python-telegram-bot` + Webhook Adapter WhatsApp** | LGPL-3.0 / MIT | Integrasi instan untuk warga desa (registrasi desa via `/daftar`) dan pengiriman kartu peringatan evakuasi. |
| **IoT Broker & Firmware** | **Eclipse Mosquitto (MQTT) + ESP32 (MicroPython / Arduino C++)** | EPL-2.0 / MIT | Protokol ringan latensi rendah untuk mengendalikan buzzer/sirine, LED strobo, dan LCD I2C 16x2 di balai desa atau sekolah; dilengkapi simulator virtual berbasis web/CLI untuk demonstrasi juri. |
| **Kontainerisasi & Proxy** | **Docker + Docker Compose + Nginx + Let's Encrypt** | Apache 2.0 / BSD | Menjamin kemudahan reproduksi instalasi oleh dewan juri dan mengamankan seluruh trafik dengan HTTPS.

 |

---

## 5. Rincian Fitur Utama & Kontrak Integrasi API MAGMA

### A. Modul Sinkronisasi MAGMA Indonesia (Backend)

1. **Token Lifecycle Manager:** Memanggil `POST [https://vsi.esdm.go.id/data/api/login/stakeholder](https://vsi.esdm.go.id/data/api/login/stakeholder)` maksimal 1x per jam saat token belum ada atau mendekati `expired_at`, menyimpan `token` di Redis.


2. **Pemantauan Status Gunung Lawu:**
* Mengambil kode gunung api Lawu dari `GET /api/v2/volcano/list` (`ga_code`, `ga_status`, `ga_lat_gapi`, `ga_lon_gapi`).


* Mengambil laporan aktivitas berkala terbaru melalui `GET /api/v2/volcano/var/{code}` untuk mendapatkan rekomendasi resmi PVMBG, ringkasan visual, dan kegempaan.


* Mengambil data kejadian letusan terkini (`GET /api/v2/volcano/ven/latest`) dan citra CCTV/Seismik (`GET /api/v2/volcano/visual?volcano_code={code}` dan `/api/v2/volcano/helicorder?volcano_code={code}`).




3. **Geospatial & WMS Integration:**
* Menggunakan `GET /api/public/geohazard/my-location?lat={lat}&lng={lng}` untuk mengecek status kerawanan koordinat titik kumpul, sekolah, atau lokasi pengguna secara *real-time* (memperhatikan field `volcano` KRB 1–3 dan `volcano_advisory` beserta *disclaimer* delimitasinya).


* Memuat layer WMS PVMBG via `GET /api/public/geohazard/map-layer/wms` pada Leaflet bila tersedia layer untuk wilayah Lawu/Jawa Tengah/Jawa Timur, dipadukan dengan poligon KRB lokal terverifikasi.





### B. Modul Peta Evakuasi Spasial (Karanganyar & Magetan)

* **Cakupan Lintas Provinsi:** Menampilkan batas administratif desa-desa lereng Lawu di sisi barat (Kab. Karanganyar: Kec. Tawangmangu, Ngargoyoso, Jenawi, Karangpandan, Matesih, Jatiyoso) dan sisi timur (Kab. Magetan: Kec. Plaosan, Panekan, Poncol, Sidorejo).
* **Filter Otomatis Berbasis Level:**
* **Level I (Normal):** Menampilkan seluruh desa, jalur pendakian/wisata, fasilitas kesehatan, dan titik kumpul sebagai informasi kesiapsiagaan.
* **Level II (Waspada):** Menyorot zona larangan radius kawah/KRB III, menandai desa berisiko awal, dan mengaktifkan jalur evakuasi prioritas.
* **Level III (Siaga) & Level IV (Awas):** Menyorot zona merah (KRB III & II), menyembunyikan/menandai titik kumpul yang masuk zona bahaya sebagai **"TIDAK AMAN"**, serta mengarahkan rute evakuasi terpendek menuju titik kumpul aman dan RSUD/Puskesmas rujukan.


* **Panel Atribusi Wajib:** Setiap tampilan peta dan kartu status menampilkan sumber `"MAGMA Indonesia, PVMBG"`, waktu pembaruan data, teks rekomendasi asli PVMBG tanpa modifikasi, dan keterangan bukan kanal resmi PVMBG.



### C. Modul Bot Peringatan Dini (WhatsApp / Telegram)

* **Alur Warga:**
1. Warga mengirim `/start` -> memilih Kabupaten (**Karanganyar** atau **Magetan**) -> memilih Kecamatan -> memilih Desa.
2. Warga dapat memeriksa status terkini kapan saja lewat perintah `/status`, `/rute` (mengirim lokasi GPS *share location* lalu bot membalas jarak & tautan Google Maps/OSM ke titik kumpul aman terdekat), dan `/edukasi`.


* **Alur Broadcast Otomatis & Simulasi:**
* Saat status naik atau mode simulasi dijalankan, bot mengirim pesan ringkas berisi: **[PERINGATAN / SIMULASI]**, Nama Gunung & Status Baru, Status Kerawanan Desa Warga, Langkah Tindakan Segera (dari rekomendasi PVMBG), serta Nama & Koordinat Titik Kumpul Aman.



### D. Modul Perangkat Peringatan IoT Desa & Sekolah

* **Payload MQTT Standar (`siagalawu/alert/broadcast`):**
```json
{
  "event_id": "uuid-v4",
  "mode": "OFFICIAL | SIMULATION",
  "volcano": "Gunung Lawu",
  "level": 3,
  "status": "Level III (Siaga)",
  "target_regencies": ["Karanganyar", "Magetan"],
  "siren_pattern": "CONTINUOUS_PULSE",
  "led_color": "ORANGE",
  "lcd_line1": "SIAGA LEVEL III",
  "lcd_line2": "EVAKUASI KE POSKO",
  "timestamp_wib": "2026-12-13T11:30:00+07:00"
}

```


* **Dual-Mode Hardware + Virtual Simulator:** Selain sketsa firmware ESP32 fisik (sirine buzzer, LED RGB/strobo, LCD 16x2), dashboard web menyertakan **Panel Simulator Perangkat IoT Virtual** yang berlangganan topik MQTT yang sama melalui WebSocket sehingga juri dapat melihat perangkat IoT menyala dan berbunyi secara langsung saat demo daring.

### E. Modul Simulasi Skenario & Edukasi Kebencanaan

* **Simulasi Skenario (Level I–III):** Admin pemerintah desa atau sekolah dapat login, memilih desa/sekolah, memilih skenario latihan (misalnya *Simulasi Erupsi Freatik & Hujan Abu Level II* atau *Peningkatan Aktivitas ke Level III Siaga*), lalu menekan **"Jalankan Simulasi"**. Sistem otomatis mengubah peta wilayah tersebut ke mode simulasi, mengirim pesan bertanda `[SIMULASI LATIHAN]` ke grup/warga peserta latihan, dan membunyikan perangkat IoT sekolah/balai desa.
* **Edukasi Kebencanaan Interaktif:** Panduan tindakan sebelum, saat, dan sesudah erupsi gunung api, daftar isi Tas Siaga Bencana interaktif (*checklist* tersimpan di *localStorage*), serta kuis singkat kesiapsiagaan siswa sekolah lereng Lawu.

---

## 6. Deployment Strategy & Keamanan Produksi

1. **Topologi Server:** Single VPS Linux (Ubuntu 24.04 LTS, min. 2 vCPU / 4 GB RAM) menjalankan **Docker Compose** dengan jaringan internal terisolasi (*bridge network*) sehingga PostgreSQL dan Redis tidak terekspos ke internet publik.
2. **Reverse Proxy & SSL/TLS:** **Nginx** bertindak sebagai *reverse proxy* pada port `443` dengan sertifikat **HTTPS** aktif (syarat wajib ketentuan keamanan hackathon), meneruskan:


* `/` -> Static build React SPA
* `/api/` -> Backend FastAPI
* `/mqtt` -> WebSocket proxy ke Mosquitto (untuk simulator IoT web)


3. **Hardening & Audit:**
* Rate limiting pada endpoint publik aplikasi menggunakan `slowapi` / Nginx `limit_req`.
* Validasi input ketat menggunakan Pydantic untuk seluruh endpoint administrasi dan simulasi, serta autentikasi JWT untuk login admin desa/sekolah.


* Pemindaian kerentanan dependensi (`pip-audit` untuk Python dan `npm audit` untuk React) dijalankan sebelum rilis dan dilampirkan pada dokumentasi.





---

## 7. Actionable To-Do List From Scratch (Roadmap Eksekusi)

### Fase 1: Fondasi, Repositori & Data Spasial

* [ ] Inisialisasi struktur monorepo (`backend/`, `frontend/`, `iot-firmware/`, `docs/`), buat `.gitignore` dan `.env.example` (pastikan nol kredensial di riwayat Git).


* [ ] Setup `docker-compose.yml` untuk PostgreSQL + PostGIS, Redis, dan Eclipse Mosquitto.
* [ ] Kumpulkan dan bersihkan dataset geospasial lereng Lawu: batas poligon desa di Kab. Karanganyar & Kab. Magetan (format GeoJSON), koordinat titik kumpul (lapangan/balai desa aman), fasilitas kritis (Puskesmas/RSUD/sekolah), dan jalur jalan utama evakuasi.
* [ ] Buat skema migrasi database (Alembic / SQL init) dan *seeder* data spasial desa Karanganyar–Magetan serta modul edukasi kebencanaan.

### Fase 2: Backend Core & Integrasi API MAGMA

* [ ] Implementasikan `MagmaApiClient` di Python dengan manajemen *Bearer token* ter-cache di Redis (login max 1x/jam) dan *rate-limit guard* (<60 req/menit).


* [ ] Verifikasi kode gunung api Gunung Lawu dari endpoint `GET /api/v2/volcano/list` dan uji pengambilan VAR (`GET /api/v2/volcano/var/{code}`), visual CCTV, serta titik lokasi (`GET /api/public/geohazard/my-location`).


* [ ] Bangun `SpatialImpactService` dengan PostGIS (`ST_Intersects` dan `ST_Distance`) untuk menghitung desa terdampak dan titik kumpul aman terdekat berdasarkan level aktivitas (`1`–`4`).
* [ ] Bangun REST API untuk frontend (`/api/status/lawu`, `/api/map/layers`, `/api/evacuation/nearest`, `/api/simulation/trigger`, `/api/education`).

### Fase 3: Bot Peringatan & Integrasi IoT

* [ ] Bangun bot Telegram (`python-telegram-bot`) dengan alur pendaftaran desa warga (`/start`), cek status (`/status`), cek rute via lokasi (`/rute`), dan fungsi *broadcast* massal berbasis desa terdampak.
* [ ] Siapkan abstraksi *notification dispatcher* agar mendukung WhatsApp Webhook Adapter secara modular.
* [ ] Tulis firmware ESP32 (`iot-firmware/siaga_lawu_node.ino`) yang berlangganan broker MQTT untuk menggerakkan sirine, LED indikator level, dan layar LCD.
* [ ] Implementasikan penerbitan pesan MQTT dari backend saat terjadi perubahan status resmi maupun pemicuan mode simulasi.

### Fase 4: Frontend Web GIS, Simulasi & Edukasi

* [ ] Bangun antarmuka peta utama berbasis Leaflet dengan base map OpenStreetMap, overlay WMS PVMBG, poligon KRB & desa Karanganyar–Magetan, penanda titik kumpul & faskes, serta garis jalur evakuasi.


* [ ] Tambahkan fitur **"Cari Rute Evakuasi Saya"** (berbasis GPS browser atau klik titik lokasi di peta) yang menampilkan jarak dan arah ke titik kumpul aman terdekat.
* [ ] Bangun **Dashboard Simulasi Skenario (Level I–III)** untuk admin desa/sekolah lengkap dengan *banner* indikator simulasi yang jelas dan widget **Virtual IoT Device Monitor** (tersambung via MQTT WebSocket).
* [ ] Bangun halaman **Edukasi Kebencanaan** (panduan tanggap darurat, *checklist* Tas Siaga Bencana interaktif, dan kuis kesiapsiagaan).
* [ ] Pastikan setiap komponen status dan peta menampilkan atribusi wajib: `"MAGMA Indonesia, PVMBG"`, waktu pembaruan terakhir, teks rekomendasi asli PVMBG, dan *disclaimer* non-kanal resmi.



### Fase 5: Deployment, Keamanan & Paket Pengumpulan

* [ ] Deploy aplikasi ke server HTTPS publik dan uji skenario *end-to-end* (perubahan status -> peta update -> notifikasi bot masuk -> indikator IoT menyala).


* [ ] Jalankan `pip-audit` dan `npm audit`, perbaiki kerentanan kritis, dan simpan laporan audit serta daftar lengkap komponen *open-source* (nama, versi, sumber, lisensi) ke `docs/DEPENDENCIES_AND_SECURITY.md`.


* [ ] Susun `README.md` komprehensif (deskripsi, arsitektur, pemanfaatan API MAGMA, penggunaan asisten AI jika ada, dan petunjuk instalasi lokal/Docker) serta rekam video demonstrasi singkat seluruh alur fitur.
