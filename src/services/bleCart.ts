import { PermissionsAndroid, Platform } from 'react-native';
import { BleErrorCode, BleManager, State, type BleError, type Device, type Subscription } from 'react-native-ble-plx';
import {
  BATTERY_LEVEL_CHAR,
  BATTERY_SERVICE,
  LineBuffer,
  NUS_RX_CHAR,
  NUS_SERVICE,
  NUS_TX_CHAR,
  StabilityDetector,
  WEIGHT_MEASUREMENT_CHAR,
  WEIGHT_SCALE_SERVICE,
  base64ToBytes,
  base64ToText,
  detectProtocol,
  isSystemService,
  looksLikeCart,
  parseGenericValue,
  parseCartLine,
  parseWeightMeasurement,
  sameUuid,
  textToBase64,
  type CartMessage,
  type CartProtocol,
} from './cartProtocol';
import { Emitter, type CartErrorReason, type CartReading, type CartStatus, type FoundCart, type WeighingCart } from './cart';

const CONNECT_TIMEOUT_MS = 12000;
const RECONNECT_ATTEMPTS = 3;
const RECONNECT_DELAY_MS = 2500;
const READING_TIMEOUT_MS = 8000;

class CartError extends Error {
  constructor(readonly reason: CartErrorReason, message?: string) {
    super(message ?? reason);
  }
}

function withTimeout<T>(p: Promise<T>, ms: number, reason: CartErrorReason): Promise<T> {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new CartError(reason, 'timeout')), ms);
    p.then(
      (v) => {
        clearTimeout(t);
        resolve(v);
      },
      (e) => {
        clearTimeout(t);
        reject(e);
      },
    );
  });
}

function reasonFromBleError(e: unknown): CartErrorReason {
  if (e instanceof CartError) return e.reason;
  const code = (e as BleError | undefined)?.errorCode;
  switch (code) {
    case BleErrorCode.BluetoothPoweredOff:
      return 'bluetoothOff';
    case BleErrorCode.BluetoothUnauthorized:
      return 'permission';
    case BleErrorCode.BluetoothUnsupported:
      return 'unsupported';
    case BleErrorCode.DeviceNotFound:
    case BleErrorCode.DeviceConnectionFailed:
      return 'notFound';
    case BleErrorCode.DeviceDisconnected:
      return 'connectionLost';
    default:
      return 'failed';
  }
}

/** Ask Android for the runtime Bluetooth permissions (iOS shows its own prompt). */
export async function requestBluetoothPermissions(): Promise<boolean> {
  if (Platform.OS !== 'android') return true;
  const api = typeof Platform.Version === 'number' ? Platform.Version : parseInt(String(Platform.Version), 10);
  if (api >= 31) {
    const res = await PermissionsAndroid.requestMultiple([
      PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
      PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
    ]);
    return Object.values(res).every((r) => r === PermissionsAndroid.RESULTS.GRANTED);
  }
  // Android 11 and lower: BLE scanning needs location permission.
  const res = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION);
  return res === PermissionsAndroid.RESULTS.GRANTED;
}

/**
 * Real Bluetooth Low Energy weighing-cart driver (react-native-ble-plx).
 * Supports the Hassada cart (Nordic UART text protocol) and standard BLE scales (0x181D).
 * See cartProtocol.ts for the protocol and firmware/hassada_cart for the cart firmware.
 */
export class BleCart implements WeighingCart {
  readonly isSimulated = false;
  deviceId: string | null = null;
  name = '';
  status: CartStatus = 'disconnected';
  errorReason: CartErrorReason | null = null;
  battery: number | null = null;
  lastReading: CartReading = { weight: 0, stable: false };

  private manager: BleManager;
  private statusEm = new Emitter<CartStatus>();
  private readingEm = new Emitter<CartReading>();
  private subs: Subscription[] = [];
  private protocol: CartProtocol | null = null;
  private lines = new LineBuffer();
  private stability = new StabilityDetector();
  private softwareTare = 0;
  private rawWeight = 0;
  private userDisconnect = false;
  private reconnecting = false;
  private watchdog: ReturnType<typeof setTimeout> | null = null;
  private poller: ReturnType<typeof setInterval> | null = null;
  private settle: ReturnType<typeof setTimeout> | null = null;
  /** For 'generic' carts: where commands (tare) can be written, if anywhere. */
  private genericWrite: { service: string; char: string; withResponse: boolean } | null = null;

