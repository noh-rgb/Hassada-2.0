/*
 * Hassada weighing cart — ESP32 + HX711 firmware
 * ------------------------------------------------
 * Speaks the Hassada Bluetooth Low Energy protocol understood by the app
 * (see src/services/cartProtocol.ts and docs/BLUETOOTH.md).
 *
 *  Hardware
 *   - ESP32 dev board (ESP32-WROOM / DevKit V1, ESP32-S3, ESP32-C3 all work)
 *   - HX711 load-cell amplifier + 1 to 4 load cells (Wheatstone bridge)
 *   - Optional: Li-ion battery with a 100k/100k divider to BATTERY_PIN
 *
 *  Wiring (change the pins below if needed)
 *   HX711 DT  (DOUT) -> GPIO 16
 *   HX711 SCK        -> GPIO 4
 *   HX711 VCC        -> 3V3,  GND -> GND
 *   Battery + -> 100k -> GPIO 34 -> 100k -> GND   (ESP32 classic; any ADC pin)
 *
 *  Arduino IDE
 *   - Board package: "esp32" by Espressif (2.x or 3.x)
 *   - Library: "HX711" by Bogdan Necula (Library Manager)
 *   - BLE uses the library built into the ESP32 core (no extra install)
 *
 *  Protocol (Nordic UART Service, text lines ending with \n)
 *   cart -> phone (TX notify, every 250 ms):  W:12.34;S:1;B:80
 *   phone -> cart (RX write):
 *      T              tare (set to zero)
 *      P              send a reading now
 *      C:<factor>     set calibration factor (saved in flash)
 *      K:<kg>         calibrate with a known weight on the cart (saved in flash)
 *   The same commands work from the USB serial monitor (115200 baud).
 */

#include <Arduino.h>
#include <BLEDevice.h>
#include <BLEServer.h>
#include <BLEUtils.h>
#include <BLE2902.h>
#include <Preferences.h>
#include "HX711.h"

// ---------- Configuration ----------
static const int HX_DOUT_PIN = 16;
static const int HX_SCK_PIN = 4;
static const int BATTERY_PIN = 34;      // set to -1 if no battery measurement
static const int LED_PIN = 2;           // on-board LED (-1 to disable)
static const float BATTERY_DIVIDER = 2.0f;  // 100k/100k divider
static const float BATTERY_EMPTY_V = 3.3f;
static const float BATTERY_FULL_V = 4.2f;
static const float DEFAULT_CAL_FACTOR = -7050.0f;  // replace after calibration
static const uint32_t SEND_INTERVAL_MS = 250;
static const float STABLE_TOLERANCE_KG = 0.02f;
static const int STABLE_WINDOW = 4;
static const float MAX_KG = 300.0f;     // overload limit of your load cells

// Nordic UART Service UUIDs (must match the app)
#define NUS_SERVICE_UUID "6e400001-b5a3-f393-e0a9-e50e24dcca9e"
#define NUS_RX_UUID      "6e400002-b5a3-f393-e0a9-e50e24dcca9e"
#define NUS_TX_UUID      "6e400003-b5a3-f393-e0a9-e50e24dcca9e"
#define BATTERY_SERVICE_UUID (uint16_t)0x180F
#define BATTERY_LEVEL_UUID   (uint16_t)0x2A19

// ---------- State ----------
HX711 scale;
Preferences prefs;
BLEServer* server = nullptr;
BLECharacteristic* txChar = nullptr;
BLECharacteristic* batteryChar = nullptr;
volatile bool deviceConnected = false;
bool wasConnected = false;
volatile bool sendNow = false;
String pendingCommand;
float calFactor = DEFAULT_CAL_FACTOR;
float recent[STABLE_WINDOW];
int recentCount = 0;
uint32_t lastSend = 0;
uint32_t lastBattery = 0;
uint8_t batteryPercent = 100;

// ---------- Helpers ----------
uint8_t readBatteryPercent() {
  if (BATTERY_PIN < 0) return 100;
  uint32_t mv = 0;
  for (int i = 0; i < 8; i++) mv += analogReadMilliVolts(BATTERY_PIN);
  float v = (mv / 8.0f) / 1000.0f * BATTERY_DIVIDER;
  float pct = (v - BATTERY_EMPTY_V) / (BATTERY_FULL_V - BATTERY_EMPTY_V) * 100.0f;
  return (uint8_t)constrain((int)pct, 0, 100);
}

bool isStable(float kg) {
  if (recentCount < STABLE_WINDOW) {
    recent[recentCount++] = kg;
  } else {
    for (int i = 1; i < STABLE_WINDOW; i++) recent[i - 1] = recent[i];
    recent[STABLE_WINDOW - 1] = kg;
  }
  if (recentCount < STABLE_WINDOW) return false;
  float mn = recent[0], mx = recent[0];
  for (int i = 1; i < STABLE_WINDOW; i++) {
    mn = min(mn, recent[i]);
    mx = max(mx, recent[i]);
  }
  return (mx - mn) <= STABLE_TOLERANCE_KG;
}

void sendLine(const String& line) {
  Serial.println(line);
  if (!deviceConnected || !txChar) return;
  String out = line + "\n";  // max ~20 bytes, fits the default BLE packet
  txChar->setValue((uint8_t*)out.c_str(), out.length());
  txChar->notify();
}

