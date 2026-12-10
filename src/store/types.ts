import type { Lang } from '../i18n';
import type { CartErrorReason } from '../services/cart';
import type { Product } from '../data/products';

export type AlertCategory = 'prices' | 'bigChanges' | 'lowStock' | 'cart' | 'announcements' | 'closures';

export const ALERT_CATEGORIES: AlertCategory[] = ['bigChanges', 'lowStock', 'cart', 'prices', 'announcements', 'closures'];

export type AlertPayload =
  | { kind: 'summary'; n: number; productId: string; marketId: string; price: number }
  | { kind: 'bigChange'; productId: string; marketId: string; pct: number; price: number }
  | { kind: 'lowStock'; productId: string; qty: number }
  | { kind: 'cartFail'; reason?: CartErrorReason }
  | { kind: 'cartBattery'; n: number }
  | { kind: 'announcement'; announcementId: string };

export interface AppAlert {
  id: string;
  category: AlertCategory;
  important: boolean;
  createdAt: string;
  read: boolean;
  payload: AlertPayload;
}

export interface User {
  name: string;
  phone: string;
  passwordHash: string;
  photoUri?: string;
}

export interface FarmLocation {
  lat: number;
  lng: number;
  label: string;
  /** Governorate (region id from data/regions), used for local price estimates. */
  regionId?: string;
}

export interface Settings {
  location?: FarmLocation;
  preferredProducts: string[];
  preferredMarkets: string[];
  favoriteMarkets: string[];
  maxDistanceKm: number;
  cartPaired: boolean;
  /** Bluetooth id + name of the farmer's cart, to reconnect without scanning. */
  cartDeviceId?: string;
  cartName?: string;
  /** Products the farmer added with "+ Other". */
  customProducts?: Product[];
  alertPrefs: Record<AlertCategory, boolean>;
}

export interface StockItem {
  productId: string;
  qty: number;
  threshold: number;
}

export type MovementType = 'add' | 'sale' | 'weigh' | 'adjust';

export interface Movement {
  id: string;
  productId: string;
  type: MovementType;
  /** Signed change in quantity. */
  qty: number;
  unitPrice?: number;
  at: string;
}

export interface Weighing {
  id: string;
  productId: string;
  weight: number;
  at: string;
  addedToStock: boolean;
}

export interface Profile {
  onboarded: boolean;
  settings: Settings;
  stock: StockItem[];
  movements: Movement[];
  weighings: Weighing[];
  alerts: AppAlert[];
  pendingSync: number;
}

export interface AppData {
  lang: Lang | null;
  accounts: Record<string, User>;
  /** Server session tokens per account (participatory prices). */
  tokens?: Record<string, string>;
  session: string | null;
  profiles: Record<string, Profile>;
}
