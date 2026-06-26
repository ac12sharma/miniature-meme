/**
 * Active workout logging. Renders the session held in `useWorkoutStore`: each
 * planned exercise shows last session's numbers, a progressive-overload
 * suggestion, and an editable set list (reps · weight · RPE, warmup toggle,
 * copy-previous). Finishing persists everything, surfaces any PRs, and advances
 * the rotation.
 */

import { Ionicons } from '@expo/vector-icons';
import { Stack, useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';

import { Button, Card, Field, Pill, Screen, Text } from '@/components';
import { formatSet } from '@/lib/format';
import type { ProgressionSuggestion } from '@/lib/progression';
import { useAppStore } from '@/store/appStore';
import { useWorkoutStore, type ExerciseLog } from '@/store/workoutStore';
import { syncReminder } from '@/services/notifications';
import { colors, radius, spacing } from '@/theme';
import type { DraftSet, PersonalRecord } from '@/types';

export default function ActiveWorkoutScreen() {
  const router = useRouter();
  const { status, dayName, logs, finish, reset } = useWorkoutStore();
  const refresh = useAppStore((s) => s.refresh);
  const [saving, setSaving] = useState(false);

  const hasAnySet = logs.some((l) =>
    l.sets.some((s) => parseInt(s.reps, 10) > 0)
  );

  const onFinish = async () => {
    setSaving(true);
    try {
      const prs = await finish();
      // Rotation may have advanced — re-hydrate and re-arm the reminder.
      await refresh();
      const { reminder, activeSplit, activeDays } = useAppStore.getState();
      await syncReminder(reminder, activeSplit, activeDays);
      router.replace('/');
      if (prs.length > 0) {
        Alert.alert('🎉 New personal record!', prs.map(formatPR).join('\n'));
      }
    } catch (e) {
      Alert.alert('Could not save workout', e instanceof Error ? e.message : 'Unknown error');
    } finally {
      setSaving(false);
    }
  };

  const onDiscard = () => {
    Alert.alert('Discard workout?', 'Your logged sets will not be saved.', [
      { text: 'Keep going', style: 'cancel' },
      {
        text: 'Discard',
        style: 'destructive',
        onPress: () => {
          reset();
          router.replace('/');
        },
      },
    ]);
  };

  return (
    <Screen
      footer={
        <Button
          label={hasAnySet ? 'Finish workout' : 'Log a set to finish'}
          icon="checkmark-circle"
          onPress={onFinish}
          disabled={!hasAnySet}
          loading={saving}
          fullWidth
        />
      }
    >
      <Stack.Screen
        options={{
          title: dayName || 'Workout',
          headerLeft: () => (
            <Pressable onPress={onDiscard} hitSlop={8}>
              <Text variant="label" color="danger">
                Discard
              </Text>
            </Pressable>
          ),
        }}
      />

      {status !== 'ready' && logs.length === 0 ? (
        <Text variant="body" color="textSecondary">
          Loading your plan…
        </Text>
      ) : (
        logs.map((log, index) => (
          <ExerciseCard key={log.planned.id} log={log} index={index} />
        ))
      )}
    </Screen>
  );
}

function ExerciseCard({ log, index }: { log: ExerciseLog; index: number }) {
  const { updateSet, addSet, removeSet, copyPreviousSet } = useWorkoutStore();
  const unit = log.planned.exercise.defaultUnit;
  const lastWorking = log.lastSets.filter((s) => !s.isWarmup);

  return (
    <Card style={styles.exerciseCard} padded={false}>
      <View style={styles.exerciseHeader}>
        <View style={styles.flex}>
          <Text variant="heading">{log.planned.exercise.name}</Text>
          <Text variant="caption" color="textSecondary">
            {log.planned.exercise.muscleGroup}
          </Text>
        </View>
        <Pill
          label={`${log.planned.targetSets} × ${log.planned.targetRepMin}–${log.planned.targetRepMax}`}
        />
      </View>

      <SuggestionBanner suggestion={log.suggestion} />

      <View style={styles.lastRow}>
        <Ionicons name="time-outline" size={14} color={colors.textTertiary} />
        <Text variant="caption" color="textSecondary">
          Last time:{' '}
          {lastWorking.length > 0
            ? lastWorking.map((s) => formatSet(s)).join('  ·  ')
            : 'first time logging this'}
        </Text>
      </View>

      {/* Column labels */}
      <View style={styles.colLabels}>
        <View style={styles.setBadge} />
        <Text variant="micro" color="textTertiary" style={styles.flex}>
          WEIGHT ({unit.toUpperCase()})
        </Text>
        <Text variant="micro" color="textTertiary" style={styles.flex}>
          REPS
        </Text>
        <Text variant="micro" color="textTertiary" style={styles.rpeCol}>
          RPE
        </Text>
        <View style={styles.actionsCol} />
      </View>

      {log.sets.map((set, setIndex) => (
        <SetRow
          key={setIndex}
          set={set}
          number={setIndex + 1}
          canCopy={setIndex > 0}
          onChange={(patch) => updateSet(index, setIndex, patch)}
          onCopy={() => copyPreviousSet(index, setIndex)}
          onDelete={() => removeSet(index, setIndex)}
        />
      ))}

      <Pressable style={styles.addSet} onPress={() => addSet(index)} hitSlop={6}>
        <Ionicons name="add" size={18} color={colors.primary} />
        <Text variant="label" color="primary">
          Add set
        </Text>
      </Pressable>
    </Card>
  );
}

function SuggestionBanner({ suggestion }: { suggestion: ProgressionSuggestion }) {
  const tone = SUGGESTION_TONE[suggestion.kind];
  return (
    <View style={[styles.suggestion, { backgroundColor: tone.bg }]}>
      <Ionicons name={tone.icon} size={16} color={tone.fg} />
      <Text variant="caption" style={[styles.flex, { color: tone.fg }]}>
        {suggestion.reason}
      </Text>
    </View>
  );
}

function SetRow({
  set,
  number,
  canCopy,
  onChange,
  onCopy,
  onDelete,
}: {
  set: DraftSet;
  number: number;
  canCopy: boolean;
  onChange: (patch: Partial<DraftSet>) => void;
  onCopy: () => void;
  onDelete: () => void;
}) {
  return (
    <View style={styles.setRow}>
      <Pressable
        onPress={() => onChange({ isWarmup: !set.isWarmup })}
        style={[styles.setBadge, set.isWarmup && styles.warmupBadge]}
        hitSlop={6}
      >
        <Text variant="micro" style={{ color: set.isWarmup ? colors.warning : colors.textSecondary }}>
          {set.isWarmup ? 'W' : number}
        </Text>
      </Pressable>
      <Field
        value={set.weight}
        onChangeText={(weight) => onChange({ weight })}
        placeholder="0"
        keyboardType="decimal-pad"
        align="center"
      />
      <Field
        value={set.reps}
        onChangeText={(reps) => onChange({ reps })}
        placeholder="0"
        keyboardType="number-pad"
        align="center"
      />
      <Field
        value={set.rpe}
        onChangeText={(rpe) => onChange({ rpe })}
        placeholder="–"
        keyboardType="decimal-pad"
        align="center"
        width={52}
      />
      <View style={styles.actionsCol}>
        {canCopy ? (
          <Pressable onPress={onCopy} hitSlop={6}>
            <Ionicons name="copy-outline" size={18} color={colors.textTertiary} />
          </Pressable>
        ) : null}
        <Pressable onPress={onDelete} hitSlop={6}>
          <Ionicons name="close" size={18} color={colors.textTertiary} />
        </Pressable>
      </View>
    </View>
  );
}

function formatPR(pr: PersonalRecord): string {
  switch (pr.kind) {
    case 'weight':
      return `• Heaviest weight: ${pr.value} kg`;
    case 'e1rm':
      return `• Best est. 1RM: ${pr.value} kg`;
    case 'reps':
      return `• Most reps: ${pr.value} @ ${pr.context} kg`;
  }
}

const SUGGESTION_TONE: Record<
  ProgressionSuggestion['kind'],
  { bg: string; fg: string; icon: keyof typeof Ionicons.glyphMap }
> = {
  'first-time': { bg: colors.surfaceAlt, fg: colors.textSecondary, icon: 'sparkles-outline' },
  'increase-weight': { bg: colors.successMuted, fg: colors.success, icon: 'trending-up' },
  'add-reps': { bg: colors.primaryMuted, fg: colors.primary, icon: 'add-circle-outline' },
  rebuild: { bg: 'rgba(245,166,35,0.16)', fg: colors.warning, icon: 'refresh-outline' },
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  exerciseCard: { marginBottom: spacing.lg },
  exerciseHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
    paddingBottom: spacing.md,
  },
  suggestion: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginHorizontal: spacing.lg,
    padding: spacing.md,
    borderRadius: radius.md,
  },
  lastRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
  },
  colLabels: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.xs,
  },
  setRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xs,
  },
  setBadge: {
    width: 28,
    height: 28,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  warmupBadge: { backgroundColor: 'rgba(245,166,35,0.16)' },
  rpeCol: { width: 52, textAlign: 'center' },
  actionsCol: {
    width: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: spacing.sm,
  },
  addSet: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.md,
    marginTop: spacing.xs,
  },
});
