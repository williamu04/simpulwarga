"""Idempotent PostGIS geospatial, IoT, admin, and disaster education seeder for Gunung Lawu."""

import math
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from shapely.geometry import LineString, MultiPolygon, Point, Polygon

from app.core.security import hash_password
from app.db.models import (
    AdminUser,
    AssemblyAndFacility,
    EducationModule,
    EvacuationRoute,
    HazardZone,
    IotDevice,
    Subscriber,
    Village,
)

LAWU_LNG = 111.192
LAWU_LAT = -7.625


def _circle_multipolygon(lng: float, lat: float, radius_km: float, steps: int = 48) -> str:
    """Create WKT MultiPolygon approximating a circle around (lng, lat) in WGS84."""
    d_lat = radius_km / 111.32
    d_lng = radius_km / (111.32 * math.cos(math.radians(lat)))
    coords = []
    for i in range(steps):
        angle = 2 * math.pi * i / steps
        coords.append((lng + d_lng * math.cos(angle), lat + d_lat * math.sin(angle)))
    coords.append(coords[0])
    poly = Polygon(coords)
    return MultiPolygon([poly]).wkt


def _rect_multipolygon(lng: float, lat: float, half_w_km: float = 1.6, half_h_km: float = 1.4) -> str:
    """Create a realistic slightly irregular hexagonal/polygonal boundary around a village center."""
    d_lat = half_h_km / 111.32
    d_lng = half_w_km / (111.32 * math.cos(math.radians(lat)))
    offsets = [
        (-1.0, -0.5),
        (-0.3, -1.0),
        (0.7, -0.8),
        (1.0, 0.1),
        (0.6, 0.9),
        (-0.4, 1.0),
        (-0.9, 0.4),
    ]
    coords = [(lng + ox * d_lng, lat + oy * d_lat) for ox, oy in offsets]
    coords.append(coords[0])
    return MultiPolygon([Polygon(coords)]).wkt


VILLAGE_DATA = [
    # Kabupaten Karanganyar (Jawa Tengah - Lereng Barat)
    {"bps_code": "3313072001", "name": "Gondosuli", "district": "Tawangmangu", "regency": "Karanganyar", "province": "Jawa Tengah", "pop": 4850, "lat": -7.659, "lng": 111.162},
    {"bps_code": "3313072002", "name": "Blumbang", "district": "Tawangmangu", "regency": "Karanganyar", "province": "Jawa Tengah", "pop": 5210, "lat": -7.662, "lng": 111.148},
    {"bps_code": "3313072003", "name": "Tawangmangu", "district": "Tawangmangu", "regency": "Karanganyar", "province": "Jawa Tengah", "pop": 7400, "lat": -7.665, "lng": 111.131},
    {"bps_code": "3313072004", "name": "Kalisoro", "district": "Tawangmangu", "regency": "Karanganyar", "province": "Jawa Tengah", "pop": 5620, "lat": -7.669, "lng": 111.142},
    {"bps_code": "3313082001", "name": "Berjo", "district": "Ngargoyoso", "regency": "Karanganyar", "province": "Jawa Tengah", "pop": 5980, "lat": -7.630, "lng": 111.132},
    {"bps_code": "3313082002", "name": "Kemuning", "district": "Ngargoyoso", "regency": "Karanganyar", "province": "Jawa Tengah", "pop": 6430, "lat": -7.596, "lng": 111.125},
    {"bps_code": "3313092001", "name": "Anggrasmanis", "district": "Jenawi", "regency": "Karanganyar", "province": "Jawa Tengah", "pop": 3910, "lat": -7.560, "lng": 111.140},
    {"bps_code": "3313052001", "name": "Beruk", "district": "Jatiyoso", "regency": "Karanganyar", "province": "Jawa Tengah", "pop": 4320, "lat": -7.715, "lng": 111.135},
    # Kabupaten Magetan (Jawa Timur - Lereng Timur)
    {"bps_code": "3520042001", "name": "Sarangan", "district": "Plaosan", "regency": "Magetan", "province": "Jawa Timur", "pop": 4120, "lat": -7.675, "lng": 111.217},
    {"bps_code": "3520042002", "name": "Ngancar", "district": "Plaosan", "regency": "Magetan", "province": "Jawa Timur", "pop": 3890, "lat": -7.685, "lng": 111.235},
    {"bps_code": "3520042003", "name": "Dadi", "district": "Plaosan", "regency": "Magetan", "province": "Jawa Timur", "pop": 4670, "lat": -7.660, "lng": 111.248},
    {"bps_code": "3520052001", "name": "Bedagung", "district": "Panekan", "regency": "Magetan", "province": "Jawa Timur", "pop": 4050, "lat": -7.615, "lng": 111.240},
    {"bps_code": "3520052002", "name": "Sukowidi", "district": "Panekan", "regency": "Magetan", "province": "Jawa Timur", "pop": 4540, "lat": -7.588, "lng": 111.245},
    {"bps_code": "3520032001", "name": "Gonggang", "district": "Poncol", "regency": "Magetan", "province": "Jawa Timur", "pop": 3760, "lat": -7.725, "lng": 111.230},
]

