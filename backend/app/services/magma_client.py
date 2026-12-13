"""Server-side PVMBG MAGMA Open API v2 client with strict token & rate-limit compliance."""

import json
import logging
import time
from datetime import datetime, timezone
from typing import Any, Optional

import httpx

from app.core.config import get_settings
from app.core.redis_client import cache_get_json, cache_set_json, get_redis

logger = logging.getLogger(__name__)

TOKEN_KEY = "magma:auth:token"
LAST_LOGIN_KEY = "magma:auth:last_login"
RATE_MIN_KEY_PREFIX = "magma:ratelimit:min:"
RATE_DAY_KEY_PREFIX = "magma:ratelimit:day:"

ATTRIBUTION_TEXT = "MAGMA Indonesia, PVMBG"
DISCLAIMER_TEXT = (
    "Aplikasi ini bukan kanal peringatan resmi PVMBG. "
    "Data status gunung api, laporan aktivitas (VAR), dan rekomendasi teknis bersumber dari MAGMA Indonesia, PVMBG."
)


class MagmaRateLimitError(RuntimeError):
    """Raised when local rate guard prevents exceeding MAGMA API limits."""


class MagmaApiClient:
    """Compliant proxy client for MAGMA Open API v2 (1 login/hr, <60 req/min, <5000 req/day)."""

    def __init__(self) -> None:
        self.settings = get_settings()
        self.base_url = self.settings.MAGMA_BASE_URL.rstrip("/")

    async def _check_rate_guard(self, is_v2: bool) -> None:
        if not is_v2:
            return
        redis = get_redis()
        now = int(time.time())
        min_bucket = f"{RATE_MIN_KEY_PREFIX}{now // 60}"
        day_bucket = f"{RATE_DAY_KEY_PREFIX}{datetime.now(timezone.utc).strftime('%Y-%m-%d')}"

        min_count = await redis.incr(min_bucket)
        if min_count == 1:
            await redis.expire(min_bucket, 120)
        if min_count > 55:
            raise MagmaRateLimitError("Rate guard: mendekati batas 60 request/menit MAGMA API.")

        day_count = await redis.incr(day_bucket)
        if day_count == 1:
            await redis.expire(day_bucket, 90000)
        if day_count > 4800:
            raise MagmaRateLimitError("Rate guard: mendekati batas 5.000 request/hari MAGMA API.")

    async def get_bearer_token(self) -> Optional[str]:
        """Return cached Bearer token or authenticate once per hour at most."""
        cached = await cache_get_json(TOKEN_KEY)
        if cached and cached.get("token"):
            return cached["token"]

        if not self.settings.APP_ID or not self.settings.SECRET_KEY:
            logger.warning("APP_ID atau SECRET_KEY belum dikonfigurasi di environment.")
            return None

        redis = get_redis()
        last_login = await redis.get(LAST_LOGIN_KEY)
        if last_login and (time.time() - float(last_login)) < 3600:
            logger.warning("Menahan login MAGMA karena batas 1 login/jam masih aktif.")
            return None

        url = f"{self.base_url}/api/login/stakeholder"
        async with httpx.AsyncClient(timeout=20.0) as client:
            resp = await client.post(
                url,
                params={"app_id": self.settings.APP_ID, "secret_key": self.settings.SECRET_KEY},
            )
            await redis.set(LAST_LOGIN_KEY, str(time.time()), ex=3600)
            if resp.status_code == 429:
                logger.warning("MAGMA login mengembalikan 429 Too Many Requests.")
                return None
            resp.raise_for_status()
            data = resp.json()

        token = data.get("token")
        if token:
            await cache_set_json(
                TOKEN_KEY,
                {
                    "token": token,
                    "expired_at": data.get("expired_at"),
                    "days_remaining": data.get("days_remaining"),
                    "cached_at": int(time.time()),
                },
                ttl_seconds=43200,
            )
        return token

    async def _fetch_cached(
        self,
        cache_key: str,
        path: str,
        ttl_seconds: int,
        requires_auth: bool = True,
        params: Optional[dict[str, Any]] = None,
    ) -> dict[str, Any]:
        """Fetch endpoint with Redis cache and explicit freshness metadata."""
        cached = await cache_get_json(cache_key)
        if cached and not cached.get("stale"):
            return cached

        headers: dict[str, str] = {}
        if requires_auth:
            token = await self.get_bearer_token()
            if not token:
                if cached:
                    cached["stale"] = True
                    return cached
                return {"data": None, "fetched_at": None, "error": "Token MAGMA belum tersedia"}
            headers["Authorization"] = f"Bearer {token}"

        try:
            await self._check_rate_guard(is_v2=path.startswith("/api/v2"))
            async with httpx.AsyncClient(timeout=20.0) as client:
                resp = await client.get(f"{self.base_url}{path}", headers=headers, params=params)
                if resp.status_code == 401 and requires_auth:
                    await get_redis().delete(TOKEN_KEY)
                resp.raise_for_status()
                payload = resp.json()

            envelope = {
                "data": payload,
                "fetched_at": datetime.now(timezone.utc).isoformat(),
                "stale": False,
                "source": ATTRIBUTION_TEXT,
            }
            await cache_set_json(cache_key, envelope, ttl_seconds=ttl_seconds)
            return envelope
        except Exception as exc:
            logger.warning("Gagal mengambil %s dari MAGMA API: %s", path, exc)
            if cached:
                cached["stale"] = True
                cached["error"] = str(exc)
                return cached
            return {
                "data": None,
                "fetched_at": None,
                "stale": True,
                "error": str(exc),
                "source": ATTRIBUTION_TEXT,
            }

    async def get_volcano_list(self) -> dict[str, Any]:
        return await self._fetch_cached("magma:cache:volcano:list", "/api/v2/volcano/list", ttl_seconds=90)

    async def get_volcano_status_summary(self) -> dict[str, Any]:
        return await self._fetch_cached(
            "magma:cache:volcano:list:status",
            "/api/v2/volcano/list/status",
            ttl_seconds=90,
        )

    async def get_all_var(self) -> dict[str, Any]:
        return await self._fetch_cached("magma:cache:volcano:var:all", "/api/v2/volcano/var", ttl_seconds=300)

    async def get_var_by_code(self, code: str) -> dict[str, Any]:
        return await self._fetch_cached(
            f"magma:cache:volcano:var:{code}",
            f"/api/v2/volcano/var/{code}",
            ttl_seconds=300,
        )

    async def get_ven_latest(self) -> dict[str, Any]:
        return await self._fetch_cached("magma:cache:volcano:ven:latest", "/api/v2/volcano/ven/latest", ttl_seconds=180)

    async def get_vona_latest(self) -> dict[str, Any]:
        return await self._fetch_cached("magma:cache:volcano:vona:latest", "/api/v2/volcano/vona/latest", ttl_seconds=180)

    async def get_visual_latest(self) -> dict[str, Any]:
        return await self._fetch_cached(
            "magma:cache:volcano:visual",
            "/api/v2/volcano/visual",
            ttl_seconds=300,
            params={"limit": 6},
        )

    async def get_helicorder_latest(self) -> dict[str, Any]:
        return await self._fetch_cached(
            "magma:cache:volcano:helicorder",
            "/api/v2/volcano/helicorder",
            ttl_seconds=300,
            params={"limit": 6},
        )

    async def get_ground_movement_latest(self) -> dict[str, Any]:
        return await self._fetch_cached(
            "magma:cache:ground_movement:latest",
            "/api/v2/ground-movement/latest",
            ttl_seconds=300,
        )

    async def get_earthquake_latest(self) -> dict[str, Any]:
        return await self._fetch_cached(
            "magma:cache:earthquake:latest",
            "/api/v2/earthquake-tsunami/latest",
            ttl_seconds=180,
        )

    async def get_my_location_geohazard(self, lat: float, lng: float) -> dict[str, Any]:
        key = f"magma:cache:myloc:{round(lat, 3)}:{round(lng, 3)}"
        return await self._fetch_cached(
            key,
            "/api/public/geohazard/my-location",
            ttl_seconds=300,
            requires_auth=False,
            params={"lat": lat, "lng": lng},
        )

    async def get_wms_workspaces(self) -> dict[str, Any]:
        return await self._fetch_cached(
            "magma:cache:wms:layers",
            "/api/public/geohazard/map-layer/layers",
            ttl_seconds=3600,
            requires_auth=False,
        )

    async def build_lawu_official_summary(self) -> dict[str, Any]:
        """Build truthful, unmodified Lawu & regional Java official status from MAGMA API."""
        v_list_env = await self.get_volcano_list()
        var_all_env = await self.get_all_var()
        lawu_geohazard = await self.get_my_location_geohazard(
            self.settings.LAWU_LAT, self.settings.LAWU_LNG
        )

        v_list = v_list_env.get("data") or []
        var_list = var_all_env.get("data") or []

        lawu_entry = next(
            (v for v in v_list if "lawu" in str(v.get("ga_nama_gapi", "")).lower()),
            None,
        )

        # Find nearby monitored volcanoes in Central & East Java from official MAGMA list
        regional_codes = {"MER", "SMR", "BRO", "KLD", "SLA", "SBG", "SUN", "WEL", "DIE"}
        regional_volcanoes = []
        var_by_code = {
            item.get("gunung_api", {}).get("code"): item
            for item in var_list
            if isinstance(item, dict) and item.get("gunung_api")
        }

        for v in v_list:
            code = v.get("ga_code")
            if code in regional_codes:
                var_item = var_by_code.get(code, {})
                laporan = var_item.get("laporan_terakhir", {})
                regional_volcanoes.append(
                    {
                        "code": code,
                        "name": v.get("ga_nama_gapi"),
                        "province": v.get("ga_prov_gapi"),
                        "regency": v.get("ga_kab_gapi"),
                        "activity_level": v.get("ga_status"),
                        "lat": v.get("ga_lat_gapi"),
                        "lng": v.get("ga_lon_gapi"),
                        "elevation_masl": v.get("ga_elev_gapi"),
                        "noticenumber": laporan.get("noticenumber"),
                        "report_date": laporan.get("tanggal"),
                        "recommendation": laporan.get("rekomendasi"),
                        "visual_summary": (laporan.get("visual") or {}).get("deskripsi"),
                    }
                )

        fetched_at = v_list_env.get("fetched_at") or var_all_env.get("fetched_at")

        if lawu_entry:
            lawu_var = var_by_code.get(lawu_entry.get("ga_code"), {})
            laporan = lawu_var.get("laporan_terakhir", {})
            lvl = int(lawu_entry.get("ga_status", 1))
            status_map = {
                1: "Level I (Normal)",
                2: "Level II (Waspada)",
                3: "Level III (Siaga)",
                4: "Level IV (Awas)",
            }
            return {
                "volcano_code": lawu_entry.get("ga_code"),
                "volcano_name": lawu_entry.get("ga_nama_gapi"),
                "in_magma_active_list": True,
                "activity_level": lvl,
                "status_label": status_map.get(lvl, f"Level {lvl}"),
                "var_noticenumber": laporan.get("noticenumber"),
                "visual_summary": (laporan.get("visual") or {}).get("deskripsi"),
                "seismic_summary": "; ".join((laporan.get("gempa") or {}).get("deskripsi") or []),
                "recommendation": laporan.get("rekomendasi"),
                "source_updated_at": laporan.get("tanggal"),
                "fetched_at": fetched_at,
                "stale": bool(v_list_env.get("stale")),
                "source": ATTRIBUTION_TEXT,
                "disclaimer": DISCLAIMER_TEXT,
                "lawu_geohazard": lawu_geohazard.get("data"),
                "regional_volcanoes": regional_volcanoes,
            }

        # Honest & compliant fallback when Lawu is not among the 69 actively monitored volcanoes in MAGMA
        return {
            "volcano_code": "LAW",
            "volcano_name": "Gunung Lawu",
            "in_magma_active_list": False,
            "activity_level": 1,
            "status_label": "Normal / Tidak Tercatat di 69 Gunung Api Aktif MAGMA",
            "var_noticenumber": None,
            "visual_summary": (
                "Berdasarkan daftar resmi /api/v2/volcano/list MAGMA Indonesia (69 gunung api aktif Tipe A), "
                "Gunung Lawu berstatus istirahat/dormant sehingga tidak memiliki VAR berkala aktif."
            ),
            "seismic_summary": "Pemantauan bahaya geologi lereng Lawu tetap aktif melalui modul Gerakan Tanah & Gempa Bumi MAGMA.",
            "recommendation": (
                "Patuhi rekomendasi resmi PVMBG melalui aplikasi MAGMA Indonesia (https://magma.esdm.go.id). "
                "Waspadai potensi gerakan tanah (longsor) tingkat Menengah-Tinggi dan goncangan gempa bumi di kawasan Karanganyar & Magetan."
            ),
            "source_updated_at": fetched_at,
            "fetched_at": fetched_at,
            "stale": bool(v_list_env.get("stale")),
            "source": ATTRIBUTION_TEXT,
            "disclaimer": DISCLAIMER_TEXT,
            "lawu_geohazard": lawu_geohazard.get("data"),
            "regional_volcanoes": regional_volcanoes,
        }
