/**
 * Workout history — a scrollable list of completed sessions. Tap a row to review
 * the sets logged that day.
 */

import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Card, EmptyState, Pill, Screen, Text } from '@/components';
import { formatShortDate, formatVolume } from '@/lib/format';
import { listHistoryEntries, type HistoryEntry } from '@/db/workouts';
import { colors, spacing } from '@/theme';

export default function HistoryScreen() {
  const router = useRouter();
  const [entries, setEntries] = useState<HistoryEntry[]>([]);
  const [loaded, setLoaded] = useState(false);

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      (async () => {
        const data = await listHistoryEntries();
        if (!cancelled) {
          setEntries(data);
          setLoaded(true);
        }
      })();
      return () => {
        cancelled = true;
      };
    }, [])
  );

  return (
    <Screen>
      {loaded && entries.length === 0 ? (
        <EmptyState
          icon="time-outline"
          title="No workouts yet"
          message="Finish your first session from the Today tab and it will show up here."
        />
      ) : (
        entries.map((e) => (
          <Card key={e.id} style={styles.row} onPress={() => router.push(`/workout/${e.id}`)}>
            <View style={styles.flex}>
              <View style={styles.titleRow}>
                <Text variant="heading">{e.dayName ?? 'Workout'}</Text>
                <Pill label={formatShortDate(e.date)} />
              </View>
              <Text variant="caption" color="textSecondary" style={styles.meta}>
                {e.setCount} sets · {formatVolume(e.volume)} {e.volume > 0 ? 'kg volume' : ''}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.textTertiary} />
          </Card>
        ))
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginBottom: spacing.md,
  },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  meta: { marginTop: spacing.xs },
});