  constructor() {
    // Throws when the native module is missing (e.g. Expo Go) — getCart() falls back to the simulator.
    this.manager = new BleManager();
  }

  // ---------- public API ----------

  async scan(onFound: (c: FoundCart) => void, options?: { all?: boolean }) {
    await this.ensureReady();
    this.setStatus('scanning');
    const seen = new Map<string, FoundCart>();
    await this.manager.startDeviceScan(null, { allowDuplicates: false }, (error, device) => {
      if (error) {
        this.setStatus('error', reasonFromBleError(error));
        return;
      }
      if (!device) return;
      const name = device.name ?? device.localName ?? '';
      const isCart = looksLikeCart(name, device.serviceUUIDs);
      if (!isCart && !(options?.all && name)) return;
      const found: FoundCart = { id: device.id, name: name || device.id, rssi: device.rssi, isCart };
      const prev = seen.get(device.id);
      if (!prev || prev.rssi !== found.rssi) {
        seen.set(device.id, found);
        onFound(found);
      }
    });
    return () => {
      this.manager.stopDeviceScan().catch(() => undefined);
      if (this.status === 'scanning') this.setStatus('disconnected');
    };
  }

  async connect(deviceId: string, name?: string): Promise<boolean> {
    if (this.status === 'connected' && this.deviceId === deviceId) return true;
    this.userDisconnect = false;
    try {
      await this.ensureReady();
      await this.manager.stopDeviceScan().catch(() => undefined);
      this.setStatus('connecting');
      await this.cleanup(true);
      if (this.deviceId && this.deviceId !== deviceId) {
        await this.manager.cancelDeviceConnection(this.deviceId).catch(() => undefined);
      }
      this.deviceId = deviceId;
      if (name) this.name = name;
      await withTimeout(this.openConnection(deviceId), CONNECT_TIMEOUT_MS, 'notFound');
      this.setStatus('connected');
      return true;
    } catch (e) {
      await this.cleanup(true);
      this.setStatus('error', reasonFromBleError(e));
      return false;
    }
  }

  disconnect() {
    this.userDisconnect = true;
    this.reconnecting = false;
    const id = this.deviceId;
    this.cleanup(false).finally(() => {
      if (id) this.manager.cancelDeviceConnection(id).catch(() => undefined);
      this.setStatus('disconnected');
    });
  }

  tare() {
    if (this.protocol === 'nus' && this.deviceId) {
      // Hardware tare on the cart; keep a software fallback until the cart confirms.
      this.manager
        .writeCharacteristicWithoutResponseForDevice(this.deviceId, NUS_SERVICE, NUS_RX_CHAR, textToBase64('T\n'))
        .catch(() =>
          this.manager
            .writeCharacteristicWithResponseForDevice(this.deviceId!, NUS_SERVICE, NUS_RX_CHAR, textToBase64('T\n'))
            .catch(() => {
              this.softwareTare = this.rawWeight;
            }),
        );
    } else if (this.protocol === 'generic' && this.genericWrite && this.deviceId) {
      // Unknown firmware: send "T\n" (works if the sketch handles it) and tare in the app as well.
      const w = this.genericWrite;
      const send = w.withResponse
        ? this.manager.writeCharacteristicWithResponseForDevice(this.deviceId, w.service, w.char, textToBase64('T\n'))
        : this.manager.writeCharacteristicWithoutResponseForDevice(this.deviceId, w.service, w.char, textToBase64('T\n'));
      send.catch(() => undefined);
      this.softwareTare = this.rawWeight;
    } else {
      this.softwareTare = this.rawWeight;
    }
    this.stability.reset();
  }

  /** Send a calibration factor to a Hassada cart (see firmware README). */
  async calibrate(factor: number) {
    if (this.protocol !== 'nus' || !this.deviceId) return false;
    await this.manager.writeCharacteristicWithResponseForDevice(this.deviceId, NUS_SERVICE, NUS_RX_CHAR, textToBase64(`C:${factor}\n`));
    return true;
  }

