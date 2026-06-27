/**
 * "Today" home screen — the first thing you see. Shows the date, which split day
 * is scheduled today, a 7-day consistency strip, and either the planned
 * exercises with a Start button (training day) or an encouraging rest state.
 */

import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button, Card, Pill, Screen, SectionHeader, Text } from '@/components';
import { listPlannedExercises } from '@/db/splits';
import { formatLongDate } from '@/lib/format';
import {
  currentStreak,
  getScheduledDay,
  last7DaysActivity,
  peekNextRotatingDay,
} from '@/lib/scheduling';
import { useAppStore } from '@/store/appStore';
import { useWorkoutStore } from '@/store/workoutStore';
import { colors, radius, spacing } from '@/theme';
import type { PlannedExercise } from '@/types';

export default function TodayScreen() {
  const router = useRouter();
  const { activeSplit, activeDays, workoutDates, refresh } = useAppStore();
  const startWorkout = useWorkoutStore((s) => s.start);
  const [planned, setPlanned] = useState<PlannedExercise[]>([]);

  const today = new Date();
  const scheduledDay = activeSplit ? getScheduledDay(activeSplit, activeDays, today) : null;

  useFocusEffect(
    useCallback(() => {
      let active = true;
      (async () => {
        await refresh();
      })();
      return () => {
        active = false;
        void active;
      };
    }, [refresh])
  );

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      (async () => {
        if (scheduledDay) {
          const items = await listPlannedExercises(scheduledDay.id);
          if (!cancelled) setPlanned(items);
        } else {
          setPlanned([]);
        }
      })();
      return () => {
        cancelled = true;
      };
    }, [scheduledDay?.id])
  );

  const streak = currentStreak(workoutDates, today);
  const week = last7DaysActivity(workoutDates, today);

  const onStart = async () => {
    if (!activeSplit || !scheduledDay) return;
    await startWorkout(activeSplit.id, scheduledDay.id, scheduledDay.name);
    router.push('/workout/active');
  };

  return (
    <Screen>
      {/* Header */}
      <Text variant="caption" color="textSecondary">
        {formatLongDate(today).toUpperCase()}
      </Text>
      {activeSplit ? (
        <View style={styles.headerRow}>
          <Text variant="display">{scheduledDay ? scheduledDay.name : 'Rest day'}</Text>
          {scheduledDay ? <Pill label={activeSplit.name} tone="primary" /> : null}
        </View>
      ) : (
        <Text variant="display">Welcome 👋</Text>
      )}

      {/* Consistency strip */}
      <Card style={styles.streakCard}>
        <View style={styles.streakHeader}>
          <View style={styles.streakLeft}>
            <Ionicons name="flame" size={20} color={colors.warning} />
            <Text variant="label">
              {streak > 0 ? `${streak}-day streak` : 'No active streak'}
            </Text>
          </View>
          <Text variant="caption" color="textSecondary">
            Last 7 days
          </Text>
        </View>
        <View style={styles.dots}>
          {week.map((d) => (
            <View key={d.date} style={styles.dotCol}>
              <View
                style={[
                  styles.dot,
                  d.trained && styles.dotOn,
                  d.isToday && styles.dotToday,
                ]}
              />
              <Text variant="micro" color="textTertiary">
                {d.weekdayLabel}
              </Text>
            </View>
          ))}
        </View>
      </Card>

      {/* Main content */}
      {!activeSplit ? (
        <Card style={styles.block}>
          <Text variant="heading">No active split yet</Text>
          <Text variant="body" color="textSecondary" style={styles.blockBody}>
            Create a training split and mark it active to see your plan here.
          </Text>
          <Button
            label="Build a split"
            icon="add-circle"
            onPress={() => router.push('/splits')}
            style={styles.blockAction}
          />
        </Card>
      ) : scheduledDay ? (
        <View style={styles.block}>
          <SectionHeader
            title="Today's plan"
            actionLabel="Edit"
            onAction={() => router.push(`/day/${scheduledDay.id}`)}
          />
          {planned.length === 0 ? (
            <Card>
              <Text variant="body" color="textSecondary">
                This day has no exercises yet. Tap Edit to add some.
              </Text>
            </Card>
          ) : (
            <Card padded={false} style={styles.planCard}>
              {planned.map((p, i) => (
                <View
                  key={p.id}
                  style={[styles.planRow, i < planned.length - 1 && styles.rowDivider]}
                >
                  <View style={styles.flex}>
                    <Text variant="body">{p.exercise.name}</Text>
                    <Text variant="caption" color="textSecondary">
                      {p.exercise.muscleGroup}
                    </Text>
                  </View>
                  <Pill label={`${p.targetSets} × ${p.targetRepMin}–${p.targetRepMax}`} />
                </View>
              ))}
            </Card>
          )}
          <Button
            label="Start workout"
            icon="barbell"
            onPress={onStart}
            disabled={planned.length === 0}
            fullWidth
            style={styles.startBtn}
          />
        </View>
      ) : (
        <Card style={styles.block}>
          <Text style={styles.restEmoji}>🌙</Text>
          <Text variant="heading" center>
            Rest day
          </Text>
          <Text variant="body" color="textSecondary" center style={styles.blockBody}>
            Recovery is where the gains happen. Eat well, sleep well, come back
            stronger.
          </Text>
          {activeSplit.scheduleMode === 'rotating' ? (
            <Text variant="caption" color="textTertiary" center style={styles.nextUp}>
              Next up: {peekNextRotatingDay(activeSplit, activeDays)?.name ?? '—'}
            </Text>
          ) : null}
        </Card>
      )}

      {/* Quick links */}
      <View style={styles.quickLinks}>
        <Card style={styles.quickLink} onPress={() => router.push('/splits')}>
          <Ionicons name="construct" size={20} color={colors.primary} />
          <Text variant="label">Splits</Text>
        </Card>
        <Card style={styles.quickLink} onPress={() => router.push('/exercises')}>
          <Ionicons name="list" size={20} color={colors.primary} />
          <Text variant="label">Exercises</Text>
        </Card>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  streakCard: { marginTop: spacing.lg, gap: spacing.md },
  streakHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  streakLeft: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  dots: { flexDirection: 'row', justifyContent: 'space-between' },
  dotCol: { alignItems: 'center', gap: spacing.xs },
  dot: {
    width: 22,
    height: 22,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceAlt,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  dotOn: { backgroundColor: colors.success, borderColor: colors.success },
  dotToday: { borderColor: colors.primary, borderWidth: 2 },
  block: { marginTop: spacing.xl },
  blockBody: { marginTop: spacing.sm },
  blockAction: { marginTop: spacing.lg },
  planCard: { overflow: 'hidden' },
  planRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: spacing.lg,
    gap: spacing.md,
  },
  rowDivider: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  startBtn: { marginTop: spacing.lg },
  restEmoji: { fontSize: 40, textAlign: 'center', marginBottom: spacing.sm },
  nextUp: { marginTop: spacing.md },
  quickLinks: { flexDirection: 'row', gap: spacing.md, marginTop: spacing.xl },
  quickLink: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.lg,
  },
});
