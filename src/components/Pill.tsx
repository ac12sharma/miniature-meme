/**
 * Small status chip used for muscle groups, set targets, and tags. Optionally
 * tinted by intent.
 */

import { StyleSheet, View, type ViewStyle } from 'react-native';

import { colors, radius, spacing } from '@/theme';
import { Text } from './Text';

type Tone = 'neutral' | 'primary' | 'success' | 'warning';

interface PillProps {
  label: string;
  tone?: Tone;
  style?: ViewStyle;
}

export function Pill({ label, tone = 'neutral', style }: PillProps) {
  const palette = TONES[tone];
  return (
    <View style={[styles.pill, { backgroundColor: palette.bg }, style]}>
      <Text variant="micro" style={{ color: palette.fg }}>
        {label.toUpperCase()}
      </Text>
    </View>
  );
}

const TONES: Record<Tone, { bg: string; fg: string }> = {
  neutral: { bg: colors.surfaceAlt, fg: colors.textSecondary },
  primary: { bg: colors.primaryMuted, fg: colors.primary },
  success: { bg: colors.successMuted, fg: colors.success },
  warning: { bg: 'rgba(245,166,35,0.16)', fg: colors.warning },
};

const styles = StyleSheet.create({
  pill: {
    alignSelf: 'flex-start',
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
  },
});
