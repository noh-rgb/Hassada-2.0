import en, { type Dictionary, type TranslationKey } from './en';
import fr from './fr';
import ar from './ar';

export type Lang = 'ar' | 'fr' | 'en';
export type { TranslationKey };
export type Localized = Record<Lang, string>;

export const dictionaries: Record<Lang, Dictionary> = { ar, fr, en };

export const LANGUAGES: { code: Lang; label: string; sub: string }[] = [
  { code: 'ar', label: 'العربية', sub: 'Arabe' },
  { code: 'fr', label: 'Français', sub: 'الفرنسية' },
  { code: 'en', label: 'English', sub: 'الإنجليزية' },
];

export const isRTLLang = (lang: Lang) => lang === 'ar';

/** Intl locale with Latin digits (common usage in Tunisia). */
export const intlLocale = (lang: Lang) =>
  lang === 'ar' ? 'ar-TN-u-nu-latn' : lang === 'fr' ? 'fr-TN' : 'en-GB';

export type TParams = Record<string, string | number>;
export type TFunction = (key: TranslationKey, params?: TParams) => string;

export function makeT(lang: Lang): TFunction {
  const dict = dictionaries[lang] ?? en;
  return (key, params) => {
    let s = dict[key] ?? en[key] ?? key;
    if (params) {
      for (const [k, v] of Object.entries(params)) {
        s = s.split(`{${k}}`).join(String(v));
      }
    }
    return s;
  };
}
