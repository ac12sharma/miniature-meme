/**
 * Compact metric tile for the dashboard (value + label, optional accent).
 */

import { StyleSheet, View } from 'react-native';

import { colors, radius, spacing } from '@/theme';
import { Text } from './Text';

interface StatTileProps {
  value: string;
  label: string;
  accent?: 'primary' | 'success' | 'warning';
}

export function StatTile({ value, label, accent }: StatTileProps) {
  const valueColor = accent ?? 'text';
  return (
    <View style={styles.tile}>
      <Text variant="title" color={valueColor}>
        {value}
      </Text>
      <Text variant="caption" color="textSecondary">
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  tile: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    padding: spacing.lg,
    gap: spacing.xs,
  },
});
