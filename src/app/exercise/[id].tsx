/**
 * Per-exercise progress: estimated 1RM over time and volume per session (charts),
 * plus all-time PRs. Everything is derived from the exercise's complete dated-set
 * history via the pure analytics helpers.
 */

import { format } from 'date-fns';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Card, EmptyState, Pill, ProgressChart, Screen, SectionHeader, Text } from '@/components';
import { getExercise } from '@/db/exercises';
import { datedHistoryForExercise } from '@/db/workouts';
import { allTimePRs, buildSessionSeries, type SessionPoint } from '@/lib/analytics';
import { formatShortDate } from '@/lib/format';
import { spacing } from '@/theme';
import type { Exercise, PersonalRecord } from '@/types';

export default function ExerciseProgressScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const exerciseId = Number(id);

  const [exercise, setExercise] = useState<Exercise | null>(null);
  const [series, setSeries] = useState<SessionPoint[]>([]);
  const [prs, setPRs] = useState<PersonalRecord[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [ex, history] = await Promise.all([
        getExercise(exerciseId),
        datedHistoryForExercise(exerciseId),
      ]);
      if (cancelled) return;
      setExercise(ex);
      setSeries(buildSessionSeries(history));
      setPRs(allTimePRs(exerciseId, history));
      setLoaded(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [exerciseId]);

  const unit = exercise?.defaultUnit ?? 'kg';
  const labels = series.map((p) => format(new Date(p.date), 'd/M'));

  return (
    <Screen>
      <Stack.Screen options={{ title: exercise?.name ?? 'Progress' }} />

      {loaded && series.length === 0 ? (
        <EmptyState
          icon="barbell-outline"
          title="No history yet"
          message={`Log ${exercise?.name ?? 'this exercise'} in a workout to start tracking progress.`}
        />
      ) : (
        <>
          <ProgressChart
            title={`ESTIMATED 1RM (${unit.toUpperCase()})`}
            labels={labels}
            data={series.map((p) => p.e1rm)}
            rgb="61,214,140"
          />
          <ProgressChart
            title="VOLUME PER SESSION (KG)"
            labels={labels}
            data={series.map((p) => p.volume)}
          />

          <SectionHeader title="Personal records" />
          <Card style={styles.prCard}>
            {prs.map((pr) => (
              <View key={pr.kind} style={styles.prRow}>
                <View style={styles.flex}>
                  <Text variant="body">{PR_LABEL[pr.kind]}</Text>
                  <Text variant="caption" color="textTertiary">
                    {formatShortDate(pr.date)}
                  </Text>
                </View>
                <Pill
                  tone="success"
                  label={
                    pr.kind === 'reps'
                      ? `${pr.value} @ ${pr.context} ${unit}`
                      : `${pr.value} ${unit}`
                  }
                />
              </View>
            ))}
          </Card>
        </>
      )}
    </Screen>
  );
}

const PR_LABEL: Record<PersonalRecord['kind'], string> = {
  weight: 'Heaviest weight',
  e1rm: 'Best estimated 1RM',
  reps: 'Most reps in a set',
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  prCard: { gap: spacing.lg },
  prRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
});
