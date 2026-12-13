# IoT Firmware & Virtual EWS Node Simulator (SiagaLawu)

Direktori ini berisi kode perangkat keras **ESP32 Early Warning System (EWS)** untuk dipasang di Balai Desa dan Sekolah (SMAN Tawangmangu, SMAN 1 Plaosan, Posko Desa Karanganyar & Magetan), serta simulator CLI untuk pengujian lokal.

## Komponen Perangkat Keras (Open Hardware)
- Mikrokontroler: ESP32 DevKit v1
- Indikator Visual: LED RGB (Hijau = Level I, Kuning = Level II, Oranye = Level III, Merah = Level IV)
- Indikator Audio: Buzzer Aktif / Relay Sirine 12V
- Layar Informasi: LCD 16x2 I2C (`0x27`)

## Skema Topik MQTT
- Broadcast global: `siagalawu/alert/broadcast`
- Per desa (kode BPS): `siagalawu/desa/{bps_code}/alert`

## Menjalankan Simulator CLI
```bash
pip install paho-mqtt
python3 virtual_node_cli.py
```
Atau gunakan tab **Monitor IoT Virtual** langsung di antarmuka web SimpulWarga (terhubung via MQTT over WebSocket `/mqtt`).
