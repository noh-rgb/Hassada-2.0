// Hassada design tokens — primary brand color is #385B35.
export const colors = {
  primary: '#385B35',
  primaryDark: '#2A4528',
  primaryLight: '#4E7A4A',
  primaryTint: '#E7EEE5',
  primarySoft: '#D3E2CF',
  bg: '#F2F4F0',
  card: '#FFFFFF',
  text: '#1D261C',
  textMuted: '#6A7466',
  textOnPrimary: '#FFFFFF',
  border: '#E1E6DE',
  up: '#2E7D32',
  upBg: '#E3F1E3',
  down: '#C0392B',
  downBg: '#FBE7E4',
  warning: '#C98A00',
  warningBg: '#FFF4D6',
  sun: '#F2B33D',
  info: '#2F6FA6',
  infoBg: '#E4EEF7',
  overlay: 'rgba(0,0,0,0.45)',
};

export const radius = { sm: 10, md: 16, lg: 22, xl: 28, pill: 999 };

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 28 };

// Large, readable type for users with limited digital experience.
export const font = {
  xs: 13,
  sm: 15,
  md: 17,
  lg: 20,
  xl: 24,
  xxl: 32,
  huge: 56,
};

export const shadow = {
  shadowColor: '#1D261C',
  shadowOpacity: 0.07,
  shadowRadius: 12,
  shadowOffset: { width: 0, height: 4 },
  elevation: 3,
};

// Minimum touch target (accessibility).
export const TOUCH = 56;
