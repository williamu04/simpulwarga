# Inventaris Komponen Open-Source, Lisensi, dan Audit Keamanan

Dokumen ini memenuhi ketentuan Pasal 6.5, Pasal 7, dan Pasal 10 *Peraturan dan Ketentuan / Ketentuan Teknis dan Keamanan MAGMA API Hackathon 2026*.

---

## 1. Daftar Komponen Perangkat Lunak & Lisensi

### A. Infrastruktur & Basis Data
| Komponen | Versi | Sumber | Jenis Lisensi |
| --- | --- | --- | --- |
| PostgreSQL | 16 (`postgis/postgis:16-3.4`) | https://www.postgresql.org | PostgreSQL License |
| PostGIS | 3.4 | https://postgis.net | GPL-2.0 |
| Redis | 7 (`redis:7-alpine`) | https://redis.io | BSD-3-Clause / RSALv2 / SSPLv1 (Alpine OSS image) |
| Eclipse Mosquitto | 2 (`eclipse-mosquitto:2`) | https://mosquitto.org | EPL-2.0 / EDL-1.0 |
| Nginx | 1.27 (`nginx:1.27-alpine`) | https://nginx.org | 2-Clause BSD |
| Python | 3.12 (`python:3.12-slim`) | https://www.python.org | PSF License |
| Node.js (Build-time) | 20 (`node:20-alpine`) | https://nodejs.org | MIT |

### B. Backend Python (`backend/requirements.txt`)
| Paket | Versi | Sumber (PyPI) | Jenis Lisensi |
| --- | --- | --- | --- |
| `fastapi` | 0.168.0 | https://pypi.org/project/fastapi | MIT |
| `starlette` | 1.10.0 | https://pypi.org/project/starlette | BSD-3-Clause |
| `uvicorn[standard]` | 0.34.0 | https://pypi.org/project/uvicorn | BSD-3-Clause |
| `pydantic` | 2.10.4 | https://pypi.org/project/pydantic | MIT |
| `pydantic-settings` | 2.7.1 | https://pypi.org/project/pydantic-settings | MIT |
| `sqlalchemy` | 2.0.36 | https://pypi.org/project/sqlalchemy | MIT |
| `geoalchemy2` | 0.17.0 | https://pypi.org/project/geoalchemy2 | MIT |
| `asyncpg` | 0.30.0 | https://pypi.org/project/asyncpg | Apache-2.0 |
| `psycopg[binary]` | 3.2.3 | https://pypi.org/project/psycopg | LGPL-3.0 |
| `shapely` | 2.0.6 | https://pypi.org/project/shapely | BSD-3-Clause |
| `redis` | 5.2.1 | https://pypi.org/project/redis | MIT |
| `httpx` | 0.28.1 | https://pypi.org/project/httpx | BSD-3-Clause |
| `apscheduler` | 3.11.0 | https://pypi.org/project/apscheduler | MIT |
| `paho-mqtt` | 2.1.0 | https://pypi.org/project/paho-mqtt | EPL-2.0 / EDL-1.0 |
| `python-telegram-bot` | 21.10 | https://pypi.org/project/python-telegram-bot | LGPL-3.0 |
| `pyjwt` | 2.15.1 | https://pypi.org/project/PyJWT | MIT |
| `bcrypt` | 4.2.1 | https://pypi.org/project/bcrypt | Apache-2.0 |
| `slowapi` | 0.1.9 | https://pypi.org/project/slowapi | MIT |
| `pytest` | 9.2.0 | https://pypi.org/project/pytest | MIT |
| `pytest-asyncio` | 1.5.0 | https://pypi.org/project/pytest-asyncio | Apache-2.0 |

