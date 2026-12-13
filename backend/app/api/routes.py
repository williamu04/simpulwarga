"""REST API & WebSocket routes for SimpulWarga / SiagaLawu."""

import logging
from typing import Literal, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, Request, WebSocket, WebSocketDisconnect, status
from pydantic import BaseModel, Field
from slowapi import Limiter
from slowapi.util import get_remote_address
from sqlalchemy import desc, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.security import create_access_token, get_current_admin, verify_password
from app.db.models import AdminUser, AlertEvent, DispatchLog, EducationModule, IotDevice, Subscriber, Village
from app.db.session import get_db
from app.services.alert_engine import get_effective_state, reset_simulation, trigger_simulation, ws_manager
from app.services.magma_client import ATTRIBUTION_TEXT, DISCLAIMER_TEXT, MagmaApiClient
from app.services.spatial_service import find_nearest_safe_evacuation, get_affected_villages_for_level, get_map_layers_geojson

logger = logging.getLogger(__name__)
limiter = Limiter(key_func=get_remote_address)
router = APIRouter()


class LoginRequest(BaseModel):
    username: str = Field(..., min_length=3, max_length=64)
    password: str = Field(..., min_length=4, max_length=128)


class SimulationTriggerRequest(BaseModel):
    level: int = Field(..., ge=1, le=4, description="Level aktivitas simulasi (1=Normal .. 4=Awas)")
    scenario_title: str = Field(..., min_length=3, max_length=180)
    target_village_bps: Optional[str] = Field(default=None, max_length=20)
    recommendation_override: Optional[str] = Field(default=None, max_length=800)


class SubscriberCreateRequest(BaseModel):
    village_bps: str = Field(..., min_length=5, max_length=20)
    platform: Literal["TG", "WA"] = "WA"
    chat_id: str = Field(..., min_length=3, max_length=120)
    full_name: str = Field(..., min_length=2, max_length=120)


class WhatsAppWebhookInbound(BaseModel):
    sender: str = Field(..., min_length=3, max_length=64)
    message: str = Field(..., min_length=1, max_length=500)


@router.get("/api/health")
async def health_check():
    return {"status": "ok", "service": "SimpulWarga - SiagaLawu EWS", "source": ATTRIBUTION_TEXT}


@router.get("/api/status/lawu")
@limiter.limit("60/minute")
async def get_lawu_status(request: Request, db: AsyncSession = Depends(get_db)):
    """Return official MAGMA status verbatim alongside any isolated simulation state."""
    state = await get_effective_state()
    affected = await get_affected_villages_for_level(
        db,
        effective_level=state["effective_level"],
        target_village_bps=(state["simulation"] or {}).get("target_village_bps")
        if state["is_simulation_active"]
        else None,
    )
    return {
        "official": state["official"],
        "simulation": state["simulation"],
        "is_simulation_active": state["is_simulation_active"],
        "effective_level": state["effective_level"],
        "affected_villages": [v for v in affected if v.get("is_affected")],
        "all_villages": affected,
        "attribution": ATTRIBUTION_TEXT,
        "disclaimer": DISCLAIMER_TEXT,
    }


@router.get("/api/status/magma-live")
@limiter.limit("30/minute")
async def get_magma_live_feeds(request: Request):
    """Return cached live feeds from MAGMA Open API v2 (VEN, VONA, Visual, Helicorder, Landslide, EQ)."""
    client = MagmaApiClient()
    status_summary = await client.get_volcano_status_summary()
    ven_latest = await client.get_ven_latest()
    vona_latest = await client.get_vona_latest()
    visual = await client.get_visual_latest()
    helicorder = await client.get_helicorder_latest()
    ground_movement = await client.get_ground_movement_latest()
    earthquake = await client.get_earthquake_latest()
    wms = await client.get_wms_workspaces()
    return {
        "source": ATTRIBUTION_TEXT,
        "disclaimer": DISCLAIMER_TEXT,
        "volcano_status_summary": status_summary,
        "ven_latest": ven_latest,
        "vona_latest": vona_latest,
        "visual_latest": visual,
        "helicorder_latest": helicorder,
        "ground_movement_latest": ground_movement,
        "earthquake_latest": earthquake,
        "wms_workspaces": wms,
    }


