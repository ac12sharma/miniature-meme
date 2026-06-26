/**
 * Typed text primitive. Screens choose a typography `variant` and a semantic
 * `color` token rather than hand-rolling font sizes/colours, which keeps type
 * styling consistent across the app.
 */

import { Text as RNText, type TextProps as RNTextProps, type TextStyle } from 'react-native';

import { colors, typography, type TypographyVariant } from '@/theme';

type ColorToken = 'text' | 'textSecondary' | 'textTertiary' | 'primary' | 'success' | 'warning' | 'danger' | 'onPrimary';

interface TextProps extends RNTextProps {
  variant?: TypographyVariant;
  color?: ColorToken;
  center?: boolean;
}

export function Text({
  variant = 'body',
  color = 'text',
  center,
  style,
  ...rest
}: TextProps) {
  const base = typography[variant] as TextStyle;
  return (
    <RNText
      {...rest}
      style={[
        base,
        { color: colors[color] },
        center ? { textAlign: 'center' } : null,
        style,
      ]}
    />
  );
}
