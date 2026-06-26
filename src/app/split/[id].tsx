/**
 * Edit a split: rename it, choose a scheduling mode, map weekdays (fixed mode),
 * and manage its ordered list of days. Tapping a day opens its exercise editor.
 */

import { Ionicons } from '@expo/vector-icons';
import { Stack, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';

import { Button, Card, Field, Pill, Screen, SectionHeader, Text } from '@/components';
import {
  addDay,
  deleteDay,
  deleteSplit,
  getSplit,
  listDays,
  listPlannedExercises,
  renameSplit,
  reorderDays,
  setScheduleMode,
  setWeekdayMap,
} from '@/db/splits';
import { useAppStore } from '@/store/appStore';
import { orderedDays } from '@/lib/scheduling';
import { colors, radius, spacing } from '@/theme';
import type { ScheduleMode, Split, SplitDay } from '@/types';

// Display weekdays Monday-first; value is date-fns getDay() (0 = Sunday).
const WEEKDAYS: { label: string; dow: number }[] = [
  { label: 'Mon', dow: 1 },
  { label: 'Tue', dow: 2 },
  { label: 'Wed', dow: 3 },
  { label: 'Thu', dow: 4 },
  { label: 'Fri', dow: 5 },
  { label: 'Sat', dow: 6 },
  { label: 'Sun', dow: 0 },
];

export default function SplitEditScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const splitId = Number(id);
  const router = useRouter();
  const refresh = useAppStore((s) => s.refresh);

  const [split, setSplit] = useState<Split | null>(null);
  const [days, setDays] = useState<SplitDay[]>([]);
  const [counts, setCounts] = useState<Record<number, number>>({});
  const [name, setName] = useState('');

  const load = useCallback(async () => {
    const s = await getSplit(splitId);
    const d = orderedDays(await listDays(splitId));
    const entries = await Promise.all(
      d.map(async (day) => [day.id, (await listPlannedExercises(day.id)).length] as const)
    );
    setSplit(s);
    setName(s?.name ?? '');
    setDays(d);
    setCounts(Object.fromEntries(entries));
  }, [splitId]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load])
  );

  if (!split) {
    return (
      <Screen>
        <Text variant="body" color="textSecondary">
          Loading…
        </Text>
      </Screen>
    );
  }

  const saveName = async () => {
    const trimmed = name.trim() || 'Untitled split';
    await renameSplit(splitId, trimmed);
    await refresh();
  };

  const changeMode = async (mode: ScheduleMode) => {
    await setScheduleMode(splitId, mode);
    await load();
    await refresh();
  };

  const cycleWeekday = async (dow: number) => {
    const trainingDays = days.filter((d) => !d.restDay);
    const options: (number | null)[] = [null, ...trainingDays.map((d) => d.id)];
    const current = split.weekdayMap[dow] ?? null;
    const idx = options.findIndex((o) => o === current);
    const next = options[(idx + 1) % options.length];

    const map = { ...split.weekdayMap };
    if (next === null) delete map[dow];
    else map[dow] = next;

    await setWeekdayMap(splitId, map);
    await load();
    await refresh();
  };

  const onAddDay = async (rest: boolean) => {
    await addDay(splitId, rest ? 'Rest' : 'New Day', rest);
    await load();
  };

  const move = async (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= days.length) return;
    const reordered = [...days];
    [reordered[index], reordered[target]] = [reordered[target], reordered[index]];
    setDays(reordered);
    await reorderDays(reordered.map((d) => d.id));
    await refresh();
  };

  const onDeleteDay = (day: SplitDay) => {
    Alert.alert('Delete day?', `Remove "${day.name}" and its exercises.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await deleteDay(day.id);
          await load();
          await refresh();
        },
      },
    ]);
  };

  const onDeleteSplit = () => {
    Alert.alert('Delete split?', `"${split.name}" and all its days will be removed.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await deleteSplit(splitId);
          await refresh();
          router.back();
        },
      },
    ]);
  };

  const dayNameFor = (dayId: number | null) =>
    dayId == null ? 'Rest' : days.find((d) => d.id === dayId)?.name ?? 'Rest';

  return (
    <Screen>
      <Stack.Screen options={{ title: 'Edit Split' }} />

      <Field label="Split name" value={name} onChangeText={setName} placeholder="e.g. Push / Pull / Legs" />
      <Pressable onPress={saveName} style={styles.saveName} hitSlop={6}>
        <Text variant="caption" color="primary">
          Save name
        </Text>
      </Pressable>

      {/* Scheduling mode */}
      <SectionHeader title="Scheduling" />
      <View style={styles.segment}>
        <ModeButton
          label="Rotating"
          active={split.scheduleMode === 'rotating'}
          onPress={() => changeMode('rotating')}
        />
        <ModeButton
          label="Fixed weekly"
          active={split.scheduleMode === 'fixed'}
          onPress={() => changeMode('fixed')}
        />
      </View>
      <Text variant="caption" color="textTertiary" style={styles.modeHint}>
        {split.scheduleMode === 'rotating'
          ? 'Days cycle in order and advance each time you finish a workout.'
          : 'Each weekday maps to a specific day. Tap a weekday to change it.'}
      </Text>

      {split.scheduleMode === 'fixed' ? (
        <Card style={styles.weekCard}>
          {WEEKDAYS.map(({ label, dow }) => (
            <Pressable key={dow} style={styles.weekRow} onPress={() => cycleWeekday(dow)}>
              <Text variant="body">{label}</Text>
              <Pill
                label={dayNameFor(split.weekdayMap[dow] ?? null)}
                tone={split.weekdayMap[dow] != null ? 'primary' : 'neutral'}
              />
            </Pressable>
          ))}
        </Card>
      ) : null}

      {/* Days */}
      <SectionHeader title="Days" />
      {days.map((day, index) => (
        <Card key={day.id} style={styles.dayRow}>
          <View style={styles.reorder}>
            <Pressable onPress={() => move(index, -1)} hitSlop={6} disabled={index === 0}>
              <Ionicons
                name="chevron-up"
                size={18}
                color={index === 0 ? colors.surfaceActive : colors.textSecondary}
              />
            </Pressable>
            <Pressable
              onPress={() => move(index, 1)}
              hitSlop={6}
              disabled={index === days.length - 1}
            >
              <Ionicons
                name="chevron-down"
                size={18}
                color={index === days.length - 1 ? colors.surfaceActive : colors.textSecondary}
              />
            </Pressable>
          </View>
          <Pressable style={styles.flex} onPress={() => router.push(`/day/${day.id}`)}>
            <View style={styles.dayTitleRow}>
              <Text variant="body">{day.name}</Text>
              {day.restDay ? <Pill label="Rest" tone="warning" /> : null}
            </View>
            <Text variant="caption" color="textSecondary">
              {day.restDay ? 'Recovery day' : `${counts[day.id] ?? 0} exercises`}
            </Text>
          </Pressable>
          <Pressable onPress={() => onDeleteDay(day)} hitSlop={6}>
            <Ionicons name="trash-outline" size={18} color={colors.textTertiary} />
          </Pressable>
        </Card>
      ))}

      <View style={styles.addRow}>
        <Button label="Add day" icon="add" variant="secondary" onPress={() => onAddDay(false)} style={styles.flex} />
        <Button label="Add rest" icon="moon" variant="secondary" onPress={() => onAddDay(true)} style={styles.flex} />
      </View>

      <Button label="Delete split" variant="ghost" onPress={onDeleteSplit} style={styles.deleteSplit} />
    </Screen>
  );
}

function ModeButton({
  label,
  active,
  onPress,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress} style={[styles.modeBtn, active && styles.modeBtnActive]}>
      <Text variant="label" color={active ? 'onPrimary' : 'textSecondary'}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  saveName: { alignSelf: 'flex-end', marginTop: spacing.sm, marginBottom: spacing.lg },
  segment: {
    flexDirection: 'row',
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.md,
    padding: spacing.xs,
    gap: spacing.xs,
  },
  modeBtn: {
    flex: 1,
    paddingVertical: spacing.md,
    alignItems: 'center',
    borderRadius: radius.sm,
  },
  modeBtnActive: { backgroundColor: colors.primary },
  modeHint: { marginTop: spacing.sm, marginBottom: spacing.lg },
  weekCard: { gap: spacing.xs, marginBottom: spacing.lg },
  weekRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.sm,
  },
  dayRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginBottom: spacing.md,
  },
  reorder: { alignItems: 'center' },
  dayTitleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  addRow: { flexDirection: 'row', gap: spacing.md, marginTop: spacing.sm },
  deleteSplit: { marginTop: spacing.xl },
});
