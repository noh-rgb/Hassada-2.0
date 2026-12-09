import { intlLocale, type Lang, type TFunction } from '../i18n';
import type { Unit } from '../data/products';

export const unitLabel = (unit: Unit, t: TFunction) => t(`unit_${unit}` as const);

/** 1.8 -> "1.800 TND" (Tunisian dinar uses 3 decimals / millimes). */
export const formatPrice = (value: number, t: TFunction) => `${value.toFixed(3)} ${t('currency')}`;

export const formatPricePerUnit = (value: number, unit: Unit, t: TFunction) =>
  `${value.toFixed(3)} ${t('currency')}/${unitLabel(unit, t)}`;

/** Quantities: up to 2 decimals for kg/L, integer for pieces. */
export const formatQty = (qty: number, unit: Unit, t: TFunction) => {
  const n = unit === 'pcs' ? Math.round(qty).toString() : trimNumber(qty, 2);
  return `${n} ${unitLabel(unit, t)}`;
};

export const trimNumber = (n: number, decimals = 2) => {
  const s = n.toFixed(decimals);
  return s.includes('.') ? s.replace(/\.?0+$/, '') : s;
};

const pad = (n: number) => (n < 10 ? `0${n}` : `${n}`);

export const formatClock = (iso: string) => {
  const d = new Date(iso);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

export const isSameDay = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

export function formatDay(iso: string, lang: Lang, t: TFunction) {
  const d = new Date(iso);
  const now = new Date();
  if (isSameDay(d, now)) return t('today');
  const y = new Date(now);
  y.setDate(now.getDate() - 1);
  if (isSameDay(d, y)) return t('yesterday');
  try {
    return d.toLocaleDateString(intlLocale(lang), { day: 'numeric', month: 'short' });
  } catch {
    return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}`;
  }
}

/** "Today 08:00" / "Yesterday 07:30" / "3 Dec 08:00" */
export const formatWhen = (iso: string, lang: Lang, t: TFunction) => `${formatDay(iso, lang, t)} ${formatClock(iso)}`;

export function formatLongDate(date: Date, lang: Lang) {
  try {
    return date.toLocaleDateString(intlLocale(lang), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  } catch {
    return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()}`;
  }
}

export function weekdayName(day: number, lang: Lang) {
  // 2023-01-01 was a Sunday.
  const d = new Date(2023, 0, 1 + day);
  try {
    return d.toLocaleDateString(intlLocale(lang), { weekday: 'short' });
  } catch {
    return ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][day];
  }
}

/** Parse user-typed numbers, accepting "1,5" and Arabic-Indic digits. */
export function parseNumber(input: string): number {
  const western = input
    .replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (c) => String(c.charCodeAt(0) - 0x06f0))
    .replace(',', '.')
    .replace(/[^0-9.]/g, '');
  const n = parseFloat(western);
  return Number.isFinite(n) ? n : NaN;
}

export const uid = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

/** Keeps the 8 local digits of a Tunisian phone number (accepts +216 and Arabic digits). */
export const normalizePhone = (s: string) =>
  s.replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 0x0660)).replace(/\D/g, '').replace(/^216(?=\d{8}$)/, '');
