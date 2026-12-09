import Constants, { ExecutionEnvironment } from 'expo-constants';
import { CART_MODE } from '../config';

export type CartStatus = 'disconnected' | 'scanning' | 'connecting' | 'connected' | 'error';

/** Why the last connection attempt failed — drives the troubleshooting tips. */
export type CartErrorReason = 'bluetoothOff' | 'permission' | 'notFound' | 'connectionLost' | 'unsupported' | 'failed';

export interface CartReading {
  /** Net weight in kg (after tare). */
  weight: number;
  stable: boolean;
}

export interface FoundCart {
  id: string;
  name: string;
  rssi: number | null;
  /** True when the name or advertised services identify a weighing cart. */
  isCart: boolean;
}

type Listener<T> = (value: T) => void;

/**
 * Every weighing-cart driver implements this interface. Screens only talk to it,
 * so the Bluetooth driver and the demo simulator are interchangeable.
 */
export interface WeighingCart {
  readonly isSimulated: boolean;
  /** Bluetooth device id of the connected/last cart. */
  deviceId: string | null;
  name: string;
  status: CartStatus;
  errorReason: CartErrorReason | null;
  /** Battery %, or null when the cart doesn't report it. */
  battery: number | null;
  lastReading: CartReading;
  /** Scan for nearby carts. Resolves to a stop() function. */
  scan(onFound: Listener<FoundCart>, options?: { all?: boolean }): Promise<() => void>;
  /** Connect to a device id (from scan or saved in settings). */
  connect(deviceId: string, name?: string): Promise<boolean>;
  disconnect(): void;
  tare(): void;
  onStatus(cb: Listener<CartStatus>): () => void;
  onReading(cb: Listener<CartReading>): () => void;
}

export class Emitter<T> {
  private listeners = new Set<Listener<T>>();
  on(cb: Listener<T>) {
    this.listeners.add(cb);
    return () => {
      this.listeners.delete(cb);
    };
  }
  emit(v: T) {
    this.listeners.forEach((l) => l(v));
  }
}

/** Simulated cart for Expo Go, demos and development without hardware. */
export class SimulatedCart implements WeighingCart {
  readonly isSimulated = true;
  deviceId: string | null = null;
  name = 'Hassada-Cart-DEMO';
  status: CartStatus = 'disconnected';
  errorReason: CartErrorReason | null = null;
  battery: number | null = 76;
  lastReading: CartReading = { weight: 0, stable: true };

  private statusEm = new Emitter<CartStatus>();
  private readingEm = new Emitter<CartReading>();
  private timer: ReturnType<typeof setInterval> | null = null;
  private raw = 0;
  private target = 0;
  private tareOffset = 0;
  private stableTicks = 0;
  private attempts = 0;

  private setStatus(s: CartStatus, reason: CartErrorReason | null = null) {
    this.status = s;
    this.errorReason = reason;
    this.statusEm.emit(s);
  }

  async scan(onFound: Listener<FoundCart>) {
    this.setStatus('scanning');
    const t = setTimeout(() => onFound({ id: 'SIM-0427', name: this.name, rssi: -58, isCart: true }), 900);
    return () => {
      clearTimeout(t);
      if (this.status === 'scanning') this.setStatus('disconnected');
    };
  }

  async connect(deviceId: string, name?: string) {
    if (this.status === 'connected') return true;
    this.setStatus('connecting');
    this.attempts += 1;
    await new Promise((r) => setTimeout(r, 1400));
    // The 3rd attempt fails once so the troubleshooting flow can be demoed.
    if (this.attempts === 3) {
      this.setStatus('error', 'notFound');
      return false;
    }
    this.deviceId = deviceId;
    if (name) this.name = name;
    this.setStatus('connected');
    this.start();
    return true;
  }

  disconnect() {
    this.stop();
    this.setStatus('disconnected');
  }

  tare() {
    this.tareOffset = this.raw;
    this.stableTicks = 0;
  }

  /** Demo helper: simulate putting a crate on the cart. */
  simulateLoad() {
    const add = 4 + Math.random() * 30;
    this.target = Math.round((this.target + add) * 100) / 100;
    this.stableTicks = 0;
  }

  /** Demo helper: remove everything from the cart. */
  simulateUnload() {
    this.target = 0;
    this.tareOffset = 0;
    this.stableTicks = 0;
  }

  onStatus(cb: Listener<CartStatus>) {
    return this.statusEm.on(cb);
  }

  onReading(cb: Listener<CartReading>) {
    return this.readingEm.on(cb);
  }

  private start() {
    this.stop();
    this.timer = setInterval(() => {
      const diff = this.target - this.raw;
      if (Math.abs(diff) > 0.01) {
        this.raw += diff * 0.45 + (Math.random() - 0.5) * 0.3;
        this.stableTicks = 0;
      } else {
        this.raw = this.target;
        this.stableTicks += 1;
      }
      const weight = Math.max(0, Math.round((this.raw - this.tareOffset) * 100) / 100);
      this.lastReading = { weight, stable: this.stableTicks >= 3 };
      this.readingEm.emit(this.lastReading);
    }, 300);
  }

  private stop() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }
}

/** True inside the Expo Go app, which has no Bluetooth native module. */
export const isExpoGo = () => Constants.executionEnvironment === ExecutionEnvironment.StoreClient;

let instance: WeighingCart | null = null;

/**
 * Returns the cart driver:
 *  - CART_MODE 'ble'        → real Bluetooth (fails over to the simulator only if the native module is missing)
 *  - CART_MODE 'simulated'  → demo simulator
 *  - CART_MODE 'auto'       → Bluetooth in a development/production build, simulator in Expo Go
 */
export function getCart(): WeighingCart {
  if (instance) return instance;
  if (CART_MODE !== 'simulated' && !isExpoGo()) {
    try {
      // Loaded lazily so Expo Go never touches the native Bluetooth module.
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const { BleCart } = require('./bleCart') as typeof import('./bleCart');
      instance = new BleCart();
      return instance;
    } catch (e) {
      console.warn('[Hassada] Bluetooth unavailable, using simulated cart.', e);
    }
  }
  instance = new SimulatedCart();
  return instance;
}

export const isSimulatedCart = (c: WeighingCart): c is SimulatedCart => c instanceof SimulatedCart;
