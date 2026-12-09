import type { Localized } from '../i18n';

export interface Announcement {
  id: string;
  category: 'announcements' | 'closures';
  important: boolean;
  marketId?: string;
  title: Localized;
  body: Localized;
}

// Demo feed. In production these come from the server (see src/services/api.ts).
export const DEMO_ANNOUNCEMENTS: Announcement[] = [
  {
    id: 'ann-olive-season',
    category: 'announcements',
    important: true,
    title: {
      ar: 'موسم جني الزيتون',
      fr: 'Saison de la cueillette des olives',
      en: 'Olive harvest season',
    },
    body: {
      ar: 'نقاط تجميع جديدة للزيتون مفتوحة هذا الأسبوع. اسألي في المعصرة الأقرب إليك.',
      fr: 'De nouveaux points de collecte des olives ouvrent cette semaine. Renseignez-vous auprès de l’huilerie la plus proche.',
      en: 'New olive collection points open this week. Ask at your nearest oil mill.',
    },
  },
  {
    id: 'ann-weather',
    category: 'announcements',
    important: false,
    title: { ar: 'أمطار منتظرة', fr: 'Pluies attendues', en: 'Rain expected' },
    body: {
      ar: 'أمطار متوقعة نهاية الأسبوع في الشمال. احمي محاصيلك المقطوفة.',
      fr: 'Pluies prévues ce week-end dans le Nord. Protégez vos récoltes cueillies.',
      en: 'Rain is expected in the North this weekend. Protect your harvested produce.',
    },
  },
  {
    id: 'close-manouba',
    category: 'closures',
    important: true,
    marketId: 'manouba',
    title: { ar: 'تغيير توقيت سوق منوبة', fr: 'Nouvel horaire du souk de la Manouba', en: 'Manouba market: new hours' },
    body: {
      ar: 'ابتداءً من الأسبوع القادم، يفتح السوق من 7:00 إلى 13:00.',
      fr: 'À partir de la semaine prochaine, le marché ouvre de 7h00 à 13h00.',
      en: 'From next week, the market opens from 07:00 to 13:00.',
    },
  },
];