  onStatus(cb: (s: CartStatus) => void) {
    return this.statusEm.on(cb);
  }

  onReading(cb: (r: CartReading) => void) {
    return this.readingEm.on(cb);
  }

  // ---------- internals ----------

  private setStatus(s: CartStatus, reason: CartErrorReason | null = null) {
    this.status = s;
    this.errorReason = reason;
    this.statusEm.emit(s);
  }

  /** Permissions granted and Bluetooth switched on. */
  private async ensureReady() {
    const granted = await requestBluetoothPermissions();
    if (!granted) throw new CartError('permission');
    let state = await this.manager.state();
    if (state === State.Unknown || state === State.Resetting) {
      state = await new Promise<State>((resolve) => {
        const sub = this.manager.onStateChange((s) => {
          if (s !== State.Unknown && s !== State.Resetting) {
            sub.remove();
            resolve(s);
          }
        }, true);
        setTimeout(() => {
          sub.remove();
          resolve(State.Unknown);
        }, 4000);
      });
    }
    if (state === State.PoweredOff) throw new CartError('bluetoothOff');
    if (state === State.Unauthorized) throw new CartError('permission');
    if (state === State.Unsupported) throw new CartError('unsupported');
  }

  private async openConnection(deviceId: string) {
    const device: Device = await this.manager.connectToDevice(deviceId, Platform.OS === 'android' ? { requestMTU: 185 } : undefined);
    await device.discoverAllServicesAndCharacteristics();
    if (!this.name) this.name = device.name ?? device.localName ?? deviceId;

    const services = await device.services();
    const uuids = services.map((s) => s.uuid);
    this.protocol = detectProtocol(uuids);

    // Unknown ESP32 sketch: find a characteristic that sends (or can be read for) the weight.
    let generic: { service: string; char: string; notify: boolean } | null = null;
    this.genericWrite = null;
    if (!this.protocol) {
      for (const svc of services) {
        if (isSystemService(svc.uuid)) continue;
        const chars = await svc.characteristics();
        const notifying = chars.find((c) => c.isNotifiable || c.isIndicatable);
        const readable = chars.find((c) => c.isReadable);
        const writable = chars.find((c) => c.isWritableWithResponse || c.isWritableWithoutResponse);
        if (!generic && (notifying || readable)) {
          const c = (notifying ?? readable)!;
          generic = { service: svc.uuid, char: c.uuid, notify: !!notifying };
          if (writable && writable.uuid !== c.uuid) {
            this.genericWrite = { service: svc.uuid, char: writable.uuid, withResponse: writable.isWritableWithResponse };
          }
        }
      }
      if (!generic) throw new CartError('unsupported', 'no readable or notifying characteristic');
      this.protocol = 'generic';
    }

    this.lines.reset();
    this.stability.reset();
    this.softwareTare = 0;

    // Unexpected disconnects → auto-reconnect.
    this.subs.push(this.manager.onDeviceDisconnected(deviceId, () => this.handleDisconnect()));

    if (this.protocol === 'nus') {
      this.subs.push(
        this.manager.monitorCharacteristicForDevice(deviceId, NUS_SERVICE, NUS_TX_CHAR, (err, ch) => {
          if (err || !ch?.value) return;
          for (const line of this.lines.push(base64ToText(ch.value))) {
            const msg = parseCartLine(line);
            if (msg) this.handleMessage(msg);
          }
        }),
      );
      // Ask for an immediate reading.
      this.manager.writeCharacteristicWithoutResponseForDevice(deviceId, NUS_SERVICE, NUS_RX_CHAR, textToBase64('P\n')).catch(() => undefined);
    } else if (this.protocol === 'generic' && generic) {
      const g = generic;
      const onValue = (b64: string) => {
        const msg = parseGenericValue(base64ToBytes(b64));
        if (msg) this.handleMessage(msg);
      };
      if (g.notify) {
        this.subs.push(
          this.manager.monitorCharacteristicForDevice(deviceId, g.service, g.char, (err, ch) => {
            if (!err && ch?.value) onValue(ch.value);
          }),
        );
      } else {
        // No notifications: read the value 4 times per second.
        this.poller = setInterval(() => {
          this.manager
            .readCharacteristicForDevice(deviceId, g.service, g.char)
            .then((ch) => ch.value && onValue(ch.value))
            .catch(() => undefined);
        }, 250);
      }
    } else {
      this.subs.push(
        this.manager.monitorCharacteristicForDevice(deviceId, WEIGHT_SCALE_SERVICE, WEIGHT_MEASUREMENT_CHAR, (err, ch) => {
          if (err || !ch?.value) return;
          const kg = parseWeightMeasurement(base64ToBytes(ch.value));
          if (kg !== null) this.handleMessage({ weight: kg });
        }),
      );
    }

    if (uuids.some((u) => sameUuid(u, BATTERY_SERVICE))) {
      try {
        const ch = await this.manager.readCharacteristicForDevice(deviceId, BATTERY_SERVICE, BATTERY_LEVEL_CHAR);
        if (ch.value) this.battery = base64ToBytes(ch.value)[0] ?? null;
        this.subs.push(
          this.manager.monitorCharacteristicForDevice(deviceId, BATTERY_SERVICE, BATTERY_LEVEL_CHAR, (err, c) => {
            if (!err && c?.value) this.battery = base64ToBytes(c.value)[0] ?? this.battery;
          }),
        );
      } catch {
        // Battery notifications are optional.
      }
    }
    this.armWatchdog();
  }

