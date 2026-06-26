/**
 * Settings: the daily gym reminder (enable + time, with graceful permission
 * handling and a split-aware preview) plus a destructive "reset app data" action.
 */

import { Ionicons } from '@expo/vector-icons';
import Constants from 'expo-constants';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Switch, View } from 'react-native';

import { Button, Card, Screen, SectionHeader, Text } from '@/components';
import { resetDatabase } from '@/db/database';
import { buildReminderContent } from '@/lib/notificationText';
import { getScheduledDay } from '@/lib/scheduling';
import { requestPermission, syncReminder } from '@/services/notifications';
import { useAppStore } from '@/store/appStore';
import { colors, radius, spacing } from '@/theme';

const pad = (n: number) => String(n).padStart(2, '0');

export default function SettingsScreen() {
  const { reminder, activeSplit, activeDays, setReminder, refresh } = useAppStore();
  const [busy, setBusy] = useState(false);

  const apply = async (next: typeof reminder) => {
    await setReminder(next);
    if (next.enabled) await syncReminder(next, activeSplit, activeDays);
  };

  const onToggle = async (enabled: boolean) => {
    if (enabled) {
      const granted = await requestPermission();
      if (!granted) {
        Alert.alert(
          'Notifications are off',
          'Enable notifications for ProgressLog in your device settings to receive reminders.'
        );
        return;
      }
    } else {
      await syncReminder({ ...reminder, enabled: false }, activeSplit, activeDays);
    }
    await apply({ ...reminder, enabled });
  };

  const stepHour = (delta: number) =>
    apply({ ...reminder, hour: (reminder.hour + delta + 24) % 24 });
  const stepMinute = (delta: number) =>
    apply({ ...reminder, minute: (reminder.minute + delta + 60) % 60 });

  const onReset = () => {
    Alert.alert(
      'Reset app data?',
      'This deletes all workouts, splits, and custom exercises, then restores the sample data. This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reset',
          style: 'destructive',
          onPress: async () => {
            setBusy(true);
            await resetDatabase();
            await refresh();
            setBusy(false);
            Alert.alert('Done', 'Your data has been reset to the sample split.');
          },
        },
      ]
    );
  };

  const scheduledDay = activeSplit ? getScheduledDay(activeSplit, activeDays, new Date()) : null;
  const preview = buildReminderContent(scheduledDay, new Date().getDate());

  return (
    <Screen>
      <SectionHeader title="Daily reminder" />
      <Card style={styles.card}>
        <View style={styles.toggleRow}>
          <View style={styles.flex}>
            <Text variant="body">Gym reminder</Text>
            <Text variant="caption" color="textSecondary">
              A daily nudge, aware of today's split day.
            </Text>
          </View>
          <Switch
            value={reminder.enabled}
            onValueChange={onToggle}
            trackColor={{ true: colors.primary, false: colors.surfaceActive }}
            thumbColor={colors.text}
          />
        </View>

        <View style={styles.timeRow}>
          <Stepper value={pad(reminder.hour)} onDec={() => stepHour(-1)} onInc={() => stepHour(1)} />
          <Text variant="title" color="textSecondary">
            :
          </Text>
          <Stepper
            value={pad(reminder.minute)}
            onDec={() => stepMinute(-5)}
            onInc={() => stepMinute(5)}
          />
        </View>

        <View style={styles.preview}>
          <Ionicons name="notifications-outline" size={16} color={colors.textTertiary} />
          <View style={styles.flex}>
            <Text variant="caption">{preview.title}</Text>
            <Text variant="caption" color="textSecondary">
              {preview.body}
            </Text>
          </View>
        </View>
      </Card>

      <SectionHeader title="Data" />
      <Card style={styles.card}>
        <Text variant="body">Local-first storage</Text>
        <Text variant="caption" color="textSecondary" style={styles.dataBody}>
          Everything is stored on your device with SQLite and works fully offline.
        </Text>
        <Button label="Reset app data" variant="ghost" onPress={onReset} loading={busy} style={styles.resetBtn} />
      </Card>

      <Text variant="caption" color="textTertiary" center style={styles.version}>
        ProgressLog v{Constants.expoConfig?.version ?? '1.0.0'}
      </Text>
    </Screen>
  );
}

function Stepper({
  value,
  onInc,
  onDec,
}: {
  value: string;
  onInc: () => void;
  onDec: () => void;
}) {
  return (
    <View style={styles.stepper}>
      <Pressable onPress={onDec} style={styles.stepBtn} hitSlop={6}>
        <Ionicons name="remove" size={20} color={colors.text} />
      </Pressable>
      <Text variant="title" style={styles.stepValue}>
        {value}
      </Text>
      <Pressable onPress={onInc} style={styles.stepBtn} hitSlop={6}>
        <Ionicons name="add" size={20} color={colors.text} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  card: { gap: spacing.lg },
  toggleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  timeRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.md },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  stepBtn: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepValue: { minWidth: 44, textAlign: 'center' },
  preview: {
    flexDirection: 'row',
    gap: spacing.sm,
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  dataBody: { marginTop: -spacing.sm },
  resetBtn: { alignSelf: 'flex-start' },
  version: { marginTop: spacing.xl },
});
