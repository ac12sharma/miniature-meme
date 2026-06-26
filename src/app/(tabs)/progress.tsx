/**
 * Progress dashboard: at-a-glance stats, a volume-per-session trend, and a list
 * of every exercise you've logged — tap one to drill into its charts and PRs.
 */

import { Ionicons } from '@expo/vector-icons';
import { format, startOfMonth, startOfWeek } from 'date-fns';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import {
  Card,
  EmptyState,
  ProgressChart,
  Screen,
  SectionHeader,
  StatTile,
  Text,
} from '@/components';
import { listExercises } from '@/db/exercises';
import {
  countCompletedSince,
  listLoggedExerciseIds,
  recentSessionVolumes,
} from '@/db/workouts';
import { formatShortDate } from '@/lib/format';
import { currentStreak } from '@/lib/scheduling';
import { useAppStore } from '@/store/appStore';
import { colors, spacing } from '@/theme';
import type { Exercise } from '@/types';

export default function ProgressScreen() {
  const router = useRouter();
  const workoutDates = useAppStore((s) => s.workoutDates);

  const [weekCount, setWeekCount] = useState(0);
  const [monthCount, setMonthCount] = useState(0);
  const [volume, setVolume] = useState<{ labels: string[]; data: number[] }>({
    labels: [],
    data: [],
  });
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [loaded, setLoaded] = useState(false);

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      (async () => {
        const today = new Date();
        const weekStart = format(startOfWeek(today, { weekStartsOn: 1 }), 'yyyy-MM-dd');
        const monthStart = format(startOfMonth(today), 'yyyy-MM-dd');

        const [wc, mc, volumes, ids, allExercises] = await Promise.all([
          countCompletedSince(weekStart),
          countCompletedSince(monthStart),
          recentSessionVolumes(10),
          listLoggedExerciseIds(),
          listExercises(),
        ]);

        if (cancelled) return;
        setWeekCount(wc);
        setMonthCount(mc);
        setVolume({
          labels: volumes.map((v) => format(new Date(v.date), 'd/M')),
          data: volumes.map((v) => Math.round(v.volume)),
        });
        const idSet = new Set(ids);
        setExercises(allExercises.filter((e) => idSet.has(e.id)));
        setLoaded(true);
      })();
      return () => {
        cancelled = true;
      };
    }, [])
  );

  const streak = currentStreak(workoutDates, new Date());

  if (loaded && workoutDates.length === 0) {
    return (
      <Screen>
        <EmptyState
          icon="stats-chart-outline"
          title="No data yet"
          message="Once you log a workout, your stats, trends, and per-exercise progress appear here."
        />
      </Screen>
    );
  }

  return (
    <Screen>
      <View style={styles.statRow}>
        <StatTile value={String(weekCount)} label="This week" accent="primary" />
        <StatTile value={String(monthCount)} label="This month" />
        <StatTile value={String(streak)} label="Day streak" accent="warning" />
      </View>

      <ProgressChart
        title="VOLUME PER SESSION (KG)"
        labels={volume.labels}
        data={volume.data}
        suffix=""
      />

      <SectionHeader title="Exercises" />
      {exercises.length === 0 ? (
        <Card>
          <Text variant="body" color="textSecondary">
            Log some sets to track per-exercise progress.
          </Text>
        </Card>
      ) : (
        exercises.map((e) => (
          <Card key={e.id} style={styles.row} onPress={() => router.push(`/exercise/${e.id}`)}>
            <View style={styles.flex}>
              <Text variant="body">{e.name}</Text>
              <Text variant="caption" color="textSecondary">
                {e.muscleGroup}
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
  statRow: { flexDirection: 'row', gap: spacing.md, marginBottom: spacing.xl },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginBottom: spacing.md,
  },
});
