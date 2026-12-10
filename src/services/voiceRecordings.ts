// Recorded explanations in Tunisian Derja (a real voice), played by the 🔊 button when the app is in Arabic.
// French and English keep the phone's text-to-speech voice. To change a recording, replace the file
// in assets/voice/ (same name; any length; .m4a).
import type { TranslationKey } from '../i18n';

export const RECORDINGS: Partial<Record<TranslationKey, number>> = {
  explain_home: require('../../assets/voice/explain-home.m4a'),
  explain_prices: require('../../assets/voice/explain-prices.m4a'),
  explain_stock: require('../../assets/voice/explain-stock.m4a'),
  explain_weigh: require('../../assets/voice/explain-weigh.m4a'),
  explain_alerts: require('../../assets/voice/explain-alerts.m4a'),
  explain_declare: require('../../assets/voice/explain-declare.m4a'),
  explain_profile: require('../../assets/voice/explain-profile.m4a'),
};