### C. Frontend Web GIS (`frontend/package.json`)
| Paket | Versi | Sumber (npm) | Jenis Lisensi |
| --- | --- | --- | --- |
| `react` | ^18.3.1 | https://www.npmjs.com/package/react | MIT |
| `react-dom` | ^18.3.1 | https://www.npmjs.com/package/react-dom | MIT |
| `leaflet` | ^1.9.4 | https://www.npmjs.com/package/leaflet | BSD-2-Clause |
| `react-leaflet` | ^4.2.1 | https://www.npmjs.com/package/react-leaflet | MIT |
| `mqtt` | ^5.10.3 | https://www.npmjs.com/package/mqtt | MIT |
| `lucide-react` | ^0.468.0 | https://www.npmjs.com/package/lucide-react | ISC |
| `vite` | ^7.3.8 | https://www.npmjs.com/package/vite | MIT |
| `@vitejs/plugin-react` | ^4.7.0 | https://www.npmjs.com/package/@vitejs/plugin-react | MIT |
| `tailwindcss` | ^3.4.16 | https://www.npmjs.com/package/tailwindcss | MIT |
| `postcss` | ^8.4.49 | https://www.npmjs.com/package/postcss | MIT |
| `autoprefixer` | ^10.4.20 | https://www.npmjs.com/package/autoprefixer | MIT |

### D. Firmware IoT ESP32 (`iot-firmware/siaga_lawu_node.ino`)
| Komponen | Sumber | Jenis Lisensi |
| --- | --- | --- |
| Arduino-ESP32 (`WiFi.h`, `Wire.h`) | https://github.com/espressif/arduino-esp32 | LGPL-2.1 |
| `PubSubClient` | https://github.com/knolleary/pubsubclient | MIT |
| `ArduinoJson` | https://github.com/bblanchon/ArduinoJson | MIT |
| `LiquidCrystal_I2C` | https://github.com/johnrickman/LiquidCrystal_I2C | Public Domain / MIT |

### E. Dataset & API Eksternal
| Sumber Data | Keterangan & Atribusi |
| --- | --- |
| **MAGMA Open API v2 (PVMBG)** | Data resmi status gunung api, VAR, VEN, VONA, Visual CCTV, Helicorder, Gerakan Tanah, Gempa Bumi, dan Geohazard Location Awareness/WMS (`MAGMA Indonesia, PVMBG`). |
| **OpenStreetMap Tile Layer** | Peta dasar interaktif Leaflet (`© OpenStreetMap contributors`, ODbL). |
| **Dataset Spasial Lokal Lereng Lawu** | Poligon 14 desa Karanganyar & Magetan, zona KRB I–III, titik kumpul, faskes, dan jalur evakuasi untuk simulasi & pemetaan evakuasi (`backend/app/db/seed.py`). |

---

## 2. Checklist Keamanan Hasil Karya (Pasal 7)
- [x] `APP_ID`, `SECRET_KEY`, `JWT_SECRET`, dan *Bearer token* hanya disimpan di `.env` & Redis server-side (`.env` masuk `.gitignore`, dilengkapi `.env.example`, nol kredensial di riwayat Git).
- [x] Seluruh panggilan API MAGMA v2 diproksi melalui backend FastAPI (zero secret di browser/frontend).
- [x] Reverse proxy **Nginx** melayani **HTTPS (TLS 1.2/1.3)** pada port `443` dan mengarahkan HTTP port `80` ke HTTPS.
- [x] Autentikasi **JWT + bcrypt** wajib untuk seluruh fungsi administrasi & pemicuan simulasi (`POST /api/simulation/trigger`, `POST /api/simulation/reset`).
- [x] Validasi input ketat menggunakan **Pydantic** (`ge=-11.5, le=6.5` untuk lat; `ge=94.5, le=141.5` untuk lng; `ge=1, le=4` untuk level simulasi).
- [x] *Rate limiting* aplikasi menggunakan `slowapi` dan Nginx `limit_req_zone`.
- [x] Tidak menyediakan fungsi unggah berkas tanpa autentikasi.

---

## 3. Hasil Pemindaian Kerentanan Dependensi

### A. Backend Python (`pip-audit`)
Setelah memperbarui `pip` (`26.3.1`), `fastapi` (`0.168.0`), `starlette` (`1.10.0`), `pyjwt` (`2.15.1`), `pytest` (`9.2.0`), dan `pytest-asyncio` (`1.5.0`):
```text
$ pip-audit
No known vulnerabilities found
```

### B. Frontend Node.js (`npm audit`)
Setelah memperbarui `vite` (`7.3.8`, `esbuild@0.28.2`):
```text
$ npm audit
found 0 vulnerabilities
```
