# Dokumentasi Penggunaan Asisten Kecerdasan Artifisial (AI)

Sesuai Pasal 9 *Ketentuan Teknis dan Keamanan MAGMA API Hackathon 2026*, berikut adalah rincian penggunaan asisten AI dalam pengembangan proyek **SimpulWarga / SiagaLawu**:

| Komponen / Asisten AI | Kegunaan dalam Pengembangan | Tanggung Jawab Tim |
| --- | --- | --- |
| **Antigravity (AI Coding Assistant)** | Membantu penyusunan arsitektur *monorepo*, penulisan *boilerplate* backend FastAPI + PostGIS, pembuatan skema kueri spasial, penyusunan komponen React + Leaflet GIS, penyusunan skrip pengujian *compliance*, serta penyusunan dokumentasi teknis. | Seluruh kode sumber, logika bisnis, kepatuhan keamanan (`.env`, JWT, *rate-limit guard*), keakuratan data MAGMA PVMBG, dan verifikasi lisensi telah ditinjau, diuji, dan diverifikasi sepenuhnya oleh anggota Tim Semar Muda. |

## Prinsip Kepatuhan AI
- Tidak ada kredensial (`APP_ID`, `SECRET_KEY`, `Bearer token`) yang disematkan di *source code* atau riwayat Git.
- Seluruh dependensi yang disarankan diverifikasi berlisensi *open-source* permisif (MIT, BSD, Apache 2.0, LGPL-3.0, PostgreSQL, EPL-2.0) dan dipindai dengan `pip-audit` serta `npm audit`.
- Tidak ada rekayasa data resmi: status Gunung Lawu dan rekomendasi PVMBG ditampilkan apa adanya dari MAGMA Open API v2.