  private handleMessage(msg: CartMessage) {
    if (msg.battery !== undefined) this.battery = msg.battery;
    if (msg.weight === undefined) return;
    this.rawWeight = msg.weight;
    const net = Math.max(0, Math.round((msg.weight - this.softwareTare) * 100) / 100);
    const detected = this.stability.push(net);
    const stable = msg.stable ?? detected;
    this.lastReading = { weight: net, stable };
    this.readingEm.emit(this.lastReading);
    this.armWatchdog();
    // Sketches that notify only on change: no new value for 1.2 s means the weight has settled.
    if (this.settle) clearTimeout(this.settle);
    if (msg.stable === undefined && !stable) {
      this.settle = setTimeout(() => {
        if (this.status !== 'connected') return;
        this.lastReading = { ...this.lastReading, stable: true };
        this.readingEm.emit(this.lastReading);
      }, 1200);
    }
  }

  /** If the cart goes silent while "connected", surface it as a lost connection. */
  private armWatchdog() {
    if (this.watchdog) clearTimeout(this.watchdog);
    this.watchdog = setTimeout(() => {
      // Only the Hassada firmware streams continuously; other sketches may notify on change only.
      if (this.status === 'connected' && this.protocol === 'nus') this.handleDisconnect();
    }, READING_TIMEOUT_MS);
  }

  private async handleDisconnect() {
    if (this.userDisconnect || this.reconnecting || !this.deviceId) return;
    this.reconnecting = true;
    await this.cleanup(true);
    // The link may still be half-open (e.g. the cart went silent) — close it first.
    await this.manager.cancelDeviceConnection(this.deviceId).catch(() => undefined);
    this.setStatus('connecting');
    for (let i = 0; i < RECONNECT_ATTEMPTS && !this.userDisconnect; i++) {
      await new Promise((r) => setTimeout(r, RECONNECT_DELAY_MS));
      try {
        await withTimeout(this.openConnection(this.deviceId), CONNECT_TIMEOUT_MS, 'connectionLost');
        this.reconnecting = false;
        this.setStatus('connected');
        return;
      } catch {
        await this.cleanup(true);
      }
    }
    this.reconnecting = false;
    if (!this.userDisconnect) this.setStatus('error', 'connectionLost');
  }

  private async cleanup(keepIdentity: boolean) {
    if (this.watchdog) clearTimeout(this.watchdog);
    this.watchdog = null;
    if (this.poller) clearInterval(this.poller);
    this.poller = null;
    if (this.settle) clearTimeout(this.settle);
    this.settle = null;
    this.subs.forEach((s) => {
      try {
        s.remove();
      } catch {
        /* already removed */
      }
    });
    this.subs = [];
    this.protocol = null;
    this.lastReading = { weight: 0, stable: false };
    if (!keepIdentity) this.battery = null;
  }
}
