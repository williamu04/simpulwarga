"""Multi-channel notification dispatcher (Telegram Bot API & WhatsApp Webhook Adapter)."""

import logging
from typing import Any

import httpx
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.db.models import DispatchLog, Subscriber

logger = logging.getLogger(__name__)


def format_citizen_alert_message(
    mode: str,
    volcano_name: str,
    status_label: str,
    village_name: str,
    regency: str,
    hazard_zone: str,
    recommendation: str,
    nearest_assembly_name: str,
    nearest_assembly_coords: str,
    maps_url: str,
) -> str:
    prefix = "[SIMULASI LATIHAN]" if mode == "SIMULATION" else "[PERINGATAN DINI]"
    return (
        f"{prefix} {volcano_name} — {status_label}\n"
        f"Desa Anda: {village_name}, Kab. {regency} (Zona: {hazard_zone})\n"
        f"Rekomendasi Tindakan: {recommendation}\n"
        f"Titik Kumpul Aman: {nearest_assembly_name} ({nearest_assembly_coords})\n"
        f"Rute Evakuasi: {maps_url}\n"
        f"Sumber Data: MAGMA Indonesia, PVMBG (Bukan kanal peringatan resmi PVMBG)"
    )


async def send_telegram_message(chat_id: str, text: str) -> str:
    settings = get_settings()
    if not settings.TELEGRAM_BOT_TOKEN or chat_id.startswith("demo_"):
        return "SANDBOX_DELIVERED"
    url = f"https://api.telegram.org/bot{settings.TELEGRAM_BOT_TOKEN}/sendMessage"
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.post(url, json={"chat_id": chat_id, "text": text})
            resp.raise_for_status()
        return "DELIVERED"
    except Exception as exc:
        logger.warning("Telegram send gagal ke %s: %s", chat_id, exc)
        return "FAILED"


async def send_whatsapp_webhook(phone_or_group: str, text: str, metadata: dict[str, Any]) -> str:
    """Open-source webhook adapter for WhatsApp gateways (WAHA/Evolution/Sandbox)."""
    settings = get_settings()
    if not settings.WHATSAPP_WEBHOOK_URL:
        return "SANDBOX_DELIVERED"
    headers = {"Content-Type": "application/json"}
    if settings.WHATSAPP_WEBHOOK_TOKEN:
        headers["Authorization"] = f"Bearer {settings.WHATSAPP_WEBHOOK_TOKEN}"
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.post(
                settings.WHATSAPP_WEBHOOK_URL,
                headers=headers,
                json={"target": phone_or_group, "message": text, "metadata": metadata},
            )
            resp.raise_for_status()
        return "DELIVERED"
    except Exception as exc:
        logger.warning("WhatsApp webhook gagal ke %s: %s", phone_or_group, exc)
        return "FAILED"


async def dispatch_to_affected_subscribers(
    session: AsyncSession,
    alert_event_id: Any,
    mode: str,
    level: int,
    status_label: str,
    recommendation: str,
    affected_villages: list[dict[str, Any]],
    nearest_assembly_by_regency: dict[str, dict[str, Any]],
) -> list[dict[str, Any]]:
    """Send notifications to subscribers in affected villages and log every dispatch."""
    affected_ids = [v["id"] for v in affected_villages if v.get("is_affected")]
    if not affected_ids:
        return []

    village_lookup = {v["id"]: v for v in affected_villages}
    subs = (
        await session.execute(
            select(Subscriber).where(Subscriber.is_active.is_(True))
        )
    ).scalars().all()

    logs_summary: list[dict[str, Any]] = []
    for sub in subs:
        v_id_str = str(sub.village_id)
        if v_id_str not in village_lookup or not village_lookup[v_id_str].get("is_affected"):
            continue
        v = village_lookup[v_id_str]
        assembly = nearest_assembly_by_regency.get(v["regency"], {})
        a_name = assembly.get("name", f"Posko Induk BPBD {v['regency']}")
        a_lat = assembly.get("lat", -7.596)
        a_lng = assembly.get("lng", 110.950)
        maps_url = f"https://www.google.com/maps/dir/?api=1&destination={a_lat},{a_lng}"

        msg = format_citizen_alert_message(
            mode=mode,
            volcano_name="Gunung Lawu",
            status_label=status_label,
            village_name=v["name"],
            regency=v["regency"],
            hazard_zone=v.get("intersecting_zones", "ZONA SIMULASI"),
            recommendation=recommendation,
            nearest_assembly_name=a_name,
            nearest_assembly_coords=f"{a_lat:.4f}, {a_lng:.4f}",
            maps_url=maps_url,
        )

        if sub.platform == "TG":
            delivery_status = await send_telegram_message(sub.chat_id, msg)
        else:
            delivery_status = await send_whatsapp_webhook(
                sub.chat_id,
                msg,
                {"mode": mode, "level": level, "village": v["name"], "regency": v["regency"]},
            )

        log_row = DispatchLog(
            alert_event_id=alert_event_id,
            channel=sub.platform,
            target_identifier=f"{sub.full_name} ({sub.chat_id})",
            payload_sent=msg,
            delivery_status=delivery_status,
        )
        session.add(log_row)
        logs_summary.append(
            {
                "channel": sub.platform,
                "target": log_row.target_identifier,
                "status": delivery_status,
                "village": v["name"],
            }
        )
    return logs_summary
