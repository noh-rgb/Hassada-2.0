import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import NetInfo from '@react-native-community/netinfo';
import { isRTLLang, makeT, type Lang, type TFunction } from '../i18n';
import { COMMUNITY_PRICES, DEFAULT_LOCATION, DEFAULT_MAX_DISTANCE_KM } from '../config';
import { api, ApiError, governorateKey, setApiToken } from '../services/api';
import { fetchCommunityPrices, type CommunityList } from '../services/community';
import { allProducts, makeCustomProduct, productById, setCustomProducts, type Product, type Unit } from '../data/products';
import { loadJSON, saveJSON, simpleHash } from '../services/storage';
import { getPrices, type PriceSnapshot } from '../services/prices';
import { alertsFromSnapshot, dayKey } from '../services/alerts';
import { getCart } from '../services/cart';
import { uid } from '../services/format';
import type {
  AlertCategory,
  AppAlert,
  AppData,
  FarmLocation,
  Movement,
  MovementType,
  Profile,
  Settings,
  StockItem,
  User,
  Weighing,
} from './types';

const STORAGE_KEY = 'data-v1';
const MAX_ALERTS = 80;

const defaultSettings = (): Settings => ({
  preferredProducts: [],
  preferredMarkets: [],
  favoriteMarkets: [],
  maxDistanceKm: DEFAULT_MAX_DISTANCE_KM,
  cartPaired: false,
  alertPrefs: { prices: true, bigChanges: true, lowStock: true, cart: true, announcements: true, closures: true },
});

const emptyProfile = (): Profile => ({
  onboarded: false,
  settings: defaultSettings(),
  stock: [],
  movements: [],
  weighings: [],
  alerts: [],
  pendingSync: 0,
});

const initialData: AppData = { lang: null, accounts: {}, session: null, profiles: {} };

type AuthError = 'errExists' | 'errLogin' | 'errNoAccount' | 'errServer' | 'errPasswordRule' | null;

interface AppContextValue {
  ready: boolean;
  lang: Lang;
  hasChosenLang: boolean;
  t: TFunction;
  isRTL: boolean;
  setLang: (l: Lang) => void;

  online: boolean;
  user: User | null;
  profile: Profile;
  settings: Settings;
  location: FarmLocation;

  register: (name: string, phone: string, password: string) => Promise<AuthError>;
  login: (phone: string, password: string) => Promise<AuthError>;
  accountExists: (phone: string) => boolean;
  resetPassword: (phone: string, password: string) => AuthError;
  logout: () => void;
  updateUser: (patch: Partial<Pick<User, 'name' | 'photoUri'>>) => void;
  updateSettings: (patch: Partial<Settings>) => void;
  completeOnboarding: () => void;
  toggleFavorite: (marketId: string) => void;
  /** Adds a product of the farmer's own; returns it, or null if one with that name exists. */
  addCustomProduct: (name: string, unit: Unit, emoji: string) => Product | null;
  setAlertPref: (cat: AlertCategory, on: boolean) => void;

  prices: PriceSnapshot | null;
  /** Participatory prices of the day (server mode only). */
  community: CommunityList | null;
  communityFromCache: boolean;
  /** True when this account is signed in to the HASSADA server. */
  serverSignedIn: boolean;
  pricesFromCache: boolean;
  refreshing: boolean;
  refreshPrices: () => Promise<void>;

  stockOf: (productId: string) => StockItem | undefined;
  addStock: (productId: string, qty: number, type?: Extract<MovementType, 'add' | 'weigh'>) => void;
  recordSale: (productId: string, qty: number, unitPrice?: number) => boolean;
  setQuantity: (productId: string, qty: number) => void;
  setThreshold: (productId: string, threshold: number) => void;
  removeStockItem: (productId: string) => void;
  saveWeighing: (productId: string, weight: number, addToStock: boolean) => Weighing;

  alerts: AppAlert[];
  unreadCount: number;
  markRead: (id: string) => void;
  markAllRead: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<AppData>(initialData);
  const [ready, setReady] = useState(false);
  const [online, setOnline] = useState(true);
  const [prices, setPrices] = useState<PriceSnapshot | null>(null);
  const [pricesFromCache, setPricesFromCache] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [community, setCommunity] = useState<CommunityList | null>(null);
  const [communityFromCache, setCommunityFromCache] = useState(false);
  const dataRef = useRef(data);
  dataRef.current = data;

  // ---- Load & persist ----
  useEffect(() => {
    loadJSON<AppData>(STORAGE_KEY).then((saved) => {
      if (saved) setData({ ...initialData, ...saved });
      setReady(true);
    });
  }, []);

  useEffect(() => {
    if (!ready) return;
    const h = setTimeout(() => saveJSON(STORAGE_KEY, data), 250);
    return () => clearTimeout(h);
  }, [data, ready]);

