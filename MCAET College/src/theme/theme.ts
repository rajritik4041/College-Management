import { MD3DarkTheme, MD3LightTheme, MD3Theme } from 'react-native-paper';

export const PALETTE = {
  primary: '#123B66',
  secondary: '#1D5D91',
  accent: '#2563EB',
  background: '#F4F7FB',
  card: '#FFFFFF',
  textMain: '#172B45',
  textSecondary: '#64748B',
  border: '#E2E8F0',
  success: '#15803D',
  successSoft: '#DCFCE7',
  warning: '#D97706',
  warningSoft: '#FEF3C7',
  error: '#DC2626',
  errorSoft: '#FEE2E2',
  infoSoft: '#DBEAFE',
};

export const DARK_PALETTE = {
  primary: '#3B82F6',
  secondary: '#1D5D91',
  accent: '#60A5FA',
  background: '#0B1523',
  card: '#132238',
  textMain: '#F1F5F9',
  textSecondary: '#94A3B8',
  border: '#23354F',
  success: '#22C55E',
  successSoft: '#14532D',
  warning: '#F59E0B',
  warningSoft: '#78350F',
  error: '#EF4444',
  errorSoft: '#7F1D1D',
  infoSoft: '#1E3A8A',
};

export const lightTheme: MD3Theme = {
  ...MD3LightTheme,
  colors: {
    ...MD3LightTheme.colors,
    primary: PALETTE.primary,
    secondary: PALETTE.secondary,
    tertiary: PALETTE.accent,
    background: PALETTE.background,
    surface: PALETTE.card,
    surfaceVariant: '#EBF1F8',
    onSurface: PALETTE.textMain,
    onSurfaceVariant: PALETTE.textSecondary,
    outline: PALETTE.border,
    error: PALETTE.error,
  },
};

export const darkTheme: MD3Theme = {
  ...MD3DarkTheme,
  colors: {
    ...MD3DarkTheme.colors,
    primary: DARK_PALETTE.primary,
    secondary: DARK_PALETTE.secondary,
    tertiary: DARK_PALETTE.accent,
    background: DARK_PALETTE.background,
    surface: DARK_PALETTE.card,
    surfaceVariant: '#1B2E4B',
    onSurface: DARK_PALETTE.textMain,
    onSurfaceVariant: DARK_PALETTE.textSecondary,
    outline: DARK_PALETTE.border,
    error: DARK_PALETTE.error,
  },
};
