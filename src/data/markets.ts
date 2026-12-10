import type { Localized } from '../i18n';

export interface Market {
  id: string;
  name: Localized;
  city: Localized;
  lat: number;
  lng: number;
  type: 'wholesale' | 'retail';
  /** Open weekdays, 0 = Sunday … 6 = Saturday. */
  days: number[];
  opens: string;
  closes: string;
  /** Time prices are usually reported (HH:MM). */
  reportTime: string;
  /** Products traded at this market (subset of PRODUCTS ids). */
  products: string[];
}

const ALL = ['tomato', 'pepper', 'potato', 'onion', 'olives', 'olive_oil', 'dates', 'orange', 'lemon', 'fig', 'almond', 'eggs', 'milk'];
const VEG = ['tomato', 'pepper', 'potato', 'onion', 'orange', 'lemon', 'eggs', 'milk'];

// Sample markets with approximate coordinates. Schedules are illustrative demo data —
// replace with the official market list from your data provider.
export const MARKETS: Market[] = [
  {
    id: 'tunis-central', type: 'retail', lat: 36.7996, lng: 10.1797, days: [0, 2, 3, 4, 5, 6], opens: '06:00', closes: '14:00', reportTime: '08:00', products: ALL,
    name: { ar: 'السوق المركزية بتونس', fr: 'Marché central de Tunis', en: 'Tunis Central Market' },
    city: { ar: 'تونس', fr: 'Tunis', en: 'Tunis' },
  },
  {
    id: 'bir-kassaa', type: 'wholesale', lat: 36.7431, lng: 10.2198, days: [1, 2, 3, 4, 5, 6], opens: '03:00', closes: '11:00', reportTime: '07:00', products: ALL,
    name: { ar: 'سوق الجملة ببئر القصعة', fr: 'Marché de gros de Bir El Kassaa', en: 'Bir El Kassaa Wholesale' },
    city: { ar: 'بن عروس', fr: 'Ben Arous', en: 'Ben Arous' },
  },
  {
    id: 'ariana', type: 'retail', lat: 36.8625, lng: 10.1956, days: [0, 2, 3, 4, 5, 6], opens: '06:30', closes: '13:30', reportTime: '08:30', products: VEG.concat(['olives', 'dates']),
    name: { ar: 'سوق أريانة', fr: "Marché de l'Ariana", en: 'Ariana Market' },
    city: { ar: 'أريانة', fr: 'Ariana', en: 'Ariana' },
  },
  {
    id: 'manouba', type: 'retail', lat: 36.8081, lng: 10.0972, days: [0, 3, 6], opens: '06:00', closes: '13:00', reportTime: '08:00', products: VEG.concat(['olives', 'olive_oil', 'fig']),
    name: { ar: 'سوق منوبة', fr: 'Souk de la Manouba', en: 'Manouba Market' },
    city: { ar: 'منوبة', fr: 'Manouba', en: 'Manouba' },
  },
  {
    id: 'mornag', type: 'retail', lat: 36.6847, lng: 10.2869, days: [0, 4], opens: '06:00', closes: '12:30', reportTime: '07:30', products: VEG.concat(['olive_oil', 'almond']),
    name: { ar: 'السوق الأسبوعية بمرناق', fr: 'Souk hebdomadaire de Mornag', en: 'Mornag Weekly Market' },
    city: { ar: 'بن عروس', fr: 'Ben Arous', en: 'Ben Arous' },
  },
  {
    id: 'nabeul', type: 'retail', lat: 36.4561, lng: 10.7376, days: [5], opens: '06:00', closes: '14:00', reportTime: '08:00', products: ALL,
    name: { ar: 'سوق الجمعة بنابل', fr: 'Marché du vendredi de Nabeul', en: 'Nabeul Friday Market' },
    city: { ar: 'نابل', fr: 'Nabeul', en: 'Nabeul' },
  },
  {
    id: 'zaghouan', type: 'retail', lat: 36.4029, lng: 10.1429, days: [1, 4], opens: '06:00', closes: '13:00', reportTime: '08:00', products: VEG.concat(['olives', 'olive_oil', 'almond', 'fig']),
    name: { ar: 'سوق زغوان', fr: 'Souk de Zaghouan', en: 'Zaghouan Market' },
    city: { ar: 'زغوان', fr: 'Zaghouan', en: 'Zaghouan' },
  },
  {
    id: 'bizerte', type: 'retail', lat: 37.2744, lng: 9.8739, days: [0, 2, 3, 4, 5, 6], opens: '06:00', closes: '14:00', reportTime: '08:30', products: VEG.concat(['olives', 'fig']),
    name: { ar: 'السوق المركزية ببنزرت', fr: 'Marché central de Bizerte', en: 'Bizerte Central Market' },
    city: { ar: 'بنزرت', fr: 'Bizerte', en: 'Bizerte' },
  },
  {
    id: 'beja', type: 'retail', lat: 36.7256, lng: 9.1817, days: [1, 4], opens: '06:00', closes: '13:00', reportTime: '08:00', products: VEG.concat(['olive_oil', 'fig']),
    name: { ar: 'سوق باجة', fr: 'Souk de Béja', en: 'Béja Market' },
    city: { ar: 'باجة', fr: 'Béja', en: 'Béja' },
  },
  {
    id: 'sousse', type: 'wholesale', lat: 35.8256, lng: 10.6084, days: [1, 2, 3, 4, 5, 6], opens: '03:30', closes: '11:00', reportTime: '07:00', products: ALL,
    name: { ar: 'سوق الجملة بسوسة', fr: 'Marché de gros de Sousse', en: 'Sousse Wholesale' },
    city: { ar: 'سوسة', fr: 'Sousse', en: 'Sousse' },
  },
  {
    id: 'kairouan', type: 'retail', lat: 35.6781, lng: 10.0963, days: [1, 3, 6], opens: '06:00', closes: '13:00', reportTime: '08:00', products: VEG.concat(['olives', 'olive_oil', 'almond']),
    name: { ar: 'سوق القيروان', fr: 'Souk de Kairouan', en: 'Kairouan Market' },
    city: { ar: 'القيروان', fr: 'Kairouan', en: 'Kairouan' },
  },
  {
    id: 'sfax', type: 'wholesale', lat: 34.7406, lng: 10.7603, days: [1, 2, 3, 4, 5, 6], opens: '03:30', closes: '11:00', reportTime: '07:00', products: ALL,
    name: { ar: 'سوق الجملة بصفاقس', fr: 'Marché de gros de Sfax', en: 'Sfax Wholesale' },
    city: { ar: 'صفاقس', fr: 'Sfax', en: 'Sfax' },
  },
  {
    id: 'gabes', type: 'retail', lat: 33.8815, lng: 10.0982, days: [0, 2, 3, 4, 5, 6], opens: '06:00', closes: '13:30', reportTime: '08:00', products: VEG.concat(['dates', 'olive_oil']),
    name: { ar: 'سوق جارة بقابس', fr: 'Marché de Jara, Gabès', en: 'Jara Market, Gabès' },
    city: { ar: 'قابس', fr: 'Gabès', en: 'Gabès' },
  },
  {
    id: 'gafsa-pistachio', type: 'wholesale', lat: 34.4250, lng: 8.7842, days: [1, 2, 3, 4, 5, 6], opens: '06:00', closes: '13:00', reportTime: '08:00',
    products: ['pistachio', 'almond', 'olive_oil', 'dates'],
    name: { ar: 'سوق الفستق بقفصة', fr: 'Souk de la pistache de Gafsa', en: 'Gafsa Pistachio Souk' },
    city: { ar: 'قفصة', fr: 'Gafsa', en: 'Gafsa' },
  },
  {
    id: 'tozeur', type: 'retail', lat: 33.9197, lng: 8.1335, days: [0, 3], opens: '06:00', closes: '13:00', reportTime: '08:00', products: ['dates', 'tomato', 'pepper', 'onion', 'eggs', 'milk'],
    name: { ar: 'سوق توزر', fr: 'Souk de Tozeur', en: 'Tozeur Market' },
    city: { ar: 'توزر', fr: 'Tozeur', en: 'Tozeur' },
  },
];

export const marketById = (id: string) => MARKETS.find((m) => m.id === id);