  // ---- Connectivity ----
  useEffect(() => {
    return NetInfo.addEventListener((s) => {
      setOnline(!!s.isConnected && s.isInternetReachable !== false);
    });
  }, []);

  const lang: Lang = data.lang ?? 'ar';
  const t = useMemo(() => makeT(lang), [lang]);
  const user = data.session ? data.accounts[data.session] ?? null : null;
  const profile = (data.session && data.profiles[data.session]) || emptyProfile();
  const settings = profile.settings;
  // The signed-in account's server token, for every API call.
  const serverToken = data.session ? data.tokens?.[data.session] ?? null : null;
  setApiToken(serverToken);
  // Make the farmer's own products known to productById() before any screen renders.
  setCustomProducts(settings.customProducts);
  const location = settings.location ?? DEFAULT_LOCATION;

  const updateProfile = useCallback((fn: (p: Profile) => Profile) => {
    setData((d) => {
      if (!d.session) return d;
      const current = d.profiles[d.session] ?? emptyProfile();
      return { ...d, profiles: { ...d.profiles, [d.session]: fn(current) } };
    });
  }, []);

  const pushAlerts = useCallback(
    (incoming: AppAlert[]) => {
      if (!incoming.length) return;
      updateProfile((p) => {
        const ids = new Set(p.alerts.map((a) => a.id));
        const fresh = incoming.filter((a) => !ids.has(a.id));
        if (!fresh.length) return p;
        return { ...p, alerts: [...fresh, ...p.alerts].slice(0, MAX_ALERTS) };
      });
    },
    [updateProfile],
  );

  // ---- Prices ----
  const refreshPrices = useCallback(async () => {
    setRefreshing(true);
    try {
      if (COMMUNITY_PRICES) {
        // Prices come only from farmers' declarations: no demo prices are generated.
        try {
          const res = await fetchCommunityPrices();
          setCommunity(res.data);
          setCommunityFromCache(res.fromCache);
        } catch {
          setCommunityFromCache(true);
        }
        setPrices(null);
        return;
      }
      const res = await getPrices(online);
      setPrices(res.snapshot);
      setPricesFromCache(res.fromCache);
      const d = dataRef.current;
      const prof = d.session ? d.profiles[d.session] : undefined;
      if (res.snapshot && !res.fromCache && prof?.onboarded) {
        pushAlerts(alertsFromSnapshot(res.snapshot, prof.settings, prof.settings.location ?? DEFAULT_LOCATION));
      }
    } finally {
      setRefreshing(false);
    }
  }, [online, pushAlerts]);

  useEffect(() => {
    if (ready && data.session && profile.onboarded) refreshPrices();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, data.session, profile.onboarded, online]);

  // ---- Offline sync queue (stock changes made offline) ----
  useEffect(() => {
    if (online && profile.pendingSync > 0) {
      // Replace with a real POST to your API (see README). Demo: mark as synced.
      const h = setTimeout(() => updateProfile((p) => ({ ...p, pendingSync: 0 })), 1200);
      return () => clearTimeout(h);
    }
  }, [online, profile.pendingSync, updateProfile]);

  // ---- Weighing-cart problems -> alerts ----
  useEffect(() => {
    const cart = getCart();
    return cart.onStatus((s) => {
      const now = new Date().toISOString();
      if (s === 'error' && cart.errorReason !== 'permission') {
        pushAlerts([
          {
            id: `cart-fail-${Date.now()}`,
            category: 'cart',
            important: true,
            createdAt: now,
            read: false,
            payload: { kind: 'cartFail', reason: cart.errorReason ?? undefined },
          },
        ]);
      }
      if (s === 'connected' && cart.battery !== null && cart.battery < 20) {
        pushAlerts([
          { id: `cart-batt-${dayKey()}`, category: 'cart', important: true, createdAt: now, read: false, payload: { kind: 'cartBattery', n: cart.battery } },
        ]);
      }
    });
  }, [pushAlerts]);

  // ---- Auth ----
  // Local accounts on the phone, plus (when a server is configured) a server account so that
  // price declarations are tied to the signed-in farmer.
  const saveLocalSession = useCallback((name: string, phone: string, password: string, token?: string) => {
    setData((d) => {
      const prev = d.accounts[phone];
      const user: User = { ...(prev ?? {}), name: prev?.name ?? name.trim(), phone, passwordHash: simpleHash(password) };
      return {
        ...d,
        accounts: { ...d.accounts, [phone]: user },
        profiles: { ...d.profiles, [phone]: d.profiles[phone] ?? emptyProfile() },
        tokens: token ? { ...(d.tokens ?? {}), [phone]: token } : d.tokens,
        session: phone,
      };
    });
  }, []);

