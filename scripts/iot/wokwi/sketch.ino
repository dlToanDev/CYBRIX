// CyberGuard IoT Lab — SIMULATED. No CyberGuard/API service token belongs here.
// Works offline in the Wokwi Serial Monitor. For the local adapter, enable
// Private Gateway and copy the temporary pairing key from http://127.0.0.1:3210.
#include <WiFi.h>
#include <HTTPClient.h>
#include <esp_system.h>

const char* BRIDGE_URL = "http://host.wokwi.internal:3210/api/reading";
const char* DEMO_KEY = ""; // Temporary local demo key; not CG_SEATSYNC_TOKEN.
const char* SEATS[] = {"S-08", "S-09"};
const int TRIG[] = {18, 22};
const int ECHO[] = {19, 23};
const int LED[] = {25, 26};
uint32_t bootId;
uint32_t sequence = 0;
unsigned long lastSample = 0;
unsigned long lastWifiAttempt = 0;

float distanceCm(int index) {
  digitalWrite(TRIG[index], LOW);
  delayMicroseconds(2);
  digitalWrite(TRIG[index], HIGH);
  delayMicroseconds(10);
  digitalWrite(TRIG[index], LOW);
  const unsigned long duration = pulseIn(ECHO[index], HIGH, 30000UL);
  return duration == 0 ? -1.0f : duration / 58.0f;
}

void setup() {
  Serial.begin(115200);
  bootId = esp_random();
  for (int i = 0; i < 2; i++) {
    pinMode(TRIG[i], OUTPUT); pinMode(ECHO[i], INPUT); pinMode(LED[i], OUTPUT);
  }
  Serial.println("CyberGuard ESP32 + HC-SR04 | SIMULATED");
  Serial.println("Change distance with the HC-SR04 slider. API token stays on the local adapter.");
  WiFi.begin("Wokwi-GUEST", "", 6);
}

void loop() {
  if (WiFi.status() != WL_CONNECTED && millis() - lastWifiAttempt >= 10000UL) {
    lastWifiAttempt = millis(); WiFi.disconnect(); WiFi.begin("Wokwi-GUEST", "", 6);
  }
  if (millis() - lastSample < 1000UL) { delay(10); return; }
  lastSample = millis();
  for (int i = 0; i < 2; i++) {
    float cm = distanceCm(i);
    const bool valid = cm >= 2.0f && cm <= 400.0f;
    digitalWrite(LED[i], valid && cm <= 70.0f ? HIGH : LOW);
    char readingId[96];
    snprintf(readingId, sizeof(readingId), "esp32-%08lx-%lu-%s", (unsigned long)bootId, (unsigned long)sequence++, SEATS[i]);
    String payload = String("{\"device_id\":\"esp32-iot-demo\",\"reading_id\":\"") + readingId + "\",\"seat_id\":\"" + SEATS[i] + "\",\"distance_cm\":" + (valid ? String(cm, 1) : String("null")) + "}";
    Serial.println(payload);
    if (DEMO_KEY[0] && WiFi.status() == WL_CONNECTED) {
      HTTPClient http;
      http.setTimeout(2500);
      http.begin(BRIDGE_URL);
      http.addHeader("Content-Type", "application/json");
      http.addHeader("X-IoT-Demo-Key", DEMO_KEY);
      int status = http.POST(payload);
      Serial.printf("Adapter status: %d\n", status); // Never log credentials or response bodies.
      http.end();
    }
    delay(70); // Separate the two ultrasonic measurements.
  }
}
