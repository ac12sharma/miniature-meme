/**
 * Standard screen scaffold: dark background, safe-area aware, optional scroll.
 * Centralises horizontal padding and content max-width so every screen lines up.
 */

import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, spacing } from '@/theme';

interface ScreenProps {
  children: ReactNode;
  scroll?: boolean;
  /** Extra content rendered fixed to the bottom (e.g. a primary action bar). */
  footer?: ReactNode;
  contentStyle?: ViewStyle;
}

export function Screen({ children, scroll = true, footer, contentStyle }: ScreenProps) {
  const insets = useSafeAreaInsets();
  const padded: ViewStyle = {
    paddingHorizontal: spacing.lg,
    paddingTop: insets.top + spacing.sm,
    paddingBottom: spacing.xl,
  };

  return (
    <View style={styles.root}>
      {scroll ? (
        <ScrollView
          contentContainerStyle={[padded, contentStyle]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.flex, padded, contentStyle]}>{children}</View>
      )}
      {footer ? (
        <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.sm }]}>
          {footer}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  footer: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    backgroundColor: colors.background,
  },
});
