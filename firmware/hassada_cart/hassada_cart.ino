/*
 * Hassada cart — ESP32 firmware: weighing + driving
 * --------------------------------------------------
 * Weighing: speaks the Hassada Bluetooth Low Energy protocol understood by the app
 * (see src/services/cartProtocol.ts and docs/BLUETOOTH.md).
 * Driving: 3 push buttons (Forward / Right / Left) move the cart through
 * 2 BTS7960 motor drivers (one per side, 2 motors per side).
 *
 *  Hardware
 *   - ESP32 dev board (ESP32-WROOM / DevKit V1)
 *   - HX711 load-cell amplifier + 1 load cell
 *   - 2 x BTS7960 (IBT-2) motor drivers: LEFT side and RIGHT side
 *   - 4 DC motors: the 2 left motors on the LEFT driver, the 2 right motors on the RIGHT driver
 *   - LiPo 4S battery (14.8 V nominal, 16.8 V full)
 *   - 3 push buttons wired 3.3 V -> button -> GPIO (+ 10k from GPIO to GND)
 *
 *  Wiring (change the pins below if needed)
 *   HX711 DT  (DOUT) -> GPIO 16        HX711 SCK -> GPIO 4
 *   HX711 VCC        -> 3V3            HX711 GND -> GND
 *
 *   LEFT  BTS7960  RPWM -> GPIO 25     LPWM -> GPIO 26
 *   RIGHT BTS7960  RPWM -> GPIO 27     LPWM -> GPIO 23
 *   Both BTS7960   R_EN + L_EN (all 4) -> GPIO 13   (LOW = motors off)
 *   Both BTS7960   VCC -> ESP32 5V,  GND -> GND
 *   Both BTS7960   B+ / B- -> battery (through a fuse and the main switch)
 *
 *   Button FORWARD -> GPIO 32     Button RIGHT -> GPIO 33     Button LEFT -> GPIO 18
 *   (other side of each button -> 3V3; add 10k from each GPIO to GND)
 *
 *   Battery + -> 100k -> GPIO 34 -> 22k -> GND   (max 16.8 V -> 3.03 V on the pin)
 *
 *  POWER — read before switching on
 *   - NEVER connect the 4S battery directly to the ESP32: use a step-down (buck)
 *     converter set to 5 V, into the ESP32 "5V"/"VIN" pin.
 *   - All grounds together: battery -, buck -, ESP32 GND, BTS7960 GND, HX711 GND.
 *
 *  Arduino IDE
 *   - Board package: "esp32" by Espressif (2.x or 3.x)
 *   - Library: "HX711" by Bogdan Necula (Library Manager)
 *   - BLE uses the library built into the ESP32 core (no extra install)
 *
 *  Driving (hold to move, release to stop)
 *   FORWARD            both sides forward
 *   RIGHT              left side forward, right side stopped (turns right)
 *   LEFT               right side forward, left side stopped (turns left)
 *   FORWARD + RIGHT    gentle curve to the right
 *   FORWARD + LEFT     gentle curve to the left
 *   RIGHT + LEFT       stop
 *   Speed ramps up and down smoothly so the harvest does not spill.
 *
 *  Protocol (Nordic UART Service, text lines ending with \n)
 *   cart -> phone (TX notify, every 250 ms):  W:12.34;S:1;B:80
 *      S:1 (stable) is only sent while the cart is standing still.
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

// ---------- Configuration: weighing ----------
static const int HX_DOUT_PIN = 16;
static const int HX_SCK_PIN = 4;
static const int LED_PIN = 2;           // on-board LED (-1 to disable)
static const float DEFAULT_CAL_FACTOR = -7050.0f;  // replace after calibration
static const uint32_t SEND_INTERVAL_MS = 250;
static const float STABLE_TOLERANCE_KG = 0.02f;
static const int STABLE_WINDOW = 4;
static const int AVERAGE_SAMPLES = 4;   // moving average of HX711 samples
static const float MAX_KG = 300.0f;     // overload limit of your load cell

// ---------- Configuration: battery (LiPo 4S) ----------
static const int BATTERY_PIN = 34;      // set to -1 if the divider is not wired
static const float BATTERY_DIVIDER = (100.0f + 22.0f) / 22.0f;  // 100k / 22k
static const float BATTERY_EMPTY_V = 14.0f;  // 3.5 V per cell
static const float BATTERY_FULL_V = 16.8f;   // 4.2 V per cell
static const uint8_t BATTERY_STOP_PERCENT = 3;  // below this, the cart refuses to drive

// ---------- Configuration: driving ----------
static const int LEFT_RPWM_PIN = 25;    // left side forward
static const int LEFT_LPWM_PIN = 26;    // left side backward
static const int RIGHT_RPWM_PIN = 27;   // right side forward
static const int RIGHT_LPWM_PIN = 23;   // right side backward
static const int MOTOR_EN_PIN = 13;     // all R_EN + L_EN; -1 if they are tied to 5V
static const int BTN_FORWARD_PIN = 32;
static const int BTN_RIGHT_PIN = 33;
static const int BTN_LEFT_PIN = 18;
static const bool BUTTON_ACTIVE_HIGH = true;  // 3.3 V when pressed (as wired)
// If a side turns the wrong way, flip it here instead of rewiring.
static const bool LEFT_REVERSED = false;
static const bool RIGHT_REVERSED = false;

static const uint32_t PWM_FREQ_HZ = 20000;  // 20 kHz: silent motors
static const uint8_t PWM_BITS = 8;          // duty 0..255
static const int SPEED_FORWARD = 180;       // 0..255 — start low, raise when tested
static const int SPEED_TURN = 160;          // outer side when turning on the spot
static const int SPEED_CURVE_INNER = 90;    // inner side for FORWARD + RIGHT/LEFT
static const int RAMP_STEP = 6;             // duty change per ramp tick
static const uint32_t RAMP_TICK_MS = 10;    // 0 -> 180 in about 0.3 s
static const uint32_t DEBOUNCE_MS = 30;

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
float samples[AVERAGE_SAMPLES];
int sampleCount = 0, sampleIndex = 0;
uint32_t lastSend = 0;
uint32_t lastBattery = 0;
uint8_t batteryPercent = 100;

struct Button {
  int pin;
  bool stable;        // debounced state (true = pressed)
  bool lastRaw;
  uint32_t changedAt;
};
Button btnForward = {BTN_FORWARD_PIN, false, false, 0};
Button btnRight = {BTN_RIGHT_PIN, false, false, 0};
Button btnLeft = {BTN_LEFT_PIN, false, false, 0};

int leftTarget = 0, rightTarget = 0;    // -255..255 (negative = backward)
int leftDuty = 0, rightDuty = 0;        // current, ramped toward the target
uint32_t lastRamp = 0;
uint32_t stoppedAt = 0;                 // when both sides reached 0

// ---------- Motors ----------
void pwmWrite(int pin, int duty) {
#if ESP_ARDUINO_VERSION_MAJOR >= 3
  ledcWrite(pin, duty);
#else
  // core 2.x: channels were attached in this order
  static const int pins[4] = {LEFT_RPWM_PIN, LEFT_LPWM_PIN, RIGHT_RPWM_PIN, RIGHT_LPWM_PIN};
  for (int ch = 0; ch < 4; ch++) if (pins[ch] == pin) ledcWrite(ch, duty);
#endif
}

void pwmAttach(int pin) {
#if ESP_ARDUINO_VERSION_MAJOR >= 3
  ledcAttach(pin, PWM_FREQ_HZ, PWM_BITS);
#else
  static int channel = 0;
  ledcSetup(channel, PWM_FREQ_HZ, PWM_BITS);
  ledcAttachPin(pin, channel);
  channel++;
#endif
  pwmWrite(pin, 0);
}

// duty: -255..255. Never drives RPWM and LPWM together.
void driveSide(int fwdPin, int backPin, int duty, bool reversed) {
  if (reversed) duty = -duty;
  if (duty >= 0) {
    pwmWrite(backPin, 0);
    pwmWrite(fwdPin, duty);
  } else {
    pwmWrite(fwdPin, 0);
    pwmWrite(backPin, -duty);
  }
}

void applyMotors() {
  driveSide(LEFT_RPWM_PIN, LEFT_LPWM_PIN, leftDuty, LEFT_REVERSED);
  driveSide(RIGHT_RPWM_PIN, RIGHT_LPWM_PIN, rightDuty, RIGHT_REVERSED);
}

void stopMotorsNow() {
  leftTarget = rightTarget = 0;
  leftDuty = rightDuty = 0;
  applyMotors();
}

bool isMoving() { return leftDuty != 0 || rightDuty != 0; }

int rampToward(int current, int target) {
  if (current < target) return min(current + RAMP_STEP, target);
  if (current > target) return max(current - RAMP_STEP, target);
  return current;
}

// ---------- Buttons ----------
void setupButton(Button& b) {
  // Internal pull-down keeps the pin at 0 V when the button is released.
  // GPIO 34-39 have no internal pull-down: do not use them for buttons.
  pinMode(b.pin, BUTTON_ACTIVE_HIGH ? INPUT_PULLDOWN : INPUT_PULLUP);
}

void readButton(Button& b, uint32_t now) {
  bool raw = digitalRead(b.pin) == (BUTTON_ACTIVE_HIGH ? HIGH : LOW);
  if (raw != b.lastRaw) {
    b.lastRaw = raw;
    b.changedAt = now;
  } else if (raw != b.stable && now - b.changedAt >= DEBOUNCE_MS) {
    b.stable = raw;
  }
}

void updateDriving(uint32_t now) {
  readButton(btnForward, now);
  readButton(btnRight, now);
  readButton(btnLeft, now);

  bool f = btnForward.stable, r = btnRight.stable, l = btnLeft.stable;
  if (batteryPercent <= BATTERY_STOP_PERCENT && BATTERY_PIN >= 0) f = r = l = false;  // protect the LiPo

  if (r && l)      { leftTarget = 0;                 rightTarget = 0; }
  else if (f && r) { leftTarget = SPEED_FORWARD;     rightTarget = SPEED_CURVE_INNER; }
  else if (f && l) { leftTarget = SPEED_CURVE_INNER; rightTarget = SPEED_FORWARD; }
  else if (f)      { leftTarget = SPEED_FORWARD;     rightTarget = SPEED_FORWARD; }
  else if (r)      { leftTarget = SPEED_TURN;        rightTarget = 0; }
  else if (l)      { leftTarget = 0;                 rightTarget = SPEED_TURN; }
  else             { leftTarget = 0;                 rightTarget = 0; }

  if (now - lastRamp >= RAMP_TICK_MS) {
    lastRamp = now;
    bool wasMoving = isMoving();
    leftDuty = rampToward(leftDuty, leftTarget);
    rightDuty = rampToward(rightDuty, rightTarget);
    applyMotors();
    if (wasMoving && !isMoving()) stoppedAt = now;
  }
}

// ---------- Weighing helpers ----------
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

// Non-blocking: takes one HX711 sample when it is ready, so the buttons stay responsive.
void sampleScale() {
  if (!scale.is_ready()) return;
  samples[sampleIndex] = scale.get_units(1);
  sampleIndex = (sampleIndex + 1) % AVERAGE_SAMPLES;
  if (sampleCount < AVERAGE_SAMPLES) sampleCount++;
}

float averagedKg() {
  if (sampleCount == 0) return 0.0f;
  float sum = 0;
  for (int i = 0; i < sampleCount; i++) sum += samples[i];
  return sum / sampleCount;
}

void resetSamples() { sampleCount = 0; sampleIndex = 0; recentCount = 0; }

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
    stopMotorsNow();           // taring takes a moment: never while driving
    scale.tare(10);
    resetSamples();
    sendLine("I:TARE");
  } else if (c == 'P') {
    sendNow = true;
  } else if (c == 'C' && cmd.indexOf(':') > 0) {
    float f = cmd.substring(cmd.indexOf(':') + 1).toFloat();
    if (f != 0) {
      calFactor = f;
      scale.set_scale(calFactor);
      prefs.putFloat("cal", calFactor);
      resetSamples();
      sendLine("I:CAL=" + String(calFactor, 1));
    }
  } else if (c == 'K' && cmd.indexOf(':') > 0) {
    // Put a known weight on the cart, then send K:<kg> (e.g. K:10)
    float known = cmd.substring(cmd.indexOf(':') + 1).toFloat();
    if (known > 0) {
      stopMotorsNow();
      scale.set_scale(1.0f);
      float raw = scale.get_units(20);
      calFactor = raw / known;
      scale.set_scale(calFactor);
      prefs.putFloat("cal", calFactor);
      resetSamples();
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
  // Motors first, held off, so the cart never jumps at power-on.
  if (MOTOR_EN_PIN >= 0) {
    pinMode(MOTOR_EN_PIN, OUTPUT);
    digitalWrite(MOTOR_EN_PIN, LOW);
  }
  pwmAttach(LEFT_RPWM_PIN);
  pwmAttach(LEFT_LPWM_PIN);
  pwmAttach(RIGHT_RPWM_PIN);
  pwmAttach(RIGHT_LPWM_PIN);
  setupButton(btnForward);
  setupButton(btnRight);
  setupButton(btnLeft);

  Serial.begin(115200);
  if (LED_PIN >= 0) pinMode(LED_PIN, OUTPUT);

  prefs.begin("hassada", false);
  calFactor = prefs.getFloat("cal", DEFAULT_CAL_FACTOR);

  scale.begin(HX_DOUT_PIN, HX_SCK_PIN);
  scale.set_scale(calFactor);
  scale.tare(20);  // the cart must be empty at power-on

  batteryPercent = readBatteryPercent();
  startBle();

  if (MOTOR_EN_PIN >= 0) digitalWrite(MOTOR_EN_PIN, HIGH);  // drivers ready
  Serial.println("Ready: hold FORWARD / RIGHT / LEFT to drive");
}

void loop() {
  uint32_t now = millis();

  // 1. Driving comes first: it must react within a few milliseconds.
  updateDriving(now);

  // 2. Serial commands (USB) for calibration without the phone.
  while (Serial.available()) pendingCommand += (char)Serial.read();
  int nl;
  while ((nl = pendingCommand.indexOf('\n')) >= 0) {
    String cmd = pendingCommand.substring(0, nl);
    pendingCommand.remove(0, nl + 1);
    handleCommand(cmd);
  }
  if (pendingCommand.length() > 64) pendingCommand = "";

  // 3. Bluetooth: restart advertising after a disconnect so the phone can reconnect.
  if (!deviceConnected && wasConnected) {
    BLEDevice::startAdvertising();
    wasConnected = false;
  }
  if (deviceConnected) wasConnected = true;

  // Status LED: blinking = waiting for phone, solid = connected.
  if (LED_PIN >= 0) digitalWrite(LED_PIN, deviceConnected ? HIGH : ((now / 500) % 2));

  // 4. Battery, every 5 s.
  if (now - lastBattery > 5000) {
    lastBattery = now;
    batteryPercent = readBatteryPercent();
    if (batteryChar) {
      batteryChar->setValue(&batteryPercent, 1);
      if (deviceConnected) batteryChar->notify();
    }
  }

  // 5. Weighing.
  sampleScale();
  if (now - lastSend >= SEND_INTERVAL_MS || sendNow) {
    lastSend = now;
    sendNow = false;
    float kg = averagedKg();
    if (kg > MAX_KG) {
      sendLine("E:OVERLOAD");
      return;
    }
    if (kg < 0.0f) kg = 0.0f;  // small negative drift after tare
    bool stable = isStable(kg);
    // While driving (and 0.8 s after stopping) the load bounces: never report it as stable.
    if (isMoving() || now - stoppedAt < 800) stable = false;
    char line[24];
    snprintf(line, sizeof(line), "W:%.2f;S:%d;B:%d", kg, stable ? 1 : 0, batteryPercent);
    sendLine(String(line));
  }
}
