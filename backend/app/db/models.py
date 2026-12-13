"""SQLAlchemy + GeoAlchemy2 models matching the PostGIS ERD."""

import uuid
from datetime import datetime, timezone

from geoalchemy2 import Geometry
from sqlalchemy import Boolean, DateTime, Float, ForeignKey, Integer, String, Text
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class Base(DeclarativeBase):
    pass


class VolcanoStatus(Base):
    __tablename__ = "volcano_status"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    volcano_code: Mapped[str] = mapped_column(String(20), nullable=False, index=True)
    volcano_name: Mapped[str] = mapped_column(String(100), nullable=False)
    activity_level: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    status_label: Mapped[str] = mapped_column(String(80), nullable=False)
    var_noticenumber: Mapped[str | None] = mapped_column(String(64), nullable=True)
    visual_summary: Mapped[str | None] = mapped_column(Text, nullable=True)
    seismic_summary: Mapped[str | None] = mapped_column(Text, nullable=True)
    recommendation: Mapped[str | None] = mapped_column(Text, nullable=True)
    is_simulation: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False, index=True)
    source_updated_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    fetched_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow)


class HazardZone(Base):
    __tablename__ = "hazard_zones"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    zone_code: Mapped[str] = mapped_column(String(32), unique=True, nullable=False)
    min_alert_level: Mapped[int] = mapped_column(Integer, nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    source_type: Mapped[str] = mapped_column(String(32), nullable=False, default="LOCAL_KRB")
    geom = mapped_column(Geometry(geometry_type="MULTIPOLYGON", srid=4326), nullable=False)


class Village(Base):
    __tablename__ = "villages"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    bps_code: Mapped[str] = mapped_column(String(20), unique=True, nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    district: Mapped[str] = mapped_column(String(120), nullable=False)
    regency: Mapped[str] = mapped_column(String(120), nullable=False, index=True)
    province: Mapped[str] = mapped_column(String(120), nullable=False)
    population_est: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    geom = mapped_column(Geometry(geometry_type="MULTIPOLYGON", srid=4326), nullable=False)

    subscribers: Mapped[list["Subscriber"]] = relationship(back_populates="village")
    iot_devices: Mapped[list["IotDevice"]] = relationship(back_populates="village")


class Subscriber(Base):
    __tablename__ = "subscribers"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    village_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("villages.id", ondelete="CASCADE"), nullable=False, index=True)
    platform: Mapped[str] = mapped_column(String(16), nullable=False, default="TG")
    chat_id: Mapped[str] = mapped_column(String(128), nullable=False, index=True)
    full_name: Mapped[str] = mapped_column(String(120), nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow)

    village: Mapped["Village"] = relationship(back_populates="subscribers")


class IotDevice(Base):
    __tablename__ = "iot_devices"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    village_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("villages.id", ondelete="CASCADE"), nullable=False, index=True)
    device_uid: Mapped[str] = mapped_column(String(64), unique=True, nullable=False)
    label: Mapped[str] = mapped_column(String(120), nullable=False)
    location = mapped_column(Geometry(geometry_type="POINT", srid=4326), nullable=False)
    status: Mapped[str] = mapped_column(String(32), nullable=False, default="ONLINE")
    last_seen: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow)

    village: Mapped["Village"] = relationship(back_populates="iot_devices")


class AssemblyAndFacility(Base):
    __tablename__ = "assembly_and_facilities"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    village_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("villages.id", ondelete="SET NULL"), nullable=True)
    name: Mapped[str] = mapped_column(String(160), nullable=False)
    type: Mapped[str] = mapped_column(String(32), nullable=False, index=True)
    regency: Mapped[str] = mapped_column(String(80), nullable=False)
    capacity: Mapped[int] = mapped_column(Integer, nullable=False, default=200)
    is_safe_zone: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    geom = mapped_column(Geometry(geometry_type="POINT", srid=4326), nullable=False)


class EvacuationRoute(Base):
    __tablename__ = "evacuation_routes"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    village_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("villages.id", ondelete="CASCADE"), nullable=False, index=True)
    facility_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("assembly_and_facilities.id", ondelete="CASCADE"), nullable=False)
    route_name: Mapped[str] = mapped_column(String(160), nullable=False)
    safe_for_level: Mapped[int] = mapped_column(Integer, nullable=False, default=4)
    distance_km: Mapped[float] = mapped_column(Float, nullable=False)
    geom = mapped_column(Geometry(geometry_type="LINESTRING", srid=4326), nullable=False)


class AlertEvent(Base):
    __tablename__ = "alert_events"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    volcano_status_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("volcano_status.id", ondelete="SET NULL"), nullable=True)
    trigger_type: Mapped[str] = mapped_column(String(16), nullable=False)  # AUTO | SIM
    prev_level: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    new_level: Mapped[int] = mapped_column(Integer, nullable=False)
    scenario_title: Mapped[str] = mapped_column(String(200), nullable=False)
    target_village_bps: Mapped[str | None] = mapped_column(String(32), nullable=True)
    created_by: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow)


class DispatchLog(Base):
    __tablename__ = "dispatch_logs"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    alert_event_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("alert_events.id", ondelete="CASCADE"), nullable=False, index=True)
    channel: Mapped[str] = mapped_column(String(16), nullable=False)  # TG | WA | MQTT
    target_identifier: Mapped[str] = mapped_column(String(160), nullable=False)
    payload_sent: Mapped[str] = mapped_column(Text, nullable=False)
    delivery_status: Mapped[str] = mapped_column(String(32), nullable=False, default="SENT")
    sent_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow)


class AdminUser(Base):
    __tablename__ = "admin_users"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    username: Mapped[str] = mapped_column(String(64), unique=True, nullable=False, index=True)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    role: Mapped[str] = mapped_column(String(32), nullable=False)  # PEMDES | SEKOLAH | BPBD | SUPERADMIN
    display_name: Mapped[str] = mapped_column(String(120), nullable=False)
    village_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("villages.id", ondelete="SET NULL"), nullable=True)


class EducationModule(Base):
    __tablename__ = "education_modules"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    title: Mapped[str] = mapped_column(String(160), nullable=False)
    target_level: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    category: Mapped[str] = mapped_column(String(32), nullable=False)  # MITIGASI | TAS_SIAGA | SIMULASI_SEKOLAH
    content_md: Mapped[str] = mapped_column(Text, nullable=False)
    checklist_json: Mapped[list | dict | None] = mapped_column(JSONB, nullable=True)
