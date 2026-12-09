/**
 * Hassada weighing-cart Bluetooth protocol (pure functions, no native code).
 *
 * The app understands two kinds of carts:
 *
 * 1. HASSADA CART (recommended) — ESP32 + HX711 running firmware/hassada_cart.
 *    Uses the Nordic UART Service (NUS), text lines ending with "\n":
 *      cart → phone (notify on TX):   W:12.34;S:1;B:80      weight kg, stable 0/1, battery %
 *                                     B:80                   battery only
 *                                     E:OVERLOAD             error code
 *      phone → cart (write on RX):    T                      tare / set to zero
 *                                     C:<factor>             set calibration factor
 *                                     P                      ping (cart answers with a W: line)
 *    Plain numbers ("12.34") and JSON ({"w":12.34,"s":1,"b":80}) are also accepted,
 *    so most DIY scale sketches work without changes.
 *
 * 2. STANDARD BLUETOOTH SCALE — Weight Scale Service 0x181D,
 *    Weight Measurement 0x2A9D (indicate). Tare is done in the app.
 *
 * Battery level comes from the standard Battery Service (0x180F / 0x2A19) when present.
 */

export const NUS_SERVICE = '6e400001-b5a3-f393-e0a9-e50e24dcca9e';
export const NUS_RX_CHAR = '6e400002-b5a3-f393-e0a9-e50e24dcca9e'; // phone writes here
export const NUS_TX_CHAR = '6e400003-b5a3-f393-e0a9-e50e24dcca9e'; // cart notifies here

export const WEIGHT_SCALE_SERVICE = '0000181d-0000-1000-8000-00805f9b34fb';
export const WEIGHT_MEASUREMENT_CHAR = '00002a9d-0000-1000-8000-00805f9b34fb';
export const BATTERY_SERVICE = '0000180f-0000-1000-8000-00805f9b34fb';
export const BATTERY_LEVEL_CHAR = '00002a19-0000-1000-8000-00805f9b34fb';

/** Advertised name prefixes of Hassada carts. */
export const CART_NAME_PREFIXES = ['hassada', 'hsd-', 'hsd_'];
/** Words that make a device name look like a DIY scale/cart (ESP32 prototypes). */
export const CART_NAME_HINTS = ['esp32', 'scale', 'balance', 'cart', 'chariot', 'weigh', 'hx711', 'poids'];

/**
 * 'nus'     Hassada cart / Nordic UART
 * 'wss'     standard Bluetooth Weight Scale
 * 'generic' any other ESP32 sketch: the app listens to the first characteristic that
 *           sends notifications and reads text ("12.34", "W:12.34", JSON) or a raw float.
 */
export type CartProtocol = 'nus' | 'wss' | 'generic';

/** Standard services that never carry the weight (ignored by the generic driver). */
const SYSTEM_SERVICES = ['1800', '1801', '180a', '180f'];
export const isSystemService = (uuid: string) => SYSTEM_SERVICES.some((s) => sameUuid(uuid, s));

export interface CartMessage {
  weight?: number;
  stable?: boolean;
  battery?: number;
  error?: string;
}

const norm = (uuid: string) => uuid.toLowerCase();

export function sameUuid(a: string, b: string) {
  const short = (u: string) => {
    const n = norm(u);
    // 16-bit UUIDs may be reported as "181d" or full 128-bit form.
    return n.length === 4 ? `0000${n}-0000-1000-8000-00805f9b34fb` : n;
  };
  return short(a) === short(b);
}

/** Pick the protocol from the services a connected device exposes. */
export function detectProtocol(serviceUuids: string[]): CartProtocol | null {
  if (serviceUuids.some((u) => sameUuid(u, NUS_SERVICE))) return 'nus';
  if (serviceUuids.some((u) => sameUuid(u, WEIGHT_SCALE_SERVICE))) return 'wss';
  return null;
}

