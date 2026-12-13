"""MQTT publisher service for Village & School IoT EWS nodes (Eclipse Mosquitto)."""

import json
import logging
from datetime import datetime, timedelta, timezone
from typing import Any

import paho.mqtt.publish as mqtt_publish

from app.core.config import get_settings

logger = logging.getLogger(__name__)
WIB = timezone(timedelta(hours=7))

LEVEL_IOT_PROFILE = {
    1: {
        "status": "Level I (Normal)",
        "siren_pattern": "SILENT",
        "led_color": "GREEN",
        "lcd_line1": "LAWU NORMAL LV.1",
        "lcd_line2": "PANTAU MAGMA",
    },
    2: {
        "status": "Level II (Waspada)",
        "siren_pattern": "INTERMITTENT_BEEP",
        "led_color": "YELLOW",
        "lcd_line1": "WASPADA LEVEL II",
        "lcd_line2": "SIAP TAS SIAGA",
    },
    3: {
        "status": "Level III (Siaga)",
        "siren_pattern": "CONTINUOUS_PULSE",
        "led_color": "ORANGE",
        "lcd_line1": "SIAGA LEVEL III",
        "lcd_line2": "EVAKUASI KE POSKO",
    },
    4: {
        "status": "Level IV (Awas)",
        "siren_pattern": "EMERGENCY_RAPID",
        "led_color": "RED",
        "lcd_line1": "AWAS LEVEL IV!",
        "lcd_line2": "EVAKUASI SEGERA",
    },
}


def build_iot_payload(
    event_id: str,
    mode: str,
    level: int,
    target_regencies: list[str],
    scenario_title: str | None = None,
) -> dict[str, Any]:
    profile = LEVEL_IOT_PROFILE.get(level, LEVEL_IOT_PROFILE[1])
    lcd1 = "[SIM] " + profile["lcd_line1"][:10] if mode == "SIMULATION" else profile["lcd_line1"]
    return {
        "event_id": event_id,
        "mode": mode,  # OFFICIAL | SIMULATION
        "volcano": "Gunung Lawu",
        "level": level,
        "status": profile["status"],
        "scenario_title": scenario_title or profile["status"],
        "target_regencies": target_regencies,
        "siren_pattern": profile["siren_pattern"] if level >= 2 else "SILENT",
        "led_color": profile["led_color"],
        "lcd_line1": lcd1[:16],
        "lcd_line2": profile["lcd_line2"][:16],
        "timestamp_wib": datetime.now(WIB).isoformat(),
    }


def publish_alert_mqtt(topic_suffix: str, payload: dict[str, Any]) -> bool:
    """Publish JSON alert payload synchronously to Mosquitto (called via threadpool or helper)."""
    settings = get_settings()
    topic = f"{settings.MQTT_TOPIC_PREFIX}/{topic_suffix.lstrip('/')}"
    try:
        mqtt_publish.single(
            topic=topic,
            payload=json.dumps(payload),
            hostname=settings.MQTT_HOST,
            port=settings.MQTT_PORT,
            qos=1,
            retain=True,
        )
        return True
    except Exception as exc:
        logger.warning("Gagal publish MQTT ke %s (%s:%s): %s", topic, settings.MQTT_HOST, settings.MQTT_PORT, exc)
        return False
