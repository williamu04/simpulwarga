"""Unit & compliance tests for SimpulWarga / SiagaLawu backend."""

import pytest
from fastapi.testclient import TestClient

from app.core.security import create_access_token, hash_password, verify_password
from app.services.magma_client import ATTRIBUTION_TEXT, DISCLAIMER_TEXT
from app.services.mqtt_service import build_iot_payload
from app.services.notifier import format_citizen_alert_message


def test_password_hashing_and_jwt():
    pw_hash = hash_password("bpbdlawu2026")
    assert verify_password("bpbdlawu2026", pw_hash) is True
    assert verify_password("wrong", pw_hash) is False
    token = create_access_token(subject="user-1", role="BPBD")
    assert isinstance(token, str) and len(token) > 20


def test_iot_payload_simulation_vs_official():
    sim = build_iot_payload("evt-1", "SIMULATION", 3, ["Karanganyar", "Magetan"], "Latihan Siaga")
    assert sim["mode"] == "SIMULATION"
    assert sim["level"] == 3
    assert sim["led_color"] == "ORANGE"
    assert sim["siren_pattern"] == "CONTINUOUS_PULSE"
    assert sim["lcd_line1"].startswith("[SIM]")

    off = build_iot_payload("evt-2", "OFFICIAL", 1, ["Karanganyar", "Magetan"])
    assert off["mode"] == "OFFICIAL"
    assert off["siren_pattern"] == "SILENT"
    assert off["led_color"] == "GREEN"


def test_citizen_message_has_mandatory_attribution_and_simulation_tag():
    msg = format_citizen_alert_message(
        mode="SIMULATION",
        volcano_name="Gunung Lawu",
        status_label="Level III (Siaga)",
        village_name="Gondosuli",
        regency="Karanganyar",
        hazard_zone="KRB-II",
        recommendation="Evakuasi ke titik kumpul aman.",
        nearest_assembly_name="Lapangan Karangpandan",
        nearest_assembly_coords="-7.6130, 111.0640",
        maps_url="https://www.google.com/maps/dir/?api=1&destination=-7.613,111.064",
    )
    assert "[SIMULASI LATIHAN]" in msg
    assert ATTRIBUTION_TEXT in msg
    assert "bukan kanal peringatan resmi pvmbg" in msg.lower()
    assert "Lapangan Karangpandan" in msg
    assert "Gondosuli" in msg


def test_attribution_constants():
    assert ATTRIBUTION_TEXT == "MAGMA Indonesia, PVMBG"
    assert "bukan kanal peringatan resmi PVMBG" in DISCLAIMER_TEXT


def test_unauthenticated_simulation_rejected():
    from fastapi import FastAPI
    from app.api.routes import router

    test_app = FastAPI()
    test_app.include_router(router)
    client = TestClient(test_app)

    resp = client.post("/api/simulation/trigger", json={"level": 3, "scenario_title": "Test"})
    assert resp.status_code == 401

    resp_reset = client.post("/api/simulation/reset")
    assert resp_reset.status_code == 401