/** Is this scan result likely to be a weighing cart? */
export function looksLikeCart(name: string | null | undefined, serviceUuids: string[] | null | undefined) {
  const n = (name ?? '').toLowerCase();
  if (CART_NAME_PREFIXES.some((p) => n.startsWith(p))) return true;
  if (CART_NAME_HINTS.some((h) => n.includes(h))) return true;
  return (serviceUuids ?? []).some((u) => sameUuid(u, WEIGHT_SCALE_SERVICE) || sameUuid(u, NUS_SERVICE));
}

const clampBattery = (b: number) => Math.max(0, Math.min(100, Math.round(b)));
const roundKg = (w: number) => Math.round(w * 100) / 100;

/** Parse one text line from a NUS cart. Returns null for lines we don't understand. */
export function parseCartLine(raw: string): CartMessage | null {
  const line = raw.trim();
  if (!line) return null;

  // JSON: {"w":12.3,"s":1,"b":80}
  if (line.startsWith('{')) {
    try {
      const o = JSON.parse(line) as Record<string, unknown>;
      const msg: CartMessage = {};
      const w = Number(o.w ?? o.weight);
      if (Number.isFinite(w)) msg.weight = roundKg(w);
      if (o.s !== undefined || o.stable !== undefined) msg.stable = Boolean(Number(o.s ?? o.stable));
      const b = Number(o.b ?? o.battery);
      if (Number.isFinite(b)) msg.battery = clampBattery(b);
      if (typeof o.e === 'string') msg.error = o.e;
      return Object.keys(msg).length ? msg : null;
    } catch {
      return null;
    }
  }

  // Plain number: "12.34" (optionally followed by "kg")
  const plain = line.match(/^(-?\d+(?:[.,]\d+)?)\s*(kg)?$/i);
  if (plain) return { weight: roundKg(parseFloat(plain[1].replace(',', '.'))) };

  // Key/value: W:12.34;S:1;B:80  (separators ; or , — keys case-insensitive)
  const msg: CartMessage = {};
  for (const part of line.split(/[;,]/)) {
    const [k, ...rest] = part.split(':');
    const v = rest.join(':').trim();
    if (!k || !v) continue;
    switch (k.trim().toUpperCase()) {
      case 'W': {
        const w = parseFloat(v.replace(',', '.'));
        if (Number.isFinite(w)) msg.weight = roundKg(w);
        break;
      }
      case 'S':
        msg.stable = v === '1' || v.toLowerCase() === 'true';
        break;
      case 'B': {
        const b = parseFloat(v);
        if (Number.isFinite(b)) msg.battery = clampBattery(b);
        break;
      }
      case 'E':
        msg.error = v;
        break;
    }
  }
  return Object.keys(msg).length ? msg : null;
}

const isPrintable = (bytes: Uint8Array) => bytes.every((b) => b === 9 || b === 10 || b === 13 || (b >= 32 && b < 127));

/**
 * Decode one notification from an unknown (generic) ESP32 sketch.
 *  - printable bytes → text, parsed like a NUS line (a value without "\n" is one reading)
 *  - 4 raw bytes → little-endian float32 kg (Arduino `setValue(float)`),
 *    or int32 grams when the float is not plausible
 *  - 2 raw bytes → uint16 in units of 10 g
 */
export function parseGenericValue(bytes: Uint8Array): CartMessage | null {
  if (bytes.length === 0) return null;
  if (isPrintable(bytes)) {
    const text = String.fromCharCode(...bytes);
    for (const line of text.split(/\r?\n/)) {
      const msg = parseCartLine(line);
      if (msg) return msg;
      // Free text such as "Weight: 3.50 kg", "Poids = 1250 g".
      const m = line.match(/(-?\d+(?:[.,]\d+)?)\s*(kg|g)?\b/i);
      if (m) {
        let v = parseFloat(m[1].replace(',', '.'));
        if (m[2] && m[2].toLowerCase() === 'g') v = v / 1000;
        if (Number.isFinite(v)) return { weight: roundKg(Math.max(0, v)) };
      }
    }
    return null;
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.length === 4) {
    const f = view.getFloat32(0, true);
    if (Number.isFinite(f) && f > -5 && f < 2000 && (f === 0 || Math.abs(f) > 1e-6)) return { weight: roundKg(Math.max(0, f)) };
    const g = view.getInt32(0, true);
    if (g >= -5000 && g <= 2_000_000) return { weight: roundKg(Math.max(0, g) / 1000) };
    return null;
  }
  if (bytes.length === 2) return { weight: roundKg(view.getUint16(0, true) / 100) };
  return null;
}

