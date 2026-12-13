#!/usr/bin/env python3
"""Virtual CLI IoT Node Simulator subscribing to Eclipse Mosquitto MQTT."""

import json
import os
import sys

import paho.mqtt.client as mqtt

MQTT_HOST = os.getenv("MQTT_HOST", "localhost")
MQTT_PORT = int(os.getenv("MQTT_PORT", "1883"))
TOPIC = os.getenv("MQTT_TOPIC", "siagalawu/alert/broadcast")


def on_connect(client, userdata, flags, reason_code, properties=None):
    print(f"[IoT Virtual Node] Terhubung ke {MQTT_HOST}:{MQTT_PORT} (rc={reason_code})")
    client.subscribe(TOPIC)
    print(f"[IoT Virtual Node] Subscribe topik: {TOPIC}")


def on_message(client, userdata, msg):
    try:
        data = json.loads(msg.payload.decode("utf-8"))
        print("\n" + "=" * 48)
        print(f" MODE   : {data.get('mode')} | LEVEL: {data.get('level')} ({data.get('status')})")
        print(f" LED    : {data.get('led_color')} | SIRINE: {data.get('siren_pattern')}")
        print(f" LCD L1 : [{data.get('lcd_line1', ''):<16}]")
        print(f" LCD L2 : [{data.get('lcd_line2', ''):<16}]")
        print(f" WAKTU  : {data.get('timestamp_wib')}")
        print("=" * 48)
    except Exception as exc:
        print(f"Pesan mentah ({msg.topic}): {msg.payload} ({exc})")


def main():
    client = mqtt.Client(mqtt.CallbackAPIVersion.VERSION2)
    client.on_connect = on_connect
    client.on_message = on_message
    client.connect(MQTT_HOST, MQTT_PORT, keepalive=60)
    try:
        client.loop_forever()
    except KeyboardInterrupt:
        print("\nSimulator dihentikan.")
        sys.exit(0)


if __name__ == "__main__":
    main()
