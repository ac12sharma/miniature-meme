/**
 * ProgressLog design system.
 *
 * A single, self-contained set of design tokens. The app is dark-mode first:
 * one cohesive palette tuned for a gym setting (high contrast, easy to read
 * mid-set). Keeping tokens centralised here means screens never hard-code a
 * colour, spacing value, or font size — they compose from this vocabulary.
 */

export const colors = {
  /** App background, deepest layer. */
  background: '#0B0D10',
  /** Card / elevated surface. */
  surface: '#15181D',
  /** Surface for nested elements (inputs, set rows). */
  surfaceAlt: '#1E232B',
  /** Pressed / selected surface. */
  surfaceActive: '#2A303A',
  /** Hairline borders and dividers. */
  border: '#262B33',

  /** Primary brand / call-to-action. */
  primary: '#4F8CFF',
  primaryMuted: '#1C2C4A',
  /** Success / PR celebration. */
  success: '#3DD68C',
  successMuted: '#13301F',
  /** Warning / warmup accents. */
  warning: '#F5A623',
  /** Danger / destructive actions. */
  danger: '#FF5C5C',

  text: '#F5F7FA',
  textSecondary: '#9AA4B2',
  textTertiary: '#5C6470',
  /** Text/icon colour on top of a primary-filled surface. */
  onPrimary: '#FFFFFF',
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 48,
} as const;

export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  pill: 999,
} as const;

export const typography = {
  display: { fontSize: 34, fontWeight: '800', letterSpacing: -0.5 },
  title: { fontSize: 24, fontWeight: '700', letterSpacing: -0.3 },
  heading: { fontSize: 18, fontWeight: '700' },
  body: { fontSize: 16, fontWeight: '500' },
  label: { fontSize: 14, fontWeight: '600' },
  caption: { fontSize: 13, fontWeight: '500' },
  micro: { fontSize: 11, fontWeight: '600', letterSpacing: 0.4 },
} as const;

export type TypographyVariant = keyof typeof typography;

/** Navigation theme consumed by expo-router's ThemeProvider. */
export const navTheme = {
  dark: true,
  colors: {
    primary: colors.primary,
    background: colors.background,
    card: colors.surface,
    text: colors.text,
    border: colors.border,
    notification: colors.primary,
  },
  fonts: {
    regular: { fontFamily: 'System', fontWeight: '400' as const },
    medium: { fontFamily: 'System', fontWeight: '500' as const },
    bold: { fontFamily: 'System', fontWeight: '700' as const },
    heavy: { fontFamily: 'System', fontWeight: '800' as const },
  },
};