/** Splits a stream of text chunks (BLE packets can cut lines anywhere) into whole lines. */
export class LineBuffer {
  private buf = '';
  push(chunk: string): string[] {
    this.buf += chunk;
    if (this.buf.length > 512) this.buf = this.buf.slice(-128); // garbage protection
    const parts = this.buf.split(/\r?\n/);
    this.buf = parts.pop() ?? '';
    return parts.filter((p) => p.trim().length > 0);
  }
  reset() {
    this.buf = '';
  }
}

/**
 * Decode a Bluetooth SIG Weight Measurement (0x2A9D) payload into kilograms.
 * Byte 0 = flags (bit 0: 0 = SI/kg, 1 = imperial/lb). Bytes 1-2 = uint16 LE weight.
 * Resolution: 0.005 kg (SI) or 0.01 lb (imperial).
 */
export function parseWeightMeasurement(bytes: Uint8Array): number | null {
  if (bytes.length < 3) return null;
  const imperial = (bytes[0] & 0x01) === 1;
  const raw = bytes[1] | (bytes[2] << 8);
  if (raw === 0xffff) return null; // "measurement unsuccessful"
  const kg = imperial ? raw * 0.01 * 0.45359237 : raw * 0.005;
  return roundKg(kg);
}

/** Software stability detector for carts that don't report it. */
export class StabilityDetector {
  private recent: number[] = [];
  constructor(
    private readonly window = 4,
    private readonly toleranceKg = 0.02,
  ) {}
  push(weight: number): boolean {
    this.recent.push(weight);
    if (this.recent.length > this.window) this.recent.shift();
    if (this.recent.length < this.window) return false;
    return Math.max(...this.recent) - Math.min(...this.recent) <= this.toleranceKg;
  }
  reset() {
    this.recent = [];
  }
}

// ---------- Base64 (BLE libraries exchange characteristic values as base64) ----------

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

export function base64ToBytes(b64: string): Uint8Array {
  const clean = b64.replace(/[^A-Za-z0-9+/]/g, '');
  const out: number[] = [];
  for (let i = 0; i < clean.length; i += 4) {
    const c0 = B64.indexOf(clean[i]);
    const c1 = B64.indexOf(clean[i + 1]);
    const c2 = i + 2 < clean.length ? B64.indexOf(clean[i + 2]) : -1;
    const c3 = i + 3 < clean.length ? B64.indexOf(clean[i + 3]) : -1;
    const n = (c0 << 18) | (c1 << 12) | ((c2 < 0 ? 0 : c2) << 6) | (c3 < 0 ? 0 : c3);
    out.push((n >> 16) & 255);
    if (c2 >= 0) out.push((n >> 8) & 255);
    if (c3 >= 0) out.push(n & 255);
  }
  return new Uint8Array(out);
}

export function bytesToBase64(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const n = (bytes[i] << 16) | ((bytes[i + 1] ?? 0) << 8) | (bytes[i + 2] ?? 0);
    out += B64[(n >> 18) & 63] + B64[(n >> 12) & 63];
    out += i + 1 < bytes.length ? B64[(n >> 6) & 63] : '=';
    out += i + 2 < bytes.length ? B64[n & 63] : '=';
  }
  return out;
}

export const base64ToText = (b64: string) => String.fromCharCode(...base64ToBytes(b64));
export const textToBase64 = (s: string) => bytesToBase64(new Uint8Array([...s].map((c) => c.charCodeAt(0) & 255)));