  const serverError = (e: unknown, conflict: AuthError): AuthError => {
    if (e instanceof ApiError) {
      if (e.status === 409) return conflict;
      if (e.status === 401) return 'errLogin';
      if (e.status === 400 && JSON.stringify(e.details ?? '').includes('password')) return 'errPasswordRule';
    }
    return 'errServer';
  };

  const register = useCallback(
    async (name: string, phone: string, password: string): Promise<AuthError> => {
      if (COMMUNITY_PRICES) {
        try {
          const res = await api<{ token: string }>('/auth/register', {
            method: 'POST',
            body: { name: name.trim(), phone: `+216${phone}`, password, role: 'worker', accept_terms: true, language: lang === 'ar' ? 'ar-TN' : lang },
          });
          saveLocalSession(name, phone, password, res.token);
          return null;
        } catch (e) {
          return serverError(e, 'errExists');
        }
      }
      if (dataRef.current.accounts[phone]) return 'errExists';
      saveLocalSession(name, phone, password);
      return null;
    },
    [lang, saveLocalSession],
  );

  const login = useCallback(
    async (phone: string, password: string): Promise<AuthError> => {
      if (COMMUNITY_PRICES) {
        try {
          const res = await api<{ token: string; user: { name: string } }>('/auth/login', {
            method: 'POST',
            body: { phone: `+216${phone}`, password },
          });
          saveLocalSession(res.user?.name ?? '', phone, password, res.token);
          return null;
        } catch (e) {
          return serverError(e, 'errLogin');
        }
      }
      const acc = dataRef.current.accounts[phone];
      if (!acc || acc.passwordHash !== simpleHash(password)) return 'errLogin';
      setData((d) => ({ ...d, session: phone, profiles: { ...d.profiles, [phone]: d.profiles[phone] ?? emptyProfile() } }));
      return null;
    },
    [saveLocalSession],
  );

  const accountExists = useCallback((phone: string) => !!dataRef.current.accounts[phone], []);

  const resetPassword = useCallback((phone: string, password: string): AuthError => {
    const acc = dataRef.current.accounts[phone];
    if (!acc) return 'errNoAccount';
    setData((d) => ({ ...d, accounts: { ...d.accounts, [phone]: { ...acc, passwordHash: simpleHash(password) } } }));
    return null;
  }, []);

  const logout = useCallback(() => {
    getCart().disconnect();
    setData((d) => {
      const tokens = { ...(d.tokens ?? {}) };
      if (d.session) delete tokens[d.session];
      return { ...d, session: null, tokens };
    });
    setCommunity(null);
  }, []);

  const updateUser = useCallback((patch: Partial<Pick<User, 'name' | 'photoUri'>>) => {
    setData((d) => {
      if (!d.session || !d.accounts[d.session]) return d;
      return { ...d, accounts: { ...d.accounts, [d.session]: { ...d.accounts[d.session], ...patch } } };
    });
  }, []);

  const updateSettings = useCallback(
    (patch: Partial<Settings>) => {
      updateProfile((p) => ({ ...p, settings: { ...p.settings, ...patch } }));
      // Keep the server profile's governorate in step (used for local price estimates).
      const region = patch.location?.regionId;
      if (COMMUNITY_PRICES && region) {
        api('/me', { method: 'PATCH', body: { governorate: governorateKey(region) } }).catch(() => undefined);
      }
    },
    [updateProfile],
  );

  const completeOnboarding = useCallback(() => updateProfile((p) => ({ ...p, onboarded: true })), [updateProfile]);

  const toggleFavorite = useCallback(
    (marketId: string) =>
      updateProfile((p) => {
        const fav = p.settings.favoriteMarkets;
        const next = fav.includes(marketId) ? fav.filter((m) => m !== marketId) : [...fav, marketId];
        return { ...p, settings: { ...p.settings, favoriteMarkets: next } };
      }),
    [updateProfile],
  );

  const addCustomProduct = useCallback(
    (name: string, unit: Unit, emoji: string): Product | null => {
      const key = name.trim().toLowerCase();
      // Same name as an existing product, in any language?
      const exists = allProducts().some((p) => [p.name.ar, p.name.fr, p.name.en].some((n) => n.toLowerCase() === key));
      if (!key || exists) return null;
      const product = makeCustomProduct(name, unit, emoji);
      updateProfile((p) => ({
        ...p,
        settings: { ...p.settings, customProducts: [...(p.settings.customProducts ?? []), product] },
      }));
      setCustomProducts([...(settings.customProducts ?? []), product]);
      return product;
    },
    [settings.customProducts, updateProfile],
  );

  const setAlertPref = useCallback(
    (cat: AlertCategory, on: boolean) =>
      updateProfile((p) => ({ ...p, settings: { ...p.settings, alertPrefs: { ...p.settings.alertPrefs, [cat]: on } } })),
    [updateProfile],
  );

