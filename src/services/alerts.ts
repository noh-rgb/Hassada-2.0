import { BIG_CHANGE_PCT } from '../config';
import { DEMO_ANNOUNCEMENTS } from '../data/announcements';
import { marketById } from '../data/markets';
import { productById } from '../data/products';
import type { Lang, TFunction } from '../i18n';
import type { AppAlert, Settings } from '../store/types';
import { formatPricePerUnit, formatQty } from './format';
import { changePct, nearbyMarkets, type PriceSnapshot } from './prices';
import type { LatLng } from './geo';

const dayKey = (d = new Date()) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;

/**
 * Turns a fresh price snapshot into alerts, following the "less is more" rule:
 *  - routine updates  -> ONE daily summary (not important, no notification)
 *  - big changes (>= BIG_CHANGE_PCT) on the farmer's own products & markets -> important
 *  - announcements / closures from the feed
 */
export function alertsFromSnapshot(snapshot: PriceSnapshot, settings: Settings, from: LatLng): AppAlert[] {
  const now = new Date().toISOString();
  const day = dayKey();
  const products = settings.preferredProducts.length ? settings.preferredProducts : [];
  const markets = settings.preferredMarkets.length
    ? settings.preferredMarkets
    : nearbyMarkets(from, settings.maxDistanceKm).slice(0, 4).map((x) => x.market.id);

  const relevant = snapshot.quotes.filter(
    (q) => markets.includes(q.marketId) && (products.length === 0 || products.includes(q.productId)),
  );
  const out: AppAlert[] = [];

  if (relevant.length) {
    // Daily summary: highlight the best price relative to its product's base price.
    const best = relevant.reduce((a, b) => {
      const ra = a.price / (productById(a.productId)?.basePrice ?? 1);
      const rb = b.price / (productById(b.productId)?.basePrice ?? 1);
      return rb > ra ? b : a;
    });
    out.push({
      id: `summary-${day}`,
      category: 'prices',
      important: false,
      createdAt: now,
      read: false,
      payload: { kind: 'summary', n: relevant.length, productId: best.productId, marketId: best.marketId, price: best.price },
    });
  }

  for (const q of relevant) {
    const pct = changePct(q);
    if (Math.abs(pct) >= BIG_CHANGE_PCT) {
      out.push({
        id: `big-${day}-${q.productId}-${q.marketId}`,
        category: 'bigChanges',
        important: true,
        createdAt: now,
        read: false,
        payload: { kind: 'bigChange', productId: q.productId, marketId: q.marketId, pct: Math.round(pct), price: q.price },
      });
    }
  }

  for (const a of DEMO_ANNOUNCEMENTS) {
    if (a.category === 'closures' && a.marketId && !markets.includes(a.marketId)) continue;
    out.push({
      id: `ann-${a.id}`,
      category: a.category,
      important: a.important,
      createdAt: now,
      read: false,
      payload: { kind: 'announcement', announcementId: a.id },
    });
  }
  return out;
}

export function alertText(alert: AppAlert, t: TFunction, lang: Lang): { title: string; body: string } {
  const p = alert.payload;
  switch (p.kind) {
    case 'summary': {
      const product = productById(p.productId);
      const market = marketById(p.marketId);
      return {
        title: t('a_summary_title'),
        body: t('a_summary_body', {
          n: p.n,
          product: product?.name[lang] ?? '',
          price: product ? formatPricePerUnit(p.price, product.unit, t) : '',
          market: market?.name[lang] ?? '',
        }),
      };
    }
    case 'bigChange': {
      const product = productById(p.productId);
      const market = marketById(p.marketId);
      const name = product?.name[lang] ?? '';
      return {
        title: t(p.pct >= 0 ? 'a_bigUp_title' : 'a_bigDown_title', { product: name, pct: Math.abs(p.pct) }),
        body: t('a_big_body', { market: market?.name[lang] ?? '', price: product ? formatPricePerUnit(p.price, product.unit, t) : '' }),
      };
    }
    case 'lowStock': {
      const product = productById(p.productId);
      return {
        title: t('a_lowStock_title', { product: product?.name[lang] ?? '' }),
        body: t('a_lowStock_body', { qty: product ? formatQty(p.qty, product.unit, t) : String(p.qty) }),
      };
    }
    case 'cartFail':
      return { title: t('a_cart_title'), body: p.reason ? t(`cartErr_${p.reason}`) : t('a_cart_fail') };
    case 'cartBattery':
      return { title: t('a_cart_title'), body: t('a_cart_battery', { n: p.n }) };
    case 'announcement': {
      const a = DEMO_ANNOUNCEMENTS.find((x) => x.id === p.announcementId);
      return { title: a?.title[lang] ?? '', body: a?.body[lang] ?? '' };
    }
  }
}

export { dayKey };
