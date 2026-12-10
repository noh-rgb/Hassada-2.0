import { MARKETS, type Market } from '../data/markets';
import { PRODUCTS, productById } from '../data/products';
import { API_BASE_URL, COMMUNITY_PRICES, USE_DEMO_DATA } from '../config';
import { loadJSON, saveJSON } from './storage';
import { distanceKm, type LatLng } from './geo';

export interface PriceQuote {
  marketId: string;
  productId: string;
  /** Today's price in TND per product unit. */
  price: number;
  /** Previous reported price. */
  prev: number;
  updatedAt: string;
  /** Last 14 daily prices, oldest first (last item = price). */
  history: number[];
}

export interface PriceSnapshot {
  fetchedAt: string;
  quotes: PriceQuote[];
}

export interface PriceResult {
  snapshot: PriceSnapshot | null;
  fromCache: boolean;
}

const CACHE_KEY = 'prices';
const HISTORY_DAYS = 14;

// ---------- Demo data generator (deterministic per day) ----------

function hashStr(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function rand(seed: string) {
  return (hashStr(seed) % 100000) / 100000;
}

const dayIndex = (d: Date) => Math.floor(new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() / 86400000);

function demoPrice(market: Market, productId: string, day: number) {
  const product = productById(productId)!;
  const marketFactor = 0.85 + rand(`${market.id}:${productId}`) * 0.3 + (market.type === 'wholesale' ? -0.05 : 0.04);
  const phase = rand(`phase:${productId}`) * Math.PI * 2;
  const seasonal = 0.1 * Math.sin(day / 6 + phase);
  const noise = (rand(`${market.id}:${productId}:${day}`) - 0.5) * 0.08;
  const spikeRoll = rand(`spike:${market.id}:${productId}:${day}`);
  const spike = spikeRoll < 0.06 ? 0.14 : spikeRoll > 0.95 ? -0.12 : 0;
  const value = product.basePrice * marketFactor * (1 + seasonal + noise + spike);
  return Math.max(0.05, Math.round(value * (product.unit === 'pcs' ? 1000 : 100)) / (product.unit === 'pcs' ? 1000 : 100));
}

export function generateDemoSnapshot(now = new Date()): PriceSnapshot {
  const quotes: PriceQuote[] = [];
  for (const market of MARKETS) {
    const [hh, mm] = market.reportTime.split(':').map(Number);
    const report = new Date(now);
    report.setHours(hh, mm, 0, 0);
    if (report > now) report.setDate(report.getDate() - 1);
    const today = dayIndex(report);
    for (const productId of market.products) {
      if (!productById(productId)) continue;
      const history: number[] = [];
      for (let i = HISTORY_DAYS - 1; i >= 0; i--) history.push(demoPrice(market, productId, today - i));
      quotes.push({
        marketId: market.id,
        productId,
        price: history[history.length - 1],
        prev: history[history.length - 2],
        updatedAt: report.toISOString(),
        history,
      });
    }
  }
  return { fetchedAt: now.toISOString(), quotes };
}

// ---------- Fetch with offline cache ----------

async function fetchRemote(): Promise<PriceSnapshot> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(`${API_BASE_URL}/prices`, { signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return (await res.json()) as PriceSnapshot;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Returns fresh prices when online, otherwise the last cached snapshot.
 * Weak connections time out after 8 s and fall back to the cache.
 */
export async function getPrices(online: boolean): Promise<PriceResult> {
  if (online) {
    try {
      // The HASSADA server has no market-price feed for this screen yet: keep the labelled demo prices.
      const snapshot = USE_DEMO_DATA || COMMUNITY_PRICES ? generateDemoSnapshot() : await fetchRemote();
      await saveJSON(CACHE_KEY, snapshot);
      return { snapshot, fromCache: false };
    } catch {
      // fall through to cache
    }
  }
  const cached = await loadJSON<PriceSnapshot>(CACHE_KEY);
  if (cached) return { snapshot: cached, fromCache: true };
  // First launch with no internet: show demo data rather than an empty app.
  if (USE_DEMO_DATA) return { snapshot: generateDemoSnapshot(), fromCache: true };
  return { snapshot: null, fromCache: true };
}

// ---------- Helpers ----------

export const changePct = (q: PriceQuote) => (q.prev > 0 ? ((q.price - q.prev) / q.prev) * 100 : 0);

export interface MarketQuote extends PriceQuote {
  market: Market;
  distance: number;
}

/** All quotes for a product, joined with market + distance, sorted by distance. */
export function quotesForProduct(snapshot: PriceSnapshot | null, productId: string, from: LatLng): MarketQuote[] {
  if (!snapshot) return [];
  return snapshot.quotes
    .filter((q) => q.productId === productId)
    .map((q) => {
      const market = MARKETS.find((m) => m.id === q.marketId)!;
      return { ...q, market, distance: distanceKm(from, market) };
    })
    .filter((q) => !!q.market)
    .sort((a, b) => a.distance - b.distance);
}

export function quotesForMarket(snapshot: PriceSnapshot | null, marketId: string): PriceQuote[] {
  if (!snapshot) return [];
  const order = PRODUCTS.map((p) => p.id);
  return snapshot.quotes.filter((q) => q.marketId === marketId).sort((a, b) => order.indexOf(a.productId) - order.indexOf(b.productId));
}

export interface BestSuggestion {
  best: MarketQuote;
  nearest: MarketQuote;
  gain: number;
}

/**
 * Best place to sell: the highest price among markets within maxKm
 * (falls back to the 3 closest markets if none are in range).
 */
export function bestMarketFor(snapshot: PriceSnapshot | null, productId: string, from: LatLng, maxKm: number): BestSuggestion | null {
  const all = quotesForProduct(snapshot, productId, from);
  if (!all.length) return null;
  let inRange = all.filter((q) => q.distance <= maxKm);
  if (!inRange.length) inRange = all.slice(0, 3);
  const nearest = inRange[0];
  const best = inRange.reduce((a, b) => (b.price > a.price ? b : a), nearest);
  return { best, nearest, gain: best.price - nearest.price };
}

export function nearbyMarkets(from: LatLng, maxKm: number) {
  const withDist = MARKETS.map((m) => ({ market: m, distance: distanceKm(from, m) })).sort((a, b) => a.distance - b.distance);
  const inRange = withDist.filter((x) => x.distance <= maxKm);
  return inRange.length ? inRange : withDist.slice(0, 3);
}
