/**
 * Edit a single split day: its name, whether it's a rest day, and the exercises
 * planned on it (with per-exercise target sets and rep range). New exercises are
 * picked from the library in a modal.
 */

import { Ionicons } from '@expo/vector-icons';
import { Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Switch, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Card, Field, Pill, Screen, SectionHeader, Text } from '@/components';
import { listExercises } from '@/db/exercises';
import {
  addExerciseToDay,
  getDay,
  listPlannedExercises,
  removePlannedExercise,
  updateDay,
  updatePlannedExercise,
} from '@/db/splits';
import { useAppStore } from '@/store/appStore';
import { colors, radius, spacing } from '@/theme';
import type { Exercise, PlannedExercise, SplitDay } from '@/types';

export default function DayEditScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const dayId = Number(id);
  const refresh = useAppStore((s) => s.refresh);

  const [day, setDay] = useState<SplitDay | null>(null);
  const [name, setName] = useState('');
  const [planned, setPlanned] = useState<PlannedExercise[]>([]);
  const [picker, setPicker] = useState(false);

  const load = useCallback(async () => {
    const d = await getDay(dayId);
    const items = await listPlannedExercises(dayId);
    setDay(d);
    setName(d?.name ?? '');
    setPlanned(items);
  }, [dayId]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load])
  );

  if (!day) {
    return (
      <Screen>
        <Text variant="body" color="textSecondary">
          Loading…
        </Text>
      </Screen>
    );
  }

  const saveName = async () => {
    await updateDay(dayId, name.trim() || 'Untitled', day.restDay);
    await refresh();
  };

  const toggleRest = async (rest: boolean) => {
    await updateDay(dayId, name.trim() || 'Untitled', rest);
    await load();
    await refresh();
  };

  const patchTarget = async (item: PlannedExercise, patch: Partial<PlannedExercise>) => {
    const updated = { ...item, ...patch };
    setPlanned((prev) => prev.map((p) => (p.id === item.id ? updated : p)));
    await updatePlannedExercise(item.id, {
      targetSets: updated.targetSets,
      targetRepMin: updated.targetRepMin,
      targetRepMax: updated.targetRepMax,
    });
  };

  const onRemove = async (item: PlannedExercise) => {
    await removePlannedExercise(item.id);
    await load();
  };

  const onPick = async (exercise: Exercise) => {
    await addExerciseToDay(dayId, exercise.id, {
      targetSets: 3,
      targetRepMin: 8,
      targetRepMax: 12,
    });
    setPicker(false);
    await load();
  };

  return (
    <Screen
      footer={
        !day.restDay ? (
          <Button label="Add exercise" icon="add" onPress={() => setPicker(true)} fullWidth />
        ) : undefined
      }
    >
      <Stack.Screen options={{ title: 'Edit Day' }} />

      <Field label="Day name" value={name} onChangeText={setName} placeholder="e.g. Push" />
      <Pressable onPress={saveName} style={styles.saveName} hitSlop={6}>
        <Text variant="caption" color="primary">
          Save name
        </Text>
      </Pressable>

      <Card style={styles.restRow}>
        <View style={styles.flex}>
          <Text variant="body">Rest day</Text>
          <Text variant="caption" color="textSecondary">
            No exercises — shown as recovery on the home screen.
          </Text>
        </View>
        <Switch
          value={day.restDay}
          onValueChange={toggleRest}
          trackColor={{ true: colors.primary, false: colors.surfaceActive }}
          thumbColor={colors.text}
        />
      </Card>

      {!day.restDay ? (
        <>
          <SectionHeader title="Exercises" />
          {planned.length === 0 ? (
            <Card>
              <Text variant="body" color="textSecondary">
                No exercises yet. Add some from the library below.
              </Text>
            </Card>
          ) : (
            planned.map((item) => (
              <PlannedRow
                key={item.id}
                item={item}
                onPatch={(patch) => patchTarget(item, patch)}
                onRemove={() => onRemove(item)}
              />
            ))
          )}
        </>
      ) : null}

      <ExercisePicker visible={picker} onClose={() => setPicker(false)} onPick={onPick} />
    </Screen>
  );
}

function PlannedRow({
  item,
  onPatch,
  onRemove,
}: {
  item: PlannedExercise;
  onPatch: (patch: Partial<PlannedExercise>) => void;
  onRemove: () => void;
}) {
  const toInt = (v: string, fallback: number) => {
    const n = parseInt(v, 10);
    return Number.isFinite(n) && n > 0 ? n : fallback;
  };

  return (
    <Card style={styles.plannedCard}>
      <View style={styles.plannedHeader}>
        <View style={styles.flex}>
          <Text variant="body">{item.exercise.name}</Text>
          <Text variant="caption" color="textSecondary">
            {item.exercise.muscleGroup}
          </Text>
        </View>
        <Pressable onPress={onRemove} hitSlop={6}>
          <Ionicons name="close-circle" size={20} color={colors.textTertiary} />
        </Pressable>
      </View>
      <View style={styles.targets}>
        <Field
          label="Sets"
          value={String(item.targetSets)}
          onChangeText={(v) => onPatch({ targetSets: toInt(v, item.targetSets) })}
          keyboardType="number-pad"
          align="center"
        />
        <Field
          label="Min reps"
          value={String(item.targetRepMin)}
          onChangeText={(v) => onPatch({ targetRepMin: toInt(v, item.targetRepMin) })}
          keyboardType="number-pad"
          align="center"
        />
        <Field
          label="Max reps"
          value={String(item.targetRepMax)}
          onChangeText={(v) => onPatch({ targetRepMax: toInt(v, item.targetRepMax) })}
          keyboardType="number-pad"
          align="center"
        />
      </View>
    </Card>
  );
}

function ExercisePicker({
  visible,
  onClose,
  onPick,
}: {
  visible: boolean;
  onClose: () => void;
  onPick: (exercise: Exercise) => void;
}) {
  const insets = useSafeAreaInsets();
  const [exercises, setExercises] = useState<Exercise[]>([]);

  useEffect(() => {
    if (!visible) return;
    let cancelled = false;
    (async () => {
      const all = await listExercises();
      if (!cancelled) setExercises(all);
    })();
    return () => {
      cancelled = true;
    };
  }, [visible]);

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose} transparent>
      <View style={styles.modalRoot}>
        <View style={[styles.modalSheet, { paddingBottom: insets.bottom + spacing.lg }]}>
          <View style={styles.modalHeader}>
            <Text variant="heading">Add exercise</Text>
            <Pressable onPress={onClose} hitSlop={8}>
              <Ionicons name="close" size={22} color={colors.textSecondary} />
            </Pressable>
          </View>
          <ScrollView showsVerticalScrollIndicator={false}>
            {exercises.map((e) => (
              <Pressable key={e.id} style={styles.pickRow} onPress={() => onPick(e)}>
                <View style={styles.flex}>
                  <Text variant="body">{e.name}</Text>
                  <Text variant="caption" color="textSecondary">
                    {e.muscleGroup}
                  </Text>
                </View>
                <Ionicons name="add-circle-outline" size={22} color={colors.primary} />
              </Pressable>
            ))}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  saveName: { alignSelf: 'flex-end', marginTop: spacing.sm, marginBottom: spacing.lg },
  restRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginBottom: spacing.lg },
  plannedCard: { marginBottom: spacing.md, gap: spacing.md },
  plannedHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  targets: { flexDirection: 'row', gap: spacing.md },
  modalRoot: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.6)' },
  modalSheet: {
    backgroundColor: colors.background,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    maxHeight: '80%',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.lg,
  },
  pickRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
});
