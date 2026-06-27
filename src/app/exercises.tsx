/**
 * Exercise library: browse the built-in movements grouped by muscle group and
 * add your own custom exercises (with a per-exercise weight increment that feeds
 * the progression engine).
 */

import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Card, Field, Pill, Screen, Text } from '@/components';
import { createExercise, deleteExercise, listExercises } from '@/db/exercises';
import { colors, radius, spacing } from '@/theme';
import type { Exercise, Unit } from '@/types';

export default function ExercisesScreen() {
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [adding, setAdding] = useState(false);

  const load = useCallback(async () => {
    setExercises(await listExercises());
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load])
  );

  const grouped = groupByMuscle(exercises);

  const onDelete = (exercise: Exercise) => {
    Alert.alert('Delete exercise?', `Remove "${exercise.name}" from your library.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await deleteExercise(exercise.id);
          await load();
        },
      },
    ]);
  };

  return (
    <Screen footer={<Button label="Add custom exercise" icon="add" onPress={() => setAdding(true)} fullWidth />}>
      {grouped.map(([muscle, items]) => (
        <View key={muscle} style={styles.group}>
          <Text variant="micro" color="textTertiary" style={styles.groupTitle}>
            {muscle.toUpperCase()}
          </Text>
          <Card padded={false}>
            {items.map((e, i) => (
              <View key={e.id} style={[styles.row, i < items.length - 1 && styles.divider]}>
                <View style={styles.flex}>
                  <Text variant="body">{e.name}</Text>
                  <Text variant="caption" color="textSecondary">
                    +{e.increment} {e.defaultUnit} increment
                  </Text>
                </View>
                {e.isCustom ? (
                  <Pressable onPress={() => onDelete(e)} hitSlop={6}>
                    <Ionicons name="trash-outline" size={18} color={colors.textTertiary} />
                  </Pressable>
                ) : (
                  <Pill label="Built-in" />
                )}
              </View>
            ))}
          </Card>
        </View>
      ))}

      <AddExerciseModal
        visible={adding}
        onClose={() => setAdding(false)}
        onSaved={async () => {
          setAdding(false);
          await load();
        }}
      />
    </Screen>
  );
}

function AddExerciseModal({
  visible,
  onClose,
  onSaved,
}: {
  visible: boolean;
  onClose: () => void;
  onSaved: () => void;
}) {
  const insets = useSafeAreaInsets();
  const [name, setName] = useState('');
  const [muscle, setMuscle] = useState('');
  const [unit, setUnit] = useState<Unit>('kg');
  const [increment, setIncrement] = useState('2.5');

  const reset = () => {
    setName('');
    setMuscle('');
    setUnit('kg');
    setIncrement('2.5');
  };

  const canSave = name.trim().length > 0 && muscle.trim().length > 0;

  const onSave = async () => {
    const inc = parseFloat(increment);
    await createExercise({
      name: name.trim(),
      muscleGroup: muscle.trim(),
      defaultUnit: unit,
      increment: Number.isFinite(inc) && inc > 0 ? inc : 2.5,
    });
    reset();
    onSaved();
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose} transparent>
      <View style={styles.modalRoot}>
        <View style={[styles.modalSheet, { paddingBottom: insets.bottom + spacing.lg }]}>
          <View style={styles.modalHeader}>
            <Text variant="heading">New exercise</Text>
            <Pressable onPress={onClose} hitSlop={8}>
              <Ionicons name="close" size={22} color={colors.textSecondary} />
            </Pressable>
          </View>
          <ScrollView showsVerticalScrollIndicator={false}>
            <View style={styles.formField}>
              <Field label="Name" value={name} onChangeText={setName} placeholder="e.g. Incline Bench Press" />
            </View>
            <View style={styles.formField}>
              <Field label="Muscle group" value={muscle} onChangeText={setMuscle} placeholder="e.g. Chest" />
            </View>
            <View style={styles.formRow}>
              <View style={styles.flex}>
                <Text variant="caption" color="textSecondary" style={styles.unitLabel}>
                  Unit
                </Text>
                <View style={styles.segment}>
                  {(['kg', 'lb'] as Unit[]).map((u) => (
                    <Pressable
                      key={u}
                      onPress={() => setUnit(u)}
                      style={[styles.segmentBtn, unit === u && styles.segmentActive]}
                    >
                      <Text variant="label" color={unit === u ? 'onPrimary' : 'textSecondary'}>
                        {u}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </View>
              <Field
                label="Increment"
                value={increment}
                onChangeText={setIncrement}
                keyboardType="decimal-pad"
                align="center"
                width={110}
              />
            </View>
            <Button label="Save exercise" onPress={onSave} disabled={!canSave} fullWidth style={styles.saveBtn} />
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

function groupByMuscle(exercises: Exercise[]): [string, Exercise[]][] {
  const map = new Map<string, Exercise[]>();
  for (const e of exercises) {
    const bucket = map.get(e.muscleGroup);
    if (bucket) bucket.push(e);
    else map.set(e.muscleGroup, [e]);
  }
  return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0]));
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  group: { marginBottom: spacing.xl },
  groupTitle: { marginBottom: spacing.sm, marginLeft: spacing.xs },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
  },
  divider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  modalRoot: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.6)' },
  modalSheet: {
    backgroundColor: colors.background,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    maxHeight: '85%',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.lg,
  },
  formField: { marginBottom: spacing.lg },
  formRow: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-end' },
  unitLabel: { marginBottom: spacing.xs, marginLeft: spacing.xs },
  segment: {
    flexDirection: 'row',
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.md,
    padding: spacing.xs,
    gap: spacing.xs,
  },
  segmentBtn: { flex: 1, paddingVertical: spacing.md, alignItems: 'center', borderRadius: radius.sm },
  segmentActive: { backgroundColor: colors.primary },
  saveBtn: { marginTop: spacing.xl },
});
