# Hassada weighing cart — Bluetooth guide

The app connects to the weighing cart over **Bluetooth Low Energy (BLE)** using
[`react-native-ble-plx`](https://github.com/dotintent/react-native-ble-plx).

```
┌──────────────┐   BLE (Nordic UART)    ┌──────────────────────────┐
│  Hassada app │ ◄────────────────────► │ ESP32 + HX711 + load cell│
│  (phone)     │  W:12.34;S:1;B:80  ◄── │  firmware/hassada_cart   │
│              │  T / P / C: / K:   ──► │                          │
└──────────────┘                        └──────────────────────────┘
```

## 1. How the app behaves

| Step | What happens |
|---|---|
| First time | **Weigh → Find my cart** (or setup step 4) opens the scan screen. Nearby carts appear with signal strength. Tap one to connect; it is saved as *My cart*. |
| Next times | **Connect** reconnects straight to the saved cart, without scanning again. |
| While weighing | Live weight (4 readings/s), a "Stable ✓" indicator, **Set to zero** (tare on the cart), battery %. |
| Connection lost | The app retries 3 times automatically, then shows an alert and the troubleshooting screen. |
| Problems | Clear messages for: Bluetooth off, permission refused, cart not found, connection lost, unsupported device, with a shortcut to the phone settings. |
| Change cart | **Weigh → Change cart** or **Profile → Weighing cart**: connect another cart, or *Forget this cart*. |

The driver is chosen in `src/services/cart.ts`:

| `EXPO_PUBLIC_CART_MODE` | Driver |
|---|---|
| `auto` (default) | Bluetooth in a development/production build, **simulator in Expo Go** (Expo Go has no Bluetooth module) |
| `ble` | Always Bluetooth |
| `simulated` | Always the demo simulator |

## 2. Protocol

### Hassada cart — Nordic UART Service (recommended)

| | UUID |
|---|---|
| Service | `6E400001-B5A3-F393-E0A9-E50E24DCCA9E` |
| RX (phone → cart, write) | `6E400002-B5A3-F393-E0A9-E50E24DCCA9E` |
| TX (cart → phone, notify) | `6E400003-B5A3-F393-E0A9-E50E24DCCA9E` |

Advertised name: `Hassada-Cart-XXXX`. The app lists any device whose name starts with
`Hassada` / `HSD-`, or that advertises the UART or Weight Scale service.

**Cart → phone** — one text line per reading, ending with `\n`, about every 250 ms:

```
W:12.34;S:1;B:80     weight in kg (2 decimals, always with a dot), stable 0/1, battery %
B:80                 battery only
E:OVERLOAD           error
I:TARE               information (ignored by the app)
```

The app also accepts a plain number (`12.34`) or JSON (`{"w":12.34,"s":1,"b":80}`), so most
DIY scale sketches work as they are. If `S` is missing, the app decides stability itself
(4 readings within 0.02 kg). Lines can be split across BLE packets; the app reassembles them.

**Phone → cart**

| Command | Meaning |
|---|---|
| `T\n` | Tare / set to zero |
| `P\n` | Send a reading now (the app sends it right after connecting) |
| `C:<factor>\n` | Set the HX711 calibration factor (saved on the cart) |
| `K:<kg>\n` | Calibrate with a known weight on the cart, e.g. `K:10` |

Battery: standard **Battery Service** `0x180F` / Battery Level `0x2A19` (read + notify), and/or `B:` in the lines.

### Standard Bluetooth scales

Scales that use the official **Weight Scale Service** `0x181D` / **Weight Measurement** `0x2A9D`
(indicate) also work. Tare is then done in the app.

### Your own ESP32 sketch (prototype firmware)

If your ESP32 runs its own BLE code (for example based on the Arduino `BLE_server` / `BLE_notify`
examples, with custom UUIDs), the app still connects, without changes to the sketch:

1. The scan lists devices whose name contains `ESP32`, `scale`, `balance`, `cart`, `chariot`, `weigh`,
   `hx711` or `poids`. For any other name, switch on **Show all Bluetooth devices**.
2. After connecting, the app looks for the first characteristic (outside the standard services) that
   **notifies**, or failing that one it can **read** (then polled 4×/s).
3. It understands these values:

| What the sketch sends | Example | Read as |
|---|---|---|
| Text number | `"12.34"`, `"12,34 kg"` | 12.34 kg |
| Text with words | `"Weight: 3.50 kg"`, `"Poids = 1250 g"` | 3.50 kg / 1.25 kg |
| Hassada line / JSON | `"W:12.34;S:1"`, `{"weight":12.34}` | 12.34 kg |
| `setValue(float)` (4 raw bytes) | `12.5f` | 12.5 kg |
| `setValue(int)` (4 raw bytes) | `12500` | 12.5 kg (grams) |
| 2 raw bytes | `1250` | 12.5 kg (×10 g) |

4. Stable: if the sketch only notifies when the value changes, a value unchanged for 1.2 s counts as stable.
5. **Set to zero** is done in the app. The app also writes `T\n` to the first writable characteristic,
   so if your sketch calls `scale.tare()` on `T`, the cart tares itself too.

For the best results (battery, hardware tare, calibration from the phone), flash `firmware/hassada_cart`.

## 3. Build the cart

See [`firmware/hassada_cart/README.md`](../firmware/hassada_cart/README.md) for wiring, flashing and calibration.

## 4. Build the app with Bluetooth

Bluetooth needs native code, so it does **not** run in Expo Go. Use one of these:

**A. Cloud build with EAS (no Android Studio needed)**
```bash
npm install -g eas-cli
eas login
npm run build:apk        # Android APK with Bluetooth (profile "preview")
```
Install the APK on the phone from the link EAS gives you.

**B. Development build (for coding)**
```bash
npm run build:dev        # once: builds a dev client APK on EAS
npx expo start           # then open the project in the dev client app
```

**C. Local build** (Android Studio + SDK installed, phone in USB-debugging mode)
```bash
npx expo run:android
```

iOS works the same way (`eas build -p ios`, needs an Apple developer account).

## 5. Testing without the cart

- On a phone with no cart, set `EXPO_PUBLIC_CART_MODE=simulated` to demo the full flow.
- To test the Bluetooth link without a load cell, install **nRF Connect** on a second phone,
  create a GATT server with the Nordic UART Service, name it `Hassada-Cart-TEST`, and send
  `W:5.00;S:1;B:90` notifications on TX.

## 6. Permissions

| Platform | Permission | Why |
|---|---|---|
| Android 12+ | `BLUETOOTH_SCAN` (`neverForLocation`), `BLUETOOTH_CONNECT` | Find and connect to the cart — no location needed |
| Android ≤ 11 | `ACCESS_FINE_LOCATION` | Required by Android for BLE scanning on old versions |
| iOS | `NSBluetoothAlwaysUsageDescription` | Bluetooth prompt text |

The `react-native-ble-plx` config plugin in `app.json` adds these automatically.
