/**
 * Labelled text input used across the builder and logging forms.
 */

import { StyleSheet, TextInput, View, type KeyboardTypeOptions } from 'react-native';

import { colors, radius, spacing, typography } from '@/theme';
import { Text } from './Text';

interface FieldProps {
  label?: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder?: string;
  keyboardType?: KeyboardTypeOptions;
  width?: number;
  align?: 'left' | 'center';
  maxLength?: number;
}

export function Field({
  label,
  value,
  onChangeText,
  placeholder,
  keyboardType = 'default',
  width,
  align = 'left',
  maxLength,
}: FieldProps) {
  return (
    <View style={width ? { width } : styles.grow}>
      {label ? (
        <Text variant="caption" color="textSecondary" style={styles.label}>
          {label}
        </Text>
      ) : null}
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.textTertiary}
        keyboardType={keyboardType}
        maxLength={maxLength}
        style={[styles.input, align === 'center' && styles.center]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  grow: { flex: 1 },
  label: { marginBottom: spacing.xs, marginLeft: spacing.xs },
  input: {
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    color: colors.text,
    fontSize: typography.body.fontSize,
  },
  center: { textAlign: 'center' },
});
