// Participatory prices (prix participatifs): farmers declare the price they sold at today;
// the server publishes a daily estimate per product (median, Q1–Q3, number of declarations).
import { api } from './api';
import { loadJSON, saveJSON } from './storage';
import { PRODUCTS, productById, type Product, type Unit } from '../data/products';
import type { Lang } from '../i18n';

export type CropCategory = 'vegetables' | 'fruits' | 'olives' | 'grains' | 'dairy' | 'herbs' | 'other';
export const CATEGORIES: CropCategory[] = ['vegetables', 'fruits', 'olives', 'grains', 'dairy', 'herbs', 'other'];

export interface Crop {
  key: string;
  name_ar: string;
  name_fr: string | null;
  name_en: string | null;
  category: CropCategory;
  unit: Unit;
  image_url: string | null;
  added_by_farmer?: boolean;
}

export type EstimateStatus = 'ok' | 'insufficient' | 'none';

export interface CommunityPrice {
  crop: string;
  name_ar: string;
  name_fr: string | null;
  name_en: string | null;
  category: CropCategory;
  image_url: string | null;
  unit: Unit;
  date: string | null;
  status: EstimateStatus;
  contributions: number;
  median: number | null;
  q1: number | null;
  q3: number | null;
  min: number | null;
  max: number | null;
  outliers: number;
  updated_at: string | null;
}

export interface CommunityList {
  date: string;
  scope: string;
  min_contributions: number;
  prices: CommunityPrice[];
}

export interface Contribution {
  id: string;
  crop: string;
  unit: Unit;
  price: number;
  contribution_date: string;
  is_outlier: boolean;
  status: 'valid' | 'rejected';
  created_at: string;
}

// ---------- App product ↔ server catalogue ----------

/** The app calls the olive product "olives"; the shared catalogue calls it "olive". */
const ALIAS: Record<string, string> = { olives: 'olive' };
const REVERSE: Record<string, string> = { olive: 'olives' };
export const cropKeyOf = (productId: string) => ALIAS[productId] ?? productId;

const CATEGORY_EMOJI: Record<CropCategory, string> = {
  vegetables: '🥬', fruits: '🍎', olives: '🫒', grains: '🌾', dairy: '🥛', herbs: '🌿', other: '🧺',
};

/** Category used when the app proposes one of its own products to the shared catalogue. */
const APP_CATEGORY: Record<string, CropCategory> = {
  tomato: 'vegetables', pepper: 'vegetables', potato: 'vegetables', onion: 'vegetables',
  olives: 'olives', olive_oil: 'olives', dates: 'fruits', orange: 'fruits', lemon: 'fruits',
  fig: 'fruits', almond: 'fruits', pistachio: 'fruits', eggs: 'dairy', milk: 'dairy',
};
export const appCategory = (p: Product): CropCategory => APP_CATEGORY[p.id] ?? 'other';

/** A server crop shown with the app's own icon and names when the app knows it. */
export function productForCrop(c: { key: string; name_ar: string; name_fr: string | null; name_en: string | null; category: CropCategory; unit: Unit }): Product {
  const local = productById(REVERSE[c.key] ?? c.key);
  if (local) return local;
  const fallback = c.name_fr || c.name_en || c.name_ar;
  return {
    id: c.key,
    emoji: CATEGORY_EMOJI[c.category] ?? '🧺',
    unit: c.unit,
    basePrice: 0,
    lowStock: 5,
    name: { ar: c.name_ar || fallback, fr: c.name_fr || fallback, en: c.name_en || c.name_fr || fallback },
    custom: true,
  };
}

export const cropName = (c: Pick<Crop, 'key' | 'name_ar' | 'name_fr' | 'name_en' | 'category' | 'unit'>, lang: Lang) =>
  productForCrop(c).name[lang];

// ---------- API ----------

const CACHE = 'community-prices';

/** Today's estimates; falls back to the last list saved on the phone when offline. */
export async function fetchCommunityPrices(params: { q?: string; category?: string; governorate?: string } = {}) {
  const qs = new URLSearchParams();
  if (params.q) qs.set('q', params.q);
  if (params.category) qs.set('category', params.category);
  if (params.governorate) qs.set('governorate', params.governorate);
  const path = `/prices/community${qs.toString() ? `?${qs}` : ''}`;
  try {
    const data = await api<CommunityList>(path);
    if (!params.q && !params.category && !params.governorate) await saveJSON(CACHE, { ...data, savedAt: new Date().toISOString() });
    return { data, fromCache: false };
  } catch (e) {
    const cached = await loadJSON<CommunityList & { savedAt: string }>(CACHE);
    if (cached && !params.q && !params.category && !params.governorate) return { data: cached, fromCache: true, error: e };
    throw e;
  }
}

export const fetchHistory = (crop: string, unit: Unit, days = 30, governorate?: string) =>
  api<{ history: CommunityPrice[]; min_contributions: number }>(
    `/prices/community/history?crop=${encodeURIComponent(crop)}&unit=${unit}&days=${days}${governorate ? `&governorate=${encodeURIComponent(governorate)}` : ''}`,
  );

export const fetchCatalogue = (q?: string) => api<{ crops: Crop[] }>(`/crops${q ? `?q=${encodeURIComponent(q)}` : ''}`);

export const fetchMine = () => api<{ date: string; contributions: Contribution[] }>('/contributions/mine');

export const declarePrice = (crop: string, price: number, unit: Unit) =>
  api<{ contribution: Contribution; today: { status: EstimateStatus; count: number; median?: number; q1?: number; q3?: number } }>(
    '/contributions',
    { method: 'POST', body: { crop, price, unit } },
  );

export const createCrop = (body: { key?: string; name: string; name_ar?: string; name_fr?: string; category: CropCategory; unit: Unit }) =>
  api<{ crop: Crop }>('/crops', { method: 'POST', body });

/** All app products, so the farmer can declare one the server catalogue does not have yet. */
export const appProducts = () => PRODUCTS;