void handleCommand(String cmd) {
  cmd.trim();
  if (cmd.length() == 0) return;
  char c = toupper(cmd.charAt(0));
  if (c == 'T') {
    scale.tare(10);
    recentCount = 0;
    sendLine("I:TARE");
  } else if (c == 'P') {
    sendNow = true;
  } else if (c == 'C' && cmd.indexOf(':') > 0) {
    float f = cmd.substring(cmd.indexOf(':') + 1).toFloat();
    if (f != 0) {
      calFactor = f;
      scale.set_scale(calFactor);
      prefs.putFloat("cal", calFactor);
      sendLine("I:CAL=" + String(calFactor, 1));
    }
  } else if (c == 'K' && cmd.indexOf(':') > 0) {
    // Put a known weight on the cart, then send K:<kg> (e.g. K:10)
    float known = cmd.substring(cmd.indexOf(':') + 1).toFloat();
    if (known > 0) {
      scale.set_scale(1.0f);
      float raw = scale.get_units(20);
      calFactor = raw / known;
      scale.set_scale(calFactor);
      prefs.putFloat("cal", calFactor);
      sendLine("I:CAL=" + String(calFactor, 1));
    }
  }
}

// ---------- BLE callbacks ----------
class ServerCallbacks : public BLEServerCallbacks {
  void onConnect(BLEServer*) override { deviceConnected = true; sendNow = true; }
  void onDisconnect(BLEServer*) override { deviceConnected = false; }
};

class RxCallbacks : public BLECharacteristicCallbacks {
  void onWrite(BLECharacteristic* ch) override {
    // getValue() returns std::string on core 2.x and String on core 3.x — c_str() works for both.
    String v = String(ch->getValue().c_str());
    if (!v.endsWith("\n")) v += "\n";  // tools like nRF Connect send commands without a newline
    // Commands are handled in loop() to keep the BLE task short.
    pendingCommand += v;
  }
};

void startBle() {
  // Unique name from the chip's MAC address, e.g. "Hassada-Cart-A1B2".
  uint64_t mac = ESP.getEfuseMac();
  char name[24];
  snprintf(name, sizeof(name), "Hassada-Cart-%04X", (unsigned)((mac >> 32) & 0xFFFF));

  BLEDevice::init(name);
  server = BLEDevice::createServer();
  server->setCallbacks(new ServerCallbacks());

  BLEService* nus = server->createService(NUS_SERVICE_UUID);
  txChar = nus->createCharacteristic(NUS_TX_UUID, BLECharacteristic::PROPERTY_NOTIFY);
  txChar->addDescriptor(new BLE2902());
  BLECharacteristic* rx = nus->createCharacteristic(
      NUS_RX_UUID, BLECharacteristic::PROPERTY_WRITE | BLECharacteristic::PROPERTY_WRITE_NR);
  rx->setCallbacks(new RxCallbacks());
  nus->start();

  BLEService* bat = server->createService(BLEUUID(BATTERY_SERVICE_UUID));
  batteryChar = bat->createCharacteristic(BLEUUID(BATTERY_LEVEL_UUID),
                                          BLECharacteristic::PROPERTY_READ | BLECharacteristic::PROPERTY_NOTIFY);
  batteryChar->addDescriptor(new BLE2902());
  batteryChar->setValue(&batteryPercent, 1);
  bat->start();

  BLEAdvertising* adv = BLEDevice::getAdvertising();
  adv->addServiceUUID(NUS_SERVICE_UUID);
  adv->setScanResponse(true);  // the name goes in the scan response (128-bit UUID fills the advert)
  BLEDevice::startAdvertising();
  Serial.printf("Advertising as %s\n", name);
}

// ---------- Arduino ----------
void setup() {
  Serial.begin(115200);
  if (LED_PIN >= 0) pinMode(LED_PIN, OUTPUT);

  prefs.begin("hassada", false);
  calFactor = prefs.getFloat("cal", DEFAULT_CAL_FACTOR);

  scale.begin(HX_DOUT_PIN, HX_SCK_PIN);
  scale.set_scale(calFactor);
  scale.tare(20);  // the cart must be empty at power-on

  batteryPercent = readBatteryPercent();
  startBle();
}

void loop() {
  // Serial commands (USB) for calibration without the phone.
  while (Serial.available()) pendingCommand += (char)Serial.read();
  int nl;
  while ((nl = pendingCommand.indexOf('\n')) >= 0) {
    String cmd = pendingCommand.substring(0, nl);
    pendingCommand.remove(0, nl + 1);
    handleCommand(cmd);
  }
  if (pendingCommand.length() > 64) pendingCommand = "";

  // Restart advertising after a disconnect so the phone can reconnect.
  if (!deviceConnected && wasConnected) {
    delay(300);
    BLEDevice::startAdvertising();
    wasConnected = false;
  }
  if (deviceConnected) wasConnected = true;

  // Status LED: blinking = waiting for phone, solid = connected.
  if (LED_PIN >= 0) digitalWrite(LED_PIN, deviceConnected ? HIGH : ((millis() / 500) % 2));

  uint32_t now = millis();
  if (now - lastBattery > 30000) {
    lastBattery = now;
    batteryPercent = readBatteryPercent();
    if (batteryChar) {
      batteryChar->setValue(&batteryPercent, 1);
      if (deviceConnected) batteryChar->notify();
    }
  }

  if ((now - lastSend >= SEND_INTERVAL_MS || sendNow) && scale.is_ready()) {
    lastSend = now;
    sendNow = false;
    float kg = scale.get_units(3);
    if (kg > MAX_KG) {
      sendLine("E:OVERLOAD");
      return;
    }
    if (kg < 0.0f) kg = 0.0f;  // small negative drift after tare
    bool stable = isStable(kg);
    char line[24];
    snprintf(line, sizeof(line), "W:%.2f;S:%d;B:%d", kg, stable ? 1 : 0, batteryPercent);
    sendLine(String(line));
  }
}
