/**
 * Manage training splits: see them all, mark one active, create a new one, or
 * open one to edit its days and exercises.
 */

import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Button, Card, Pill, Screen, Text } from '@/components';
import { activateSplit, createSplit, listDays, listSplits } from '@/db/splits';
import { useAppStore } from '@/store/appStore';
import { colors, spacing } from '@/theme';
import type { Split } from '@/types';

interface SplitRow {
  split: Split;
  dayCount: number;
}

export default function SplitsScreen() {
  const router = useRouter();
  const refresh = useAppStore((s) => s.refresh);
  const [rows, setRows] = useState<SplitRow[]>([]);

  const load = useCallback(async () => {
    const splits = await listSplits();
    const withCounts = await Promise.all(
      splits.map(async (split) => ({ split, dayCount: (await listDays(split.id)).length }))
    );
    setRows(withCounts);
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load])
  );

  const onActivate = async (id: number) => {
    await activateSplit(id);
    await Promise.all([load(), refresh()]);
  };

  const onCreate = async () => {
    const id = await createSplit('New Split', 'rotating');
    router.push(`/split/${id}`);
  };

  return (
    <Screen
      footer={<Button label="New split" icon="add" onPress={onCreate} fullWidth />}
    >
      {rows.map(({ split, dayCount }) => (
        <Card key={split.id} style={styles.card} onPress={() => router.push(`/split/${split.id}`)}>
          <View style={styles.headerRow}>
            <Text variant="heading">{split.name}</Text>
            {split.isActive ? (
              <Pill label="Active" tone="success" />
            ) : (
              <Pressable onPress={() => onActivate(split.id)} hitSlop={8}>
                <Text variant="label" color="primary">
                  Set active
                </Text>
              </Pressable>
            )}
          </View>
          <View style={styles.metaRow}>
            <Pill label={split.scheduleMode === 'fixed' ? 'Fixed weekly' : 'Rotating'} />
            <Text variant="caption" color="textSecondary">
              {dayCount} {dayCount === 1 ? 'day' : 'days'}
            </Text>
            <View style={styles.flex} />
            <Ionicons name="chevron-forward" size={18} color={colors.textTertiary} />
          </View>
        </Card>
      ))}

      {rows.length === 0 ? (
        <Text variant="body" color="textSecondary" style={styles.empty}>
          No splits yet. Create one to get started.
        </Text>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  card: { marginBottom: spacing.md, gap: spacing.md },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  empty: { marginTop: spacing.xl, textAlign: 'center' },
});