@router.get("/api/geohazard/check")
@limiter.limit("30/minute")
async def check_geohazard_point(
    request: Request,
    lat: float = Query(..., ge=-11.5, le=6.5),
    lng: float = Query(..., ge=94.5, le=141.5),
    db: AsyncSession = Depends(get_db),
):
    """Point-in-polygon check via MAGMA Public Geohazard API + local Lawu PostGIS evacuation."""
    client = MagmaApiClient()
    magma_point = await client.get_my_location_geohazard(lat, lng)
    state = await get_effective_state()
    evac = await find_nearest_safe_evacuation(db, lat, lng, state["effective_level"])
    return {
        "source": ATTRIBUTION_TEXT,
        "disclaimer": DISCLAIMER_TEXT,
        "magma_geohazard": magma_point,
        "lawu_evacuation": evac,
    }


@router.get("/api/map/layers")
@limiter.limit("60/minute")
async def get_map_layers(request: Request, db: AsyncSession = Depends(get_db)):
    state = await get_effective_state()
    target_bps = (state["simulation"] or {}).get("target_village_bps") if state["is_simulation_active"] else None
    layers = await get_map_layers_geojson(db, state["effective_level"], target_village_bps=target_bps)
    layers["is_simulation_active"] = state["is_simulation_active"]
    layers["wms_config"] = {
        "url": "https://vsi.esdm.go.id/data/api/public/geohazard/map-layer/wms",
        "default_layer": "stakeholder_pvmbg:Jabar_Zonasi",
        "version": "1.1.1",
        "tiled": True,
    }
    layers["attribution"] = ATTRIBUTION_TEXT
    layers["disclaimer"] = DISCLAIMER_TEXT
    return layers


@router.get("/api/evacuation/nearest")
@limiter.limit("60/minute")
async def get_nearest_evacuation(
    request: Request,
    lat: float = Query(..., ge=-11.5, le=6.5),
    lng: float = Query(..., ge=94.5, le=141.5),
    db: AsyncSession = Depends(get_db),
):
    state = await get_effective_state()
    result = await find_nearest_safe_evacuation(db, lat, lng, state["effective_level"])
    result["is_simulation_active"] = state["is_simulation_active"]
    result["attribution"] = ATTRIBUTION_TEXT
    return result


@router.get("/api/education")
async def list_education_modules(db: AsyncSession = Depends(get_db)):
    rows = (await db.execute(select(EducationModule).order_by(EducationModule.target_level, EducationModule.title))).scalars().all()
    return {
        "modules": [
            {
                "id": str(r.id),
                "title": r.title,
                "target_level": r.target_level,
                "category": r.category,
                "content_md": r.content_md,
                "checklist_json": r.checklist_json,
            }
            for r in rows
        ]
    }


@router.get("/api/iot/devices")
async def list_iot_devices(db: AsyncSession = Depends(get_db)):
    rows = (
        await db.execute(
            select(IotDevice, Village.name, Village.regency, Village.bps_code)
            .join(Village, Village.id == IotDevice.village_id)
            .order_by(IotDevice.device_uid)
        )
    ).all()
    state = await get_effective_state()
    latest_payload = (state["simulation"] or {}).get("latest_mqtt_payload") if state["is_simulation_active"] else None
    return {
        "effective_level": state["effective_level"],
        "is_simulation_active": state["is_simulation_active"],
        "latest_mqtt_payload": latest_payload,
        "devices": [
            {
                "id": str(dev.id),
                "device_uid": dev.device_uid,
                "label": dev.label,
                "status": dev.status,
                "village_name": v_name,
                "regency": regency,
                "village_bps": bps_code,
                "last_seen": dev.last_seen.isoformat(),
            }
            for dev, v_name, regency, bps_code in rows
        ],
    }


@router.get("/api/alerts/logs")
async def get_alert_and_dispatch_logs(limit: int = Query(default=25, ge=1, le=100), db: AsyncSession = Depends(get_db)):
    events = (
        await db.execute(select(AlertEvent).order_by(desc(AlertEvent.created_at)).limit(limit))
    ).scalars().all()
    logs = (
        await db.execute(select(DispatchLog).order_by(desc(DispatchLog.sent_at)).limit(limit * 2))
    ).scalars().all()
    return {
        "events": [
            {
                "id": str(e.id),
                "trigger_type": e.trigger_type,
                "prev_level": e.prev_level,
                "new_level": e.new_level,
                "scenario_title": e.scenario_title,
                "target_village_bps": e.target_village_bps,
                "created_at": e.created_at.isoformat(),
            }
            for e in events
        ],
        "dispatches": [
            {
                "id": str(d.id),
                "alert_event_id": str(d.alert_event_id),
                "channel": d.channel,
                "target_identifier": d.target_identifier,
                "payload_sent": d.payload_sent,
                "delivery_status": d.delivery_status,
                "sent_at": d.sent_at.isoformat(),
            }
            for d in logs
        ],
    }


