# Hassada cart firmware (ESP32 + HX711)

Turns a cart with load cells into a Bluetooth scale that the Hassada app can connect to.

## Parts

| Part | Notes |
|---|---|
| ESP32 dev board | ESP32-WROOM DevKit V1 (or S3 / C3) |
| HX711 amplifier board | 24-bit load-cell ADC |
| Load cells | 1 bar cell, or 4 × 50 kg half-bridge cells + combinator board for a platform |
| Battery (optional) | 18650 Li-ion + TP4056 charger + 5 V boost, or a USB power bank |
| 2 × 100 kΩ resistors | Battery voltage divider (optional) |

## Wiring

```
Load cells ──► HX711  E+ E- A+ A-
HX711 VCC  ──► ESP32 3V3
HX711 GND  ──► ESP32 GND
HX711 DT   ──► GPIO 16
HX711 SCK  ──► GPIO 4
Battery +  ──► 100k ──┬──► GPIO 34
                      └──► 100k ──► GND
```

Pins can be changed at the top of `hassada_cart.ino`. On ESP32-C3/S3, pick any free ADC pin for the battery.

## Flash

1. Install **Arduino IDE 2**.
2. *Boards Manager* → install **esp32 by Espressif Systems**.
3. *Library Manager* → install **HX711 by Bogdan Necula**.
4. Open `hassada_cart.ino`, select your board and port, then **Upload**.
5. Open the Serial Monitor at **115200** baud. You should see `Advertising as Hassada-Cart-XXXX`,
   then lines like `W:0.00;S:1;B:100`.

The cart **tares itself at power-on**, so switch it on while it is empty.

## Calibrate (once)

1. Switch the cart on while it is empty.
2. Put a known weight on it (for example a 10 kg bag).
3. Send `K:10` from the Serial Monitor, or from the **nRF Connect** app (write to the RX characteristic).
4. The cart answers `I:CAL=<factor>` and saves the factor in flash. Readings should now show about `W:10.00`.

To fine-tune, send `C:<factor>` with a slightly different value.

## Status LED

- Blinking: waiting for the phone
- Solid: connected

## Protocol

Described in [`docs/BLUETOOTH.md`](../../docs/BLUETOOTH.md). Keep every line at 20 bytes or less (`W:123.45;S:1;B:100` is 18), so that it fits in one BLE packet.
