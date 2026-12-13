"""Background APScheduler worker for compliant MAGMA Open API v2 polling."""

import logging
from datetime import datetime, timezone

from apscheduler.schedulers.asyncio import AsyncIOScheduler

from app.core.config import get_settings
from app.core.redis_client import OFFICIAL_STATE_KEY, cache_get_json, cache_set_json
from app.db.models import VolcanoStatus
from app.db.session import AsyncSessionLocal
from app.services.alert_engine import ws_manager
from app.services.magma_client import MagmaApiClient

logger = logging.getLogger(__name__)

_scheduler: AsyncIOScheduler | None = None


async def sync_magma_official_job() -> None:
    """Sync Gunung Lawu & regional Java status from MAGMA API into Redis & Postgres."""
    client = MagmaApiClient()
    try:
        summary = await client.build_lawu_official_summary()
        prev = await cache_get_json(OFFICIAL_STATE_KEY)
        await cache_set_json(OFFICIAL_STATE_KEY, summary)

        # Persist snapshot if level changed or no official record exists yet
        if not prev or prev.get("activity_level") != summary.get("activity_level"):
            async with AsyncSessionLocal() as session:
                session.add(
                    VolcanoStatus(
                        volcano_code=summary["volcano_code"],
                        volcano_name=summary["volcano_name"],
                        activity_level=int(summary["activity_level"]),
                        status_label=summary["status_label"],
                        var_noticenumber=summary.get("var_noticenumber"),
                        visual_summary=summary.get("visual_summary"),
                        seismic_summary=summary.get("seismic_summary"),
                        recommendation=summary.get("recommendation"),
                        is_simulation=False,
                        source_updated_at=datetime.now(timezone.utc),
                    )
                )
                await session.commit()
            await ws_manager.broadcast("OFFICIAL_STATUS_UPDATED", summary)
        logger.info("Sinkronisasi MAGMA berhasil: %s (%s)", summary["volcano_name"], summary["status_label"])
    except Exception as exc:
        logger.warning("Sinkronisasi MAGMA gagal: %s", exc)


async def warm_magma_feeds_job() -> None:
    """Pre-warm secondary MAGMA endpoints (VEN, VONA, Visual, Helicorder, Landslide, EQ)."""
    client = MagmaApiClient()
    try:
        await client.get_ven_latest()
        await client.get_vona_latest()
        await client.get_visual_latest()
        await client.get_helicorder_latest()
        await client.get_ground_movement_latest()
        await client.get_earthquake_latest()
    except Exception as exc:
        logger.warning("Warm feeds MAGMA mengalami kendala: %s", exc)


def start_scheduler() -> AsyncIOScheduler:
    global _scheduler
    if _scheduler is not None:
        return _scheduler
    settings = get_settings()
    status_interval = max(10, settings.MAGMA_STATUS_POLL_SECONDS)  # Strictly >= 3s
    var_interval = max(60, settings.MAGMA_VAR_POLL_SECONDS)

    _scheduler = AsyncIOScheduler(timezone="Asia/Jakarta")
    _scheduler.add_job(sync_magma_official_job, "interval", seconds=status_interval, id="magma_status_sync", replace_existing=True)
    _scheduler.add_job(warm_magma_feeds_job, "interval", seconds=var_interval, id="magma_feeds_warm", replace_existing=True)
    _scheduler.start()
    return _scheduler


def stop_scheduler() -> None:
    global _scheduler
    if _scheduler is not None:
        _scheduler.shutdown(wait=False)
        _scheduler = None