@router.post("/api/subscribers")
@limiter.limit("20/minute")
async def register_subscriber(request: Request, body: SubscriberCreateRequest, db: AsyncSession = Depends(get_db)):
    village = (await db.execute(select(Village).where(Village.bps_code == body.village_bps))).scalar_one_or_none()
    if not village:
        raise HTTPException(status_code=404, detail="Kode desa tidak ditemukan.")
    sub = Subscriber(
        village_id=village.id,
        platform=body.platform,
        chat_id=body.chat_id,
        full_name=body.full_name,
        is_active=True,
    )
    db.add(sub)
    await db.commit()
    return {
        "id": str(sub.id),
        "message": f"Berhasil mendaftarkan notifikasi {body.platform} untuk Desa {village.name}, Kab. {village.regency}.",
    }


@router.post("/api/webhooks/whatsapp")
@limiter.limit("60/minute")
async def whatsapp_webhook_adapter(request: Request, body: WhatsAppWebhookInbound, db: AsyncSession = Depends(get_db)):
    """Open-source WhatsApp gateway webhook adapter (/status, /rute, /edukasi)."""
    cmd = body.message.strip().lower()
    state = await get_effective_state()
    if cmd.startswith("/status") or "status" in cmd:
        official = state["official"]
        prefix = "[MODE SIMULASI / LATIHAN]\n" if state["is_simulation_active"] else ""
        reply = (
            f"{prefix}Status Gunung Lawu: {official.get('status_label')}\n"
            f"Rekomendasi: {official.get('recommendation')}\n"
            f"Sumber: {ATTRIBUTION_TEXT} (Bukan kanal resmi PVMBG)"
        )
    elif cmd.startswith("/edukasi"):
        reply = "Tas Siaga Bencana: Masker N95, air 3L, makanan siap santap, KTP/KK kedap air, P3K, senter, jaket hangat."
    else:
        reply = (
            "Halo dari SimpulWarga / SiagaLawu Bot! Kirim:\n"
            "- STATUS : cek status terkini Gunung Lawu\n"
            "- EDUKASI : panduan Tas Siaga Bencana\n"
            "Atau buka Web GIS SiagaLawu untuk rute evakuasi terdekat."
        )
    return {"to": body.sender, "reply": reply, "adapter": "whatsapp-open-webhook"}


@router.post("/api/auth/login")
@limiter.limit("20/minute")
async def admin_login(request: Request, body: LoginRequest, db: AsyncSession = Depends(get_db)):
    user = (await db.execute(select(AdminUser).where(AdminUser.username == body.username))).scalar_one_or_none()
    if not user or not verify_password(body.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Username atau password salah.",
        )
    token = create_access_token(
        subject=str(user.id),
        role=user.role,
        village_id=str(user.village_id) if user.village_id else None,
    )
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": {
            "id": str(user.id),
            "username": user.username,
            "role": user.role,
            "display_name": user.display_name,
            "village_id": str(user.village_id) if user.village_id else None,
        },
    }


@router.post("/api/simulation/trigger")
async def simulation_trigger_endpoint(
    body: SimulationTriggerRequest,
    admin: dict = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    """Trigger isolated Simulation Mode (JWT protected, never modifies official MAGMA data)."""
    result = await trigger_simulation(
        session=db,
        level=body.level,
        scenario_title=body.scenario_title,
        admin_user_id=admin.get("sub"),
        target_village_bps=body.target_village_bps,
        recommendation_override=body.recommendation_override,
    )
    return result


@router.post("/api/simulation/reset")
async def simulation_reset_endpoint(
    admin: dict = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    """Reset isolated Simulation Mode back to official MAGMA state."""
    return await reset_simulation(session=db, admin_user_id=admin.get("sub"))


@router.websocket("/ws/updates")
async def websocket_updates(ws: WebSocket):
    await ws_manager.connect(ws)
    try:
        state = await get_effective_state()
        await ws.send_json({"type": "INITIAL_STATE", "data": state})
        while True:
            await ws.receive_text()
    except WebSocketDisconnect:
        ws_manager.disconnect(ws)