FACILITY_DATA = [
    # Karanganyar
    {"name": "Balai Desa Gondosuli (Pos Lokal)", "type": "TITIK_KUMPUL", "regency": "Karanganyar", "cap": 300, "safe": True, "lat": -7.659, "lng": 111.160, "village_bps": "3313072001"},
    {"name": "Lapangan Karangpandan", "type": "TITIK_KUMPUL", "regency": "Karanganyar", "cap": 2500, "safe": True, "lat": -7.613, "lng": 111.064, "village_bps": None},
    {"name": "Lapangan Matesih", "type": "TITIK_KUMPUL", "regency": "Karanganyar", "cap": 1800, "safe": True, "lat": -7.648, "lng": 111.045, "village_bps": None},
    {"name": "Alun-Alun Karanganyar (Pengungsian Utama)", "type": "TITIK_KUMPUL", "regency": "Karanganyar", "cap": 5000, "safe": True, "lat": -7.596, "lng": 110.950, "village_bps": None},
    {"name": "Puskesmas Tawangmangu", "type": "PUSKESMAS", "regency": "Karanganyar", "cap": 150, "safe": True, "lat": -7.664, "lng": 111.128, "village_bps": "3313072003"},
    {"name": "Puskesmas Ngargoyoso", "type": "PUSKESMAS", "regency": "Karanganyar", "cap": 120, "safe": True, "lat": -7.614, "lng": 111.095, "village_bps": None},
    {"name": "RSUD Karanganyar", "type": "RSUD", "regency": "Karanganyar", "cap": 450, "safe": True, "lat": -7.592, "lng": 110.946, "village_bps": None},
    {"name": "Posko Induk BPBD Karanganyar", "type": "POSKO", "regency": "Karanganyar", "cap": 250, "safe": True, "lat": -7.598, "lng": 110.955, "village_bps": None},
    {"name": "SMAN Tawangmangu", "type": "SEKOLAH", "regency": "Karanganyar", "cap": 750, "safe": True, "lat": -7.663, "lng": 111.122, "village_bps": "3313072003"},
    # Magetan
    {"name": "Lapangan Telaga Sarangan (Pos Lokal)", "type": "TITIK_KUMPUL", "regency": "Magetan", "cap": 400, "safe": True, "lat": -7.676, "lng": 111.219, "village_bps": "3520042001"},
    {"name": "Terminal & Lapangan Plaosan", "type": "TITIK_KUMPUL", "regency": "Magetan", "cap": 2000, "safe": True, "lat": -7.674, "lng": 111.268, "village_bps": "3520042003"},
    {"name": "Lapangan Panekan", "type": "TITIK_KUMPUL", "regency": "Magetan", "cap": 1800, "safe": True, "lat": -7.603, "lng": 111.295, "village_bps": None},
    {"name": "Alun-Alun Magetan (Pengungsian Utama)", "type": "TITIK_KUMPUL", "regency": "Magetan", "cap": 5000, "safe": True, "lat": -7.655, "lng": 111.328, "village_bps": None},
    {"name": "Puskesmas Plaosan", "type": "PUSKESMAS", "regency": "Magetan", "cap": 140, "safe": True, "lat": -7.675, "lng": 111.271, "village_bps": "3520042003"},
    {"name": "Puskesmas Panekan", "type": "PUSKESMAS", "regency": "Magetan", "cap": 120, "safe": True, "lat": -7.604, "lng": 111.298, "village_bps": None},
    {"name": "RSUD dr. Sayidiman Magetan", "type": "RSUD", "regency": "Magetan", "cap": 500, "safe": True, "lat": -7.654, "lng": 111.331, "village_bps": None},
    {"name": "Posko Induk BPBD Magetan", "type": "POSKO", "regency": "Magetan", "cap": 250, "safe": True, "lat": -7.650, "lng": 111.326, "village_bps": None},
    {"name": "SMAN 1 Plaosan", "type": "SEKOLAH", "regency": "Magetan", "cap": 800, "safe": True, "lat": -7.672, "lng": 111.274, "village_bps": "3520042003"},
]

