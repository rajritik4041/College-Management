import { MD3DarkTheme, MD3LightTheme, MD3Theme, useTheme } from 'react-native-paper';
import { Platform, ViewStyle } from 'react-native';

export const PALETTE = {
  primary: '#123B66',
  primaryLight: '#1E4E82',
  secondary: '#1D5D91',
  accent: '#2563EB',
  background: '#F4F7FB',
  card: '#FFFFFF',
  surfaceMuted: '#F8FAFC',
  surfaceTint: '#EBF1F8',
  textMain: '#172B45',
  textSecondary: '#64748B',
  border: '#E2E8F0',
  borderStrong: '#CBD5E1',
  success: '#15803D',
  successSoft: '#DCFCE7',
  warning: '#B45309',
  warningSoft: '#FEF3C7',
  warningBorder: '#FDE68A',
  error: '#DC2626',
  errorSoft: '#FEE2E2',
  infoSoft: '#DBEAFE',
};

export const DARK_PALETTE = {
  primary: '#60A5FA',
  primaryLight: '#3B82F6',
  secondary: '#38BDF8',
  accent: '#60A5FA',
  background: '#0B1523',
  card: '#132238',
  surfaceMuted: '#172A45',
  surfaceTint: '#1E3556',
  textMain: '#F1F5F9',
  textSecondary: '#94A3B8',
  border: '#23354F',
  borderStrong: '#334B6E',
  success: '#4ADE80',
  successSoft: '#14532D',
  warning: '#FBBF24',
  warningSoft: '#451A03',
  warningBorder: '#92400E',
  error: '#F87171',
  errorSoft: '#450A0A',
  infoSoft: '#1E3A8A',
};

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
} as const;

export const RADII = {
  sm: 8,
  md: 12,
  lg: 14,
  xl: 16,
  pill: 999,
} as const;

export const CARD_SHADOW: ViewStyle = Platform.select({
  web: {
    boxShadow: '0 1px 3px rgba(15, 23, 42, 0.06), 0 1px 2px rgba(15, 23, 42, 0.04)',
  } as ViewStyle,
  default: {
    elevation: 1,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 3,
  },
});

export const lightTheme: MD3Theme = {
  ...MD3LightTheme,
  colors: {
    ...MD3LightTheme.colors,
    primary: PALETTE.primary,
    secondary: PALETTE.secondary,
    tertiary: PALETTE.accent,
    background: PALETTE.background,
    surface: PALETTE.card,
    surfaceVariant: PALETTE.surfaceTint,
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
    surfaceVariant: DARK_PALETTE.surfaceTint,
    onSurface: DARK_PALETTE.textMain,
    onSurfaceVariant: DARK_PALETTE.textSecondary,
    outline: DARK_PALETTE.border,
    error: DARK_PALETTE.error,
  },
};

export type AppColors = typeof PALETTE & {
  isDark: boolean;
  headerBg: string;
  headerFg: string;
  brandBannerBg: string;
};

/**
 * Returns theme-aware colors so cards, borders, headings, and status boxes
 * maintain readable contrast in both Light and Dark themes while keeping
 * the institutional blue-and-white header identity.
 */
export function useAppColors(): AppColors {
  const theme = useTheme();
  const isDark = theme.dark;
  const base = isDark ? DARK_PALETTE : PALETTE;
  return {
    ...base,
    isDark,
    headerBg: isDark ? '#0F2744' : PALETTE.primary,
    headerFg: '#FFFFFF',
    brandBannerBg: isDark ? '#0F2A4A' : PALETTE.primary,
  };
}
