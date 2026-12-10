/*
 * ESP32-Scale -> Hassada app (Bluetooth Low Energy)
 * Based on your sketch: same pins (32/33), same HX711 library (Rob Tillaart), same calibration weight.
 *
 * Changes:
 *  - BluetoothSerial (classic) replaced by BLE (Nordic UART) -> works with the Hassada app (Android + iPhone)
 *  - No PC needed: tares automatically at power-on (cart must be empty), calibration saved in flash
 *  - Sends the weight continuously in kg, 4 times per second: "W:12.35;S:1"
 *
 * Commands (from the app, nRF Connect, or the Serial Monitor at 115200, with "Newline"):
 *   T        tare (set to zero)
 *   K        calibrate with KNOWN_WEIGHT on the scale (100 g by default)
 *   K:0.5    calibrate with another known weight, in kg (0.5 = 500 g)
 *   P        send a reading now
 */

#include <Arduino.h>
#include <BLEDevice.h>
#include <BLEServer.h>
#include <BLEUtils.h>
#include <BLE2902.h>
#include <Preferences.h>
#include "HX711.h"

HX711 scale;
Preferences prefs;

const uint8_t dataPin = 32;
const uint8_t clockPin = 33;

const float KNOWN_WEIGHT = 100.0;  // g, your calibration weight
const float MIN_WEIGHT = 20.0;     // g, below this = empty (sent as 0)
const float STABLE_TOL = 5.0;      // g, max change between readings
const int   STABLE_N   = 5;        // consecutive stable readings needed
const uint32_t SEND_MS = 250;

#define NUS_SERVICE_UUID "6e400001-b5a3-f393-e0a9-e50e24dcca9e"
#define NUS_RX_UUID      "6e400002-b5a3-f393-e0a9-e50e24dcca9e"
#define NUS_TX_UUID      "6e400003-b5a3-f393-e0a9-e50e24dcca9e"

BLECharacteristic *txChar = nullptr;
volatile bool connected = false;
bool wasConnected = false;
String pending;

float last = 0;
int stableCount = 0;
uint32_t lastSend = 0;
bool sendNow = false;

void send(const String &line)
{
  Serial.println(line);
  if (!connected || !txChar) return;
  String out = line + "\n";
  txChar->setValue((uint8_t *)out.c_str(), out.length());
  txChar->notify();
}

void calibrate(float grams)
{
  scale.calibrate_scale(grams, 20);
  prefs.putFloat("scale", scale.get_scale());
  send("I:CAL OK");
}

void handleCommand(String cmd)
{
  cmd.trim();
  if (cmd.length() == 0) return;
  char c = toupper(cmd.charAt(0));
  if (c == 'T') {
    scale.tare(20);
    stableCount = 0;
    send("I:TARE");
  } else if (c == 'P') {
    sendNow = true;
  } else if (c == 'K') {
    int colon = cmd.indexOf(':');
    float grams = colon > 0 ? cmd.substring(colon + 1).toFloat() * 1000.0 : KNOWN_WEIGHT;
    if (grams > 0) calibrate(grams);
  }
}

class ServerCB : public BLEServerCallbacks {
  void onConnect(BLEServer *) override { connected = true; sendNow = true; }
  void onDisconnect(BLEServer *) override { connected = false; }
};

class RxCB : public BLECharacteristicCallbacks {
  void onWrite(BLECharacteristic *ch) override {
    String v = String(ch->getValue().c_str());
    if (!v.endsWith("\n")) v += "\n";
    pending += v;  // handled in loop()
  }
};

void setup()
{
  Serial.begin(115200);
  scale.begin(dataPin, clockPin);

  prefs.begin("scale", false);
  float factor = prefs.getFloat("scale", 0);
  if (factor != 0) {
    scale.set_scale(factor);
    Serial.println("Calibration loaded from flash.");
  } else {
    Serial.println("Not calibrated yet: put 100 g on the scale and send K.");
  }
  scale.tare(20);  // the scale must be empty at power-on
  Serial.println("Tare done.");

  BLEDevice::init("ESP32-Scale");
  BLEServer *server = BLEDevice::createServer();
  server->setCallbacks(new ServerCB());
  BLEService *nus = server->createService(NUS_SERVICE_UUID);
  txChar = nus->createCharacteristic(NUS_TX_UUID, BLECharacteristic::PROPERTY_NOTIFY);
  txChar->addDescriptor(new BLE2902());
  BLECharacteristic *rx = nus->createCharacteristic(
      NUS_RX_UUID, BLECharacteristic::PROPERTY_WRITE | BLECharacteristic::PROPERTY_WRITE_NR);
  rx->setCallbacks(new RxCB());
  nus->start();

  BLEAdvertising *adv = BLEDevice::getAdvertising();
  adv->addServiceUUID(NUS_SERVICE_UUID);
  adv->setScanResponse(true);
  BLEDevice::startAdvertising();
  Serial.println("Bluetooth LE ready: ESP32-Scale");
}

void loop()
{
  while (Serial.available()) pending += (char)Serial.read();
  int nl;
  while ((nl = pending.indexOf('\n')) >= 0) {
    String cmd = pending.substring(0, nl);
    pending.remove(0, nl + 1);
    handleCommand(cmd);
  }
  if (pending.length() > 64) pending = "";

  // Advertise again after the phone disconnects.
  if (!connected && wasConnected) {
    delay(300);
    BLEDevice::startAdvertising();
  }
  wasConnected = connected;

  if (!scale.is_ready()) return;
  uint32_t now = millis();
  if (now - lastSend < SEND_MS && !sendNow) return;
  lastSend = now;
  sendNow = false;

  float w = scale.get_units(5);  // grams
  if (w < MIN_WEIGHT) w = 0;
  stableCount = (fabs(w - last) < STABLE_TOL) ? stableCount + 1 : 0;
  last = w;
  bool stable = stableCount >= STABLE_N;

  char line[24];
  snprintf(line, sizeof(line), "W:%.2f;S:%d", w / 1000.0, stable ? 1 : 0);  // kg for the app
  send(String(line));
}