EDUCATION_DATA = [
    {
        "title": "Panduan Pra-Erupsi & Kesiapsiagaan Warga Lereng Lawu",
        "target_level": 1,
        "category": "MITIGASI",
        "content_md": (
            "### Sebelum Erupsi (Level I Normal - Level II Waspada)\n"
            "- Kenali jalur evakuasi desa dan lokasi **Titik Kumpul Aman** di luar radius bahaya (KRB).\n"
            "- Siapkan **Tas Siaga Bencana** di tempat yang mudah dijangkau seluruh anggota keluarga.\n"
            "- Simpan dokumen penting (KTP, KK, akta, sertifikat) dalam map plastik kedap air.\n"
            "- Pantau informasi resmi hanya dari **MAGMA Indonesia (PVMBG)** dan posko BPBD Karanganyar/Magetan."
        ),
        "checklist_json": None,
    },
    {
        "title": "Tindakan Darurat Saat Erupsi & Hujan Abu Vulkanik",
        "target_level": 3,
        "category": "MITIGASI",
        "content_md": (
            "### Saat Status Siaga (Level III) / Awas (Level IV) atau Hujan Abu\n"
            "- Segera patuhi instruksi evakuasi BPBD/Pemdes menuju Titik Kumpul aman di luar zona merah.\n"
            "- Gunakan **masker N95/kain basah**, kacamata pelindung, baju lengan panjang, dan topi.\n"
            "- Tutup rapat sumber air bersih, sumur terbuka, serta celah pintu/jendela rumah.\n"
            "- Hindari lembah sungai yang berhulu di puncak Gunung Lawu karena berisiko **banjir lahar hujan**."
        ),
        "checklist_json": None,
    },
    {
        "title": "Checklist Interaktif Tas Siaga Bencana (72 Jam)",
        "target_level": 1,
        "category": "TAS_SIAGA",
        "content_md": (
            "Pastikan setiap rumah tangga di lereng Gunung Lawu menyiapkan perlengkapan darurat "
            "untuk bertahan mandiri minimal 72 jam saat proses evakuasi."
        ),
        "checklist_json": [
            {"id": "masker", "label": "Masker N95 / medis & kacamata pelindung abu", "priority": "WAJIB"},
            {"id": "air", "label": "Air minum kemasan minimal 3 liter per orang", "priority": "WAJIB"},
            {"id": "makanan", "label": "Makanan tahan lama (biskuit, makanan kaleng, kurma)", "priority": "WAJIB"},
            {"id": "dokumen", "label": "Fotokopi KTP, KK, BPJS & uang tunai dalam plastik kedap air", "priority": "WAJIB"},
            {"id": "p3k", "label": "Kotak P3K, obat pribadi, & cairan pembersih mata", "priority": "WAJIB"},
            {"id": "senter", "label": "Senter LED, baterai cadangan, peluit darurat, & powerbank", "priority": "PENTING"},
            {"id": "pakaian", "label": "Jaket hangat/selimut (suhu lereng Lawu dingin) & jas hujan", "priority": "PENTING"},
        ],
    },
    {
        "title": "Protokol Latihan Simulasi Evakuasi Sekolah (SPAB)",
        "target_level": 2,
        "category": "SIMULASI_SEKOLAH",
        "content_md": (
            "### Langkah Simulasi Satuan Pendidikan Aman Bencana (SMAN Tawangmangu & SMAN 1 Plaosan)\n"
            "1. Guru/admin sekolah mengaktifkan **Mode Simulasi Latihan** melalui dashboard SimpulWarga.\n"
            "2. Sirine EWS sekolah berbunyi pola latihan dan LCD menampilkan teks `[SIMULASI LATIHAN]`.\n"
            "3. Siswa melindungi kepala, mengenakan masker, dan berbaris tertib menuju titik kumpul sekolah.\n"
            "4. Koordinator kelas menghitung jumlah siswa dan memverifikasi kelengkapan sebelum kembali ke kelas."
        ),
        "checklist_json": None,
    },
]


