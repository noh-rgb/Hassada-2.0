import type { Localized } from '../i18n';

export type Unit = 'kg' | 'L' | 'pcs';

export interface Product {
  id: string;
  emoji: string;
  unit: Unit;
  /** Reference market price in TND per unit — used by the demo price generator. */
  basePrice: number;
  /** Default low-stock warning threshold, in the product's unit. */
  lowStock: number;
  name: Localized;
}

export const PRODUCTS: Product[] = [
  { id: 'tomato', emoji: '🍅', unit: 'kg', basePrice: 1.8, lowStock: 20, name: { ar: 'طماطم', fr: 'Tomates', en: 'Tomatoes' } },
  { id: 'pepper', emoji: '🌶️', unit: 'kg', basePrice: 2.6, lowStock: 15, name: { ar: 'فلفل', fr: 'Piments', en: 'Peppers' } },
  { id: 'potato', emoji: '🥔', unit: 'kg', basePrice: 1.5, lowStock: 25, name: { ar: 'بطاطا', fr: 'Pommes de terre', en: 'Potatoes' } },
  { id: 'onion', emoji: '🧅', unit: 'kg', basePrice: 1.2, lowStock: 20, name: { ar: 'بصل', fr: 'Oignons', en: 'Onions' } },
  { id: 'olives', emoji: '🫒', unit: 'kg', basePrice: 7.5, lowStock: 10, name: { ar: 'زيتون', fr: 'Olives', en: 'Olives' } },
  { id: 'olive_oil', emoji: '🛢️', unit: 'L', basePrice: 21.0, lowStock: 5, name: { ar: 'زيت زيتون', fr: "Huile d'olive", en: 'Olive oil' } },
  { id: 'dates', emoji: '🌴', unit: 'kg', basePrice: 9.0, lowStock: 10, name: { ar: 'تمر', fr: 'Dattes', en: 'Dates' } },
  { id: 'orange', emoji: '🍊', unit: 'kg', basePrice: 2.2, lowStock: 20, name: { ar: 'برتقال', fr: 'Oranges', en: 'Oranges' } },
  { id: 'lemon', emoji: '🍋', unit: 'kg', basePrice: 3.0, lowStock: 10, name: { ar: 'قارص', fr: 'Citrons', en: 'Lemons' } },
  { id: 'fig', emoji: '🟣', unit: 'kg', basePrice: 6.0, lowStock: 5, name: { ar: 'كرموس', fr: 'Figues', en: 'Figs' } },
  { id: 'almond', emoji: '🌰', unit: 'kg', basePrice: 28.0, lowStock: 3, name: { ar: 'لوز', fr: 'Amandes', en: 'Almonds' } },
  { id: 'eggs', emoji: '🥚', unit: 'pcs', basePrice: 0.38, lowStock: 30, name: { ar: 'بيض', fr: 'Œufs', en: 'Eggs' } },
  { id: 'milk', emoji: '🥛', unit: 'L', basePrice: 1.45, lowStock: 10, name: { ar: 'حليب', fr: 'Lait', en: 'Milk' } },
];

export const productById = (id: string) => PRODUCTS.find((p) => p.id === id);
