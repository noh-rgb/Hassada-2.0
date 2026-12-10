# Hassada cart firmware (ESP32): weighing + driving

One ESP32 does two jobs:

- **Weighing:** reads the load cell through the HX711 and sends the weight to the Hassada app over Bluetooth.
- **Driving:** reads the 3 buttons (Forward, Right, Left) and drives the 4 motors through 2 BTS7960 drivers.

## Parts

| Part | Notes |
|---|---|
| ESP32 dev board | ESP32-WROOM DevKit V1 |
| HX711 amplifier board | 24-bit load-cell ADC |
| Load cell ×1 | Under the tray, in the upper compartment with the ESP32 and HX711 |
| BTS7960 (IBT-2) ×2 | One for the left side, one for the right side |
| DC motors ×4 | 2 left motors in parallel on the LEFT driver, 2 right motors on the RIGHT driver |
| LiPo 4S battery | 14.8 V nominal, 16.8 V full |
| Step-down (buck) converter | **Required**: 4S → 5 V for the ESP32 |
| Push buttons ×3 | Forward, Right, Left |
| 10 kΩ resistors ×3 | One per button, GPIO → GND (pull-down) |
| 100 kΩ + 22 kΩ resistors | Battery voltage divider (optional) |
| Fuse + main switch | Between the battery and the motor drivers |

## Wiring

```
WEIGHING
Load cell  ──► HX711  E+ E- A+ A-
HX711 VCC  ──► ESP32 3V3        HX711 GND ──► GND
HX711 DT   ──► GPIO 16          HX711 SCK ──► GPIO 4

DRIVING
LEFT  BTS7960   RPWM ──► GPIO 25    LPWM ──► GPIO 26    M+ / M- ──► 2 left motors
RIGHT BTS7960   RPWM ──► GPIO 27    LPWM ──► GPIO 23    M+ / M- ──► 2 right motors
Both BTS7960    R_EN + L_EN (4 wires) ──► GPIO 13
Both BTS7960    VCC ──► ESP32 5V    GND ──► GND
Both BTS7960    B+ / B- ──► battery (through fuse + switch)

BUTTONS (each one the same way)
3V3 ──► button ──┬──► GPIO      Forward = GPIO 32, Right = GPIO 33, Left = GPIO 18
                 └──► 10k ──► GND

POWER
Battery + ──► fuse ──► switch ──┬──► BTS7960 B+ (both)
                                └──► buck converter IN+ ──► OUT 5 V ──► ESP32 5V / VIN
Battery − ──► common GND (BTS7960 B−, buck −, ESP32 GND, HX711 GND)

BATTERY LEVEL (optional)
Battery + ──► 100k ──┬──► GPIO 34
                     └──► 22k ──► GND        (16.8 V → 3.03 V on the pin)
```

**Never connect the 4S battery directly to the ESP32.** It would burn instantly. Always go through the buck converter set to 5 V (check it with a multimeter before connecting the ESP32).

Pins can be changed at the top of `hassada_cart.ino`. Do not use GPIO 34–39 for buttons (no pull-down inside), and avoid GPIO 0, 2, 5, 12, 15 (boot pins).

## Driving

Hold a button to move, release to stop. The speed ramps up and down smoothly so the harvest does not spill.

| Buttons held | The cart… |
|---|---|
| Forward | goes straight |
| Right | turns right (left side drives, right side stops) |
| Left | turns left (right side drives, left side stops) |
| Forward + Right | curves gently to the right |
| Forward + Left | curves gently to the left |
| Right + Left | stops |

Speeds are set at the top of the code: `SPEED_FORWARD`, `SPEED_TURN`, `SPEED_CURVE_INNER` (0 to 255). Start low and raise them once the cart behaves well.

If one side turns backwards, set `LEFT_REVERSED` or `RIGHT_REVERSED` to `true` instead of rewiring.

Safety built in:
- Motors stay off while the ESP32 starts up.
- The cart refuses to drive when the battery is almost empty (protects the LiPo).
- Taring or calibrating stops the motors first.
- While driving, and for 0.8 s after stopping, the weight is never marked "stable", so the app only records a weight when the cart stands still.

## Flash

1. Install **Arduino IDE 2**.
2. *Boards Manager* → install **esp32 by Espressif Systems** (2.x or 3.x both work).
3. *Library Manager* → install **HX711 by Bogdan Necula**.
4. Open `hassada_cart.ino`, select your board and port, then **Upload**.
5. Open the Serial Monitor at **115200** baud. You should see `Advertising as Hassada-Cart-XXXX`, `Ready: hold FORWARD / RIGHT / LEFT to drive`, then lines like `W:0.00;S:1;B:100`.

**First test with the wheels off the ground**: lift the cart so the wheels spin freely, then try each button.

The cart **tares itself at power-on**, so switch it on while it is empty.

## Calibrate the scale (once)

1. Switch the cart on while it is empty.
2. Put a known weight on it (for example a 10 kg bag).
3. Send `K:10` from the Serial Monitor, or from the **nRF Connect** app (write to the RX characteristic).
4. The cart answers `I:CAL=<factor>` and saves the factor in flash. Readings should now show about `W:10.00`.

To fine-tune, send `C:<factor>` with a slightly different value.

## Status LED

- Blinking: waiting for the phone
- Solid: connected

## Protocol

Described in [`docs/BLUETOOTH.md`](../../docs/BLUETOOTH.md). Unchanged by the driving part. Keep every line at 20 bytes or less (`W:123.45;S:1;B:100` is 18), so that it fits in one BLE packet.