async def seed_database(session: AsyncSession) -> None:
    """Seed geospatial layers, villages, facilities, routes, IoT nodes, admins, and education."""
    # 1. Check if already seeded
    existing_count = (await session.execute(select(func.count(Village.id)))).scalar_one()
    if existing_count > 0:
        return

    # 2. Hazard Zones (KRB III <= 3.5 km, KRB II <= 6.5 km, KRB I <= 10.5 km)
    zones = [
        HazardZone(
            zone_code="KRB-III",
            min_alert_level=2,
            description="Kawasan Rawan Bencana III (Radius <= 3.5 km puncak): Terancam awan panas, aliran lava, gas beracun, dan lontaran batu pijar.",
            source_type="LOCAL_KRB",
            geom=f"SRID=4326;{_circle_multipolygon(LAWU_LNG, LAWU_LAT, 3.5)}",
        ),
        HazardZone(
            zone_code="KRB-II",
            min_alert_level=3,
            description="Kawasan Rawan Bencana II (Radius <= 6.5 km): Berpotensi terdampak awan panas perluasan, hujan abu lebat, dan banjir lahar di alur sungai.",
            source_type="LOCAL_KRB",
            geom=f"SRID=4326;{_circle_multipolygon(LAWU_LNG, LAWU_LAT, 6.5)}",
        ),
        HazardZone(
            zone_code="KRB-I",
            min_alert_level=4,
            description="Kawasan Rawan Bencana I (Radius <= 10.5 km): Berpotensi terdampak hujan abu vulkanik dan lahar hujan sepanjang lembah sungai.",
            source_type="LOCAL_KRB",
            geom=f"SRID=4326;{_circle_multipolygon(LAWU_LNG, LAWU_LAT, 10.5)}",
        ),
    ]
    session.add_all(zones)

    # 3. Villages
    village_map: dict[str, Village] = {}
    for v in VILLAGE_DATA:
        village = Village(
            bps_code=v["bps_code"],
            name=v["name"],
            district=v["district"],
            regency=v["regency"],
            province=v["province"],
            population_est=v["pop"],
            geom=f"SRID=4326;{_rect_multipolygon(v['lng'], v['lat'])}",
        )
        session.add(village)
        village_map[v["bps_code"]] = village
    await session.flush()

    # 4. Assembly points & critical facilities
    facility_map: dict[str, AssemblyAndFacility] = {}
    for f in FACILITY_DATA:
        v_id = village_map[f["village_bps"]].id if f["village_bps"] else None
        fac = AssemblyAndFacility(
            village_id=v_id,
            name=f["name"],
            type=f["type"],
            regency=f["regency"],
            capacity=f["cap"],
            is_safe_zone=f["safe"],
            geom=f"SRID=4326;{Point(f['lng'], f['lat']).wkt}",
        )
        session.add(fac)
        facility_map[f["name"]] = fac
    await session.flush()

    # 5. Evacuation Routes connecting slope villages to safe assembly points
    route_specs = [
        ("3313072001", -7.659, 111.162, "Lapangan Karangpandan", -7.613, 111.064, "Jalur Evakuasi Gondosuli - Tawangmangu - Karangpandan", 4),
        ("3313072002", -7.662, 111.148, "Lapangan Karangpandan", -7.613, 111.064, "Jalur Evakuasi Blumbang - Karangpandan", 4),
        ("3313072003", -7.665, 111.131, "Alun-Alun Karanganyar (Pengungsian Utama)", -7.596, 110.950, "Jalur Utama Tawangmangu - Karanganyar Kota", 4),
        ("3313072004", -7.669, 111.142, "Lapangan Matesih", -7.648, 111.045, "Jalur Selatan Kalisoro - Matesih", 4),
        ("3313082001", -7.630, 111.132, "Lapangan Karangpandan", -7.613, 111.064, "Jalur Barat Berjo - Ngargoyoso - Karangpandan", 4),
        ("3313082002", -7.596, 111.125, "Lapangan Karangpandan", -7.613, 111.064, "Jalur Kemuning - Karangpandan", 4),
        ("3313092001", -7.560, 111.140, "Lapangan Karangpandan", -7.613, 111.064, "Jalur Jenawi - Ngargoyoso - Karangpandan", 4),
        ("3313052001", -7.715, 111.135, "Lapangan Matesih", -7.648, 111.045, "Jalur Jatiyoso - Matesih", 4),
        ("3520042001", -7.675, 111.217, "Terminal & Lapangan Plaosan", -7.674, 111.268, "Jalur Evakuasi Sarangan - Plaosan", 3),
        ("3520042001", -7.675, 111.217, "Alun-Alun Magetan (Pengungsian Utama)", -7.655, 111.328, "Jalur Utama Sarangan - Magetan Kota", 4),
        ("3520042002", -7.685, 111.235, "Alun-Alun Magetan (Pengungsian Utama)", -7.655, 111.328, "Jalur Ngancar - Magetan", 4),
        ("3520042003", -7.660, 111.248, "Alun-Alun Magetan (Pengungsian Utama)", -7.655, 111.328, "Jalur Dadi - Plaosan - Magetan", 4),
        ("3520052001", -7.615, 111.240, "Lapangan Panekan", -7.603, 111.295, "Jalur Bedagung - Panekan", 4),
        ("3520052002", -7.588, 111.245, "Lapangan Panekan", -7.603, 111.295, "Jalur Sukowidi - Panekan", 4),
        ("3520032001", -7.725, 111.230, "Alun-Alun Magetan (Pengungsian Utama)", -7.655, 111.328, "Jalur Gonggang - Poncol - Magetan", 4),
    ]
    for bps, lat1, lng1, fac_name, lat2, lng2, r_name, safe_lvl in route_specs:
        mid_lng = (lng1 + lng2) / 2
        mid_lat = (lat1 + lat2) / 2 + 0.004
        line = LineString([(lng1, lat1), (mid_lng, mid_lat), (lng2, lat2)])
        dist_km = round(math.hypot((lat2 - lat1) * 111.32, (lng2 - lng1) * 110.2), 2)
        session.add(
            EvacuationRoute(
                village_id=village_map[bps].id,
                facility_id=facility_map[fac_name].id,
                route_name=r_name,
                safe_for_level=safe_lvl,
                distance_km=dist_km,
                geom=f"SRID=4326;{line.wkt}",
            )
        )

    # 6. IoT EWS Nodes (ESP32 deployed at village halls & schools)
    iot_specs = [
        ("EWS-KRA-GDS-01", "EWS Balai Desa Gondosuli", "3313072001", -7.659, 111.162),
        ("EWS-KRA-TWG-02", "EWS SMAN Tawangmangu", "3313072003", -7.663, 111.122),
        ("EWS-KRA-BRJ-03", "EWS Balai Desa Berjo", "3313082001", -7.630, 111.132),
        ("EWS-MGT-SRG-01", "EWS Posko Telaga Sarangan", "3520042001", -7.675, 111.217),
        ("EWS-MGT-PLS-02", "EWS SMAN 1 Plaosan", "3520042003", -7.672, 111.274),
        ("EWS-MGT-PNK-03", "EWS Balai Desa Bedagung", "3520052001", -7.615, 111.240),
    ]
    for uid, label, bps, lat, lng in iot_specs:
        session.add(
            IotDevice(
                village_id=village_map[bps].id,
                device_uid=uid,
                label=label,
                location=f"SRID=4326;{Point(lng, lat).wkt}",
                status="ONLINE",
            )
        )

    # 7. Sample Citizen Subscribers (for simulation / alert demo)
    demo_subs = [
        ("3313072001", "TG", "demo_tg_gondosuli", "Paguyuban Relawan Gondosuli"),
        ("3313072003", "WA", "+6281200001001", "Admin Siaga SMAN Tawangmangu"),
        ("3520042001", "TG", "demo_tg_sarangan", "Karang Taruna Sarangan"),
        ("3520042003", "WA", "+6281200002002", "Tim SPAB SMAN 1 Plaosan"),
    ]
    for bps, plat, cid, fname in demo_subs:
        session.add(
            Subscriber(
                village_id=village_map[bps].id,
                platform=plat,
                chat_id=cid,
                full_name=fname,
                is_active=True,
            )
        )

    # 8. Admin Users (for Pemdes, Sekolah, BPBD, Superadmin simulation control)
    admins = [
        ("bpbd_lawu", "bpbdlawu2026", "BPBD", "Pusdalops BPBD Karanganyar-Magetan", None),
        ("pemdes_gondosuli", "gondosuli2026", "PEMDES", "Pemdes Gondosuli Tawangmangu", village_map["3313072001"].id),
        ("sekolah_tawangmangu", "sman2026", "SEKOLAH", "Koordinator SPAB SMAN Tawangmangu", village_map["3313072003"].id),
        ("pemdes_sarangan", "sarangan2026", "PEMDES", "Pemdes Sarangan Plaosan", village_map["3520042001"].id),
    ]
    for uname, pwd, role, dname, v_id in admins:
        session.add(
            AdminUser(
                username=uname,
                password_hash=hash_password(pwd),
                role=role,
                display_name=dname,
                village_id=v_id,
            )
        )

    # 9. Education Modules
    for edu in EDUCATION_DATA:
        session.add(EducationModule(**edu))

    await session.commit()
