/**
 * Read-only review of a past workout: the sets logged for each exercise, with a
 * destructive delete action.
 */

import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';

import { Button, Card, Pill, Screen, Text } from '@/components';
import { listExercises } from '@/db/exercises';
import { getDay } from '@/db/splits';
import { deleteWorkout, getWorkout, listSets } from '@/db/workouts';
import { formatLongDate, formatSet } from '@/lib/format';
import { totalVolume } from '@/lib/progression';
import { parseDate } from '@/lib/scheduling';
import { colors, spacing } from '@/theme';
import type { WorkoutSet } from '@/types';

interface ExerciseGroup {
  name: string;
  unit: string;
  sets: WorkoutSet[];
}

export default function WorkoutDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const workoutId = Number(id);
  const router = useRouter();

  const [title, setTitle] = useState('Workout');
  const [dateLabel, setDateLabel] = useState('');
  const [groups, setGroups] = useState<ExerciseGroup[]>([]);
  const [volume, setVolume] = useState(0);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const workout = await getWorkout(workoutId);
      if (!workout) {
        if (!cancelled) setLoaded(true);
        return;
      }
      const day = workout.splitDayId ? await getDay(workout.splitDayId) : null;
      const sets = await listSets(workoutId);
      const exercises = await listExercises();
      const byId = new Map(exercises.map((e) => [e.id, e]));

      const grouped = new Map<number, ExerciseGroup>();
      for (const s of sets) {
        const ex = byId.get(s.exerciseId);
        const existing = grouped.get(s.exerciseId);
        if (existing) existing.sets.push(s);
        else
          grouped.set(s.exerciseId, {
            name: ex?.name ?? 'Exercise',
            unit: ex?.defaultUnit ?? 'kg',
            sets: [s],
          });
      }

      if (!cancelled) {
        setTitle(day?.name ?? 'Workout');
        setDateLabel(formatLongDate(parseDate(workout.date)));
        setGroups([...grouped.values()]);
        setVolume(
          totalVolume(sets.filter((s) => !s.isWarmup).map((s) => ({ weight: s.weight, reps: s.reps })))
        );
        setLoaded(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [workoutId]);

  const onDelete = () => {
    Alert.alert('Delete workout?', 'This permanently removes the session.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await deleteWorkout(workoutId);
          router.back();
        },
      },
    ]);
  };

  return (
    <Screen>
      <Stack.Screen options={{ title }} />
      <Text variant="caption" color="textSecondary">
        {dateLabel.toUpperCase()}
      </Text>
      <Text variant="title" style={styles.heading}>
        {title}
      </Text>
      {volume > 0 ? <Pill label={`${Math.round(volume)} kg total volume`} tone="primary" /> : null}

      {loaded && groups.length === 0 ? (
        <Text variant="body" color="textSecondary" style={styles.empty}>
          No sets were logged for this workout.
        </Text>
      ) : (
        groups.map((g, i) => (
          <Card key={i} style={styles.group}>
            <Text variant="heading">{g.name}</Text>
            <View style={styles.setList}>
              {g.sets.map((s) => (
                <View key={s.id} style={styles.setLine}>
                  <Text variant="body" color={s.isWarmup ? 'textTertiary' : 'text'}>
                    {s.isWarmup ? 'Warmup' : `Set ${s.setNumber}`}
                  </Text>
                  <Text variant="body" color={s.isWarmup ? 'textTertiary' : 'text'}>
                    {formatSet(s, g.unit as 'kg' | 'lb')}
                    {s.rpe != null ? `  ·  RPE ${s.rpe}` : ''}
                  </Text>
                </View>
              ))}
            </View>
          </Card>
        ))
      )}

      <Button label="Delete workout" variant="ghost" onPress={onDelete} style={styles.delete} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  heading: { marginTop: spacing.xs, marginBottom: spacing.sm },
  empty: { marginTop: spacing.xl },
  group: { marginTop: spacing.lg, gap: spacing.md },
  setList: { gap: spacing.sm },
  setLine: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  delete: { marginTop: spacing.xl },
});
