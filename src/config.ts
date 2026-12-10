// App-wide configuration.
//
// To use a real backend, set EXPO_PUBLIC_API_URL in a `.env` file, e.g.
//   EXPO_PUBLIC_API_URL=https://api.example.tn
// The API is expected to expose GET /prices returning a PriceSnapshot
// and GET /announcements returning Announcement[] (see src/services/api.ts).
// Without it, the app runs on generated demo data.

export const API_BASE_URL: string | undefined = process.env.EXPO_PUBLIC_API_URL || undefined;

export const USE_DEMO_DATA = !API_BASE_URL;

/**
 * Participatory prices: with a server, prices come only from farmers' declarations
 * (median of the day). Without one (Expo Go demo, web demo) the labelled demo prices are shown.
 */
export const COMMUNITY_PRICES = !!API_BASE_URL;

/** A price change of at least this many percent is treated as "important". */
export const BIG_CHANGE_PCT = 8;

/** Default radius used to find nearby markets, in km. */
export const DEFAULT_MAX_DISTANCE_KM = 60;

/** Default farm location when none is set (Tunis). */
export const DEFAULT_LOCATION = { lat: 36.8065, lng: 10.1815, label: 'Tunis' };

/** Support contact — replace with the real numbers. */
export const SUPPORT_PHONE = '+21670000000';
export const SUPPORT_WHATSAPP = '21670000000';

/** Demo-only SMS reset code (until a real SMS backend is connected). */
export const DEMO_RESET_CODE = '1234';

/**
 * Weighing-cart driver:
 *  'auto'      → real Bluetooth in a development/production build, simulator in Expo Go (default)
 *  'ble'       → always Bluetooth
 *  'simulated' → always the demo simulator (useful for demos without hardware)
 * Can be overridden with EXPO_PUBLIC_CART_MODE in .env.
 */
export type CartMode = 'auto' | 'ble' | 'simulated';
const envCartMode = process.env.EXPO_PUBLIC_CART_MODE as CartMode | undefined;
export const CART_MODE: CartMode = envCartMode === 'ble' || envCartMode === 'simulated' ? envCartMode : 'auto';