  const setLang = useCallback((l: Lang) => setData((d) => ({ ...d, lang: l })), []);

  // ---- Stock ----
  const applyMovement = useCallback(
    (productId: string, delta: number, type: MovementType, unitPrice?: number, absolute?: number) => {
      updateProfile((p) => {
        const product = productById(productId);
        const existing = p.stock.find((s) => s.productId === productId);
        const before = existing?.qty ?? 0;
        const after = Math.max(0, Math.round((absolute !== undefined ? absolute : before + delta) * 1000) / 1000);
        const threshold = existing?.threshold ?? product?.lowStock ?? 0;
        const stock = existing
          ? p.stock.map((s) => (s.productId === productId ? { ...s, qty: after } : s))
          : [...p.stock, { productId, qty: after, threshold }];
        const movement: Movement = { id: uid(), productId, type, qty: after - before, unitPrice, at: new Date().toISOString() };
        let alerts = p.alerts;
        if (after <= threshold && before > threshold) {
          alerts = [
            {
              id: `low-${productId}-${Date.now()}`,
              category: 'lowStock' as const,
              important: true,
              createdAt: movement.at,
              read: false,
              payload: { kind: 'lowStock' as const, productId, qty: after },
            },
            ...alerts,
          ].slice(0, MAX_ALERTS);
        }
        return {
          ...p,
          stock,
          alerts,
          movements: [movement, ...p.movements].slice(0, 500),
          pendingSync: p.pendingSync + 1,
        };
      });
    },
    [updateProfile],
  );

  const stockOf = useCallback((productId: string) => profile.stock.find((s) => s.productId === productId), [profile.stock]);

  const addStock = useCallback(
    (productId: string, qty: number, type: 'add' | 'weigh' = 'add') => applyMovement(productId, qty, type),
    [applyMovement],
  );

  const recordSale = useCallback(
    (productId: string, qty: number, unitPrice?: number) => {
      const current = stockOf(productId)?.qty ?? 0;
      if (qty > current + 1e-9) return false;
      applyMovement(productId, -qty, 'sale', unitPrice);
      return true;
    },
    [applyMovement, stockOf],
  );

  const setQuantity = useCallback((productId: string, qty: number) => applyMovement(productId, 0, 'adjust', undefined, qty), [applyMovement]);

  const setThreshold = useCallback(
    (productId: string, threshold: number) =>
      updateProfile((p) => ({ ...p, stock: p.stock.map((s) => (s.productId === productId ? { ...s, threshold } : s)) })),
    [updateProfile],
  );

  const removeStockItem = useCallback(
    (productId: string) => updateProfile((p) => ({ ...p, stock: p.stock.filter((s) => s.productId !== productId) })),
    [updateProfile],
  );

  const saveWeighing = useCallback(
    (productId: string, weight: number, addToStock: boolean) => {
      const w: Weighing = { id: uid(), productId, weight, at: new Date().toISOString(), addedToStock: addToStock };
      updateProfile((p) => ({ ...p, weighings: [w, ...p.weighings].slice(0, 300) }));
      if (addToStock) applyMovement(productId, weight, 'weigh');
      return w;
    },
    [applyMovement, updateProfile],
  );

  // ---- Alerts (filtered by the farmer's choices) ----
  const alerts = useMemo(
    () => profile.alerts.filter((a) => settings.alertPrefs[a.category] !== false),
    [profile.alerts, settings.alertPrefs],
  );
  const unreadCount = alerts.filter((a) => !a.read).length;

  const markRead = useCallback(
    (id: string) => updateProfile((p) => ({ ...p, alerts: p.alerts.map((a) => (a.id === id ? { ...a, read: true } : a)) })),
    [updateProfile],
  );
  const markAllRead = useCallback(
    () => updateProfile((p) => ({ ...p, alerts: p.alerts.map((a) => ({ ...a, read: true })) })),
    [updateProfile],
  );

  const value: AppContextValue = {
    ready,
    lang,
    hasChosenLang: data.lang !== null,
    t,
    isRTL: isRTLLang(lang),
    setLang,
    online,
    user,
    profile,
    settings,
    location,
    register,
    login,
    accountExists,
    resetPassword,
    logout,
    updateUser,
    updateSettings,
    completeOnboarding,
    toggleFavorite,
    addCustomProduct,
    setAlertPref,
    prices,
    community,
    communityFromCache,
    serverSignedIn: !!serverToken,
    pricesFromCache,
    refreshing,
    refreshPrices,
    stockOf,
    addStock,
    recordSale,
    setQuantity,
    setThreshold,
    removeStockItem,
    saveWeighing,
    alerts,
    unreadCount,
    markRead,
    markAllRead,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside <AppProvider>');
  return ctx;
}
