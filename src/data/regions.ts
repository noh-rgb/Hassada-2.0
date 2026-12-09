import type { Localized } from '../i18n';

export interface Region {
  id: string;
  name: Localized;
  lat: number;
  lng: number;
}

// The 24 Tunisian governorates (approximate centre points).
export const REGIONS: Region[] = [
  { id: 'tunis', lat: 36.8065, lng: 10.1815, name: { ar: 'تونس', fr: 'Tunis', en: 'Tunis' } },
  { id: 'ariana', lat: 36.8625, lng: 10.1956, name: { ar: 'أريانة', fr: 'Ariana', en: 'Ariana' } },
  { id: 'benarous', lat: 36.7531, lng: 10.2189, name: { ar: 'بن عروس', fr: 'Ben Arous', en: 'Ben Arous' } },
  { id: 'manouba', lat: 36.8081, lng: 10.0972, name: { ar: 'منوبة', fr: 'Manouba', en: 'Manouba' } },
  { id: 'nabeul', lat: 36.4561, lng: 10.7376, name: { ar: 'نابل', fr: 'Nabeul', en: 'Nabeul' } },
  { id: 'zaghouan', lat: 36.4029, lng: 10.1429, name: { ar: 'زغوان', fr: 'Zaghouan', en: 'Zaghouan' } },
  { id: 'bizerte', lat: 37.2744, lng: 9.8739, name: { ar: 'بنزرت', fr: 'Bizerte', en: 'Bizerte' } },
  { id: 'beja', lat: 36.7256, lng: 9.1817, name: { ar: 'باجة', fr: 'Béja', en: 'Béja' } },
  { id: 'jendouba', lat: 36.5011, lng: 8.7802, name: { ar: 'جندوبة', fr: 'Jendouba', en: 'Jendouba' } },
  { id: 'kef', lat: 36.1742, lng: 8.7049, name: { ar: 'الكاف', fr: 'Le Kef', en: 'Kef' } },
  { id: 'siliana', lat: 36.0849, lng: 9.3708, name: { ar: 'سليانة', fr: 'Siliana', en: 'Siliana' } },
  { id: 'sousse', lat: 35.8256, lng: 10.6084, name: { ar: 'سوسة', fr: 'Sousse', en: 'Sousse' } },
  { id: 'monastir', lat: 35.7643, lng: 10.8113, name: { ar: 'المنستير', fr: 'Monastir', en: 'Monastir' } },
  { id: 'mahdia', lat: 35.5047, lng: 11.0622, name: { ar: 'المهدية', fr: 'Mahdia', en: 'Mahdia' } },
  { id: 'sfax', lat: 34.7406, lng: 10.7603, name: { ar: 'صفاقس', fr: 'Sfax', en: 'Sfax' } },
  { id: 'kairouan', lat: 35.6781, lng: 10.0963, name: { ar: 'القيروان', fr: 'Kairouan', en: 'Kairouan' } },
  { id: 'kasserine', lat: 35.1676, lng: 8.8365, name: { ar: 'القصرين', fr: 'Kasserine', en: 'Kasserine' } },
  { id: 'sidibouzid', lat: 35.0382, lng: 9.4849, name: { ar: 'سيدي بوزيد', fr: 'Sidi Bouzid', en: 'Sidi Bouzid' } },
  { id: 'gabes', lat: 33.8815, lng: 10.0982, name: { ar: 'قابس', fr: 'Gabès', en: 'Gabès' } },
  { id: 'medenine', lat: 33.3549, lng: 10.5055, name: { ar: 'مدنين', fr: 'Médenine', en: 'Medenine' } },
  { id: 'tataouine', lat: 32.9297, lng: 10.4518, name: { ar: 'تطاوين', fr: 'Tataouine', en: 'Tataouine' } },
  { id: 'gafsa', lat: 34.425, lng: 8.7842, name: { ar: 'قفصة', fr: 'Gafsa', en: 'Gafsa' } },
  { id: 'tozeur', lat: 33.9197, lng: 8.1335, name: { ar: 'توزر', fr: 'Tozeur', en: 'Tozeur' } },
  { id: 'kebili', lat: 33.7044, lng: 8.969, name: { ar: 'قبلي', fr: 'Kébili', en: 'Kebili' } },
];
