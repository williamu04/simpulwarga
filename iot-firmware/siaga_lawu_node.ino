/*
 * SimpulWarga / SiagaLawu - ESP32 Early Warning System (EWS) Node Firmware
 * Hardware: ESP32 DevKit v1 + Buzzer/Sirine + LED RGB + LCD I2C 16x2
 * License: MIT
 */

#include <WiFi.h>
#include <PubSubClient.h>
#include <ArduinoJson.h>
#include <Wire.h>
#include <LiquidCrystal_I2C.h>

// --- Konfigurasi WiFi & Broker MQTT (Sesuaikan saat deploy lapangan) ---
const char* WIFI_SSID     = "NAMA_WIFI_POSKO_DESA";
const char* WIFI_PASSWORD = "PASSWORD_WIFI_POSKO";
const char* MQTT_BROKER   = "192.168.1.100";
const int   MQTT_PORT     = 1883;
const char* VILLAGE_BPS   = "3313072001"; // Contoh: Desa Gondosuli, Tawangmangu

// --- Pinout Hardware ---
const int PIN_BUZZER  = 18;
const int PIN_LED_R   = 25;
const int PIN_LED_G   = 26;
const int PIN_LED_B   = 27;

LiquidCrystal_I2C lcd(0x27, 16, 2);
WiFiClient espClient;
PubSubClient mqtt(espClient);

String currentSirenPattern = "SILENT";
unsigned long lastBlinkMs = 0;
bool sirenState = false;

void setLedColor(const String& color) {
  digitalWrite(PIN_LED_R, LOW);
  digitalWrite(PIN_LED_G, LOW);
  digitalWrite(PIN_LED_B, LOW);

  if (color == "GREEN") {
    digitalWrite(PIN_LED_G, HIGH);
  } else if (color == "YELLOW") {
    digitalWrite(PIN_LED_R, HIGH);
    digitalWrite(PIN_LED_G, HIGH);
  } else if (color == "ORANGE") {
    digitalWrite(PIN_LED_R, HIGH);
    analogWrite(PIN_LED_G, 64);
  } else if (color == "RED") {
    digitalWrite(PIN_LED_R, HIGH);
  }
}

void updateLcd(const String& line1, const String& line2) {
  lcd.clear();
  lcd.setCursor(0, 0);
  lcd.print(line1.substring(0, 16));
  lcd.setCursor(0, 1);
  lcd.print(line2.substring(0, 16));
}

void onMqttMessage(char* topic, byte* payload, unsigned int length) {
  StaticJsonDocument<512> doc;
  DeserializationError err = deserializeJson(doc, payload, length);
  if (err) {
    Serial.print("JSON parse error: ");
    Serial.println(err.c_str());
    return;
  }

  String mode      = doc["mode"] | "OFFICIAL";
  int level        = doc["level"] | 1;
  String ledColor  = doc["led_color"] | "GREEN";
  currentSirenPattern = doc["siren_pattern"] | "SILENT";
  String lcdLine1  = doc["lcd_line1"] | "LAWU NORMAL LV.1";
  String lcdLine2  = doc["lcd_line2"] | "PANTAU MAGMA";

  Serial.printf("[%s] Level %d | LED=%s | Siren=%s\n", mode.c_str(), level, ledColor.c_str(), currentSirenPattern.c_str());
  setLedColor(ledColor);
  updateLcd(lcdLine1, lcdLine2);
}

void reconnectMqtt() {
  while (!mqtt.connected()) {
    String clientId = "SiagaLawu-ESP32-" + String(VILLAGE_BPS);
    if (mqtt.connect(clientId.c_str())) {
      mqtt.subscribe("siagalawu/alert/broadcast");
      String villageTopic = "siagalawu/desa/" + String(VILLAGE_BPS) + "/alert";
      mqtt.subscribe(villageTopic.c_str());
      Serial.println("Terhubung ke Broker MQTT SimpulWarga.");
    } else {
      delay(3000);
    }
  }
}

void handleSirenPattern() {
  unsigned long now = millis();
  if (currentSirenPattern == "SILENT") {
    noTone(PIN_BUZZER);
    return;
  }
  unsigned long interval = 1000;
  int freq = 1800;
  if (currentSirenPattern == "INTERMITTENT_BEEP") {
    interval = 800;
    freq = 1400;
  } else if (currentSirenPattern == "CONTINUOUS_PULSE") {
    interval = 350;
    freq = 2100;
  } else if (currentSirenPattern == "EMERGENCY_RAPID") {
    interval = 150;
    freq = 2600;
  }

  if (now - lastBlinkMs >= interval) {
    lastBlinkMs = now;
    sirenState = !sirenState;
    if (sirenState) {
      tone(PIN_BUZZER, freq);
    } else {
      noTone(PIN_BUZZER);
    }
  }
}

void setup() {
  Serial.begin(115200);
  pinMode(PIN_BUZZER, OUTPUT);
  pinMode(PIN_LED_R, OUTPUT);
  pinMode(PIN_LED_G, OUTPUT);
  pinMode(PIN_LED_B, OUTPUT);

  lcd.init();
  lcd.backlight();
  updateLcd("SIAGALAWU EWS", "MENGHUBUNGKAN...");

  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }

  mqtt.setServer(MQTT_BROKER, MQTT_PORT);
  mqtt.setCallback(onMqttMessage);
  setLedColor("GREEN");
  updateLcd("LAWU NORMAL LV.1", "ONLINE READY");
}

void loop() {
  if (!mqtt.connected()) {
    reconnectMqtt();
  }
  mqtt.loop();
  handleSirenPattern();
}
