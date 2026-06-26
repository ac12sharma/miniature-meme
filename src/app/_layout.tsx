/**
 * Root layout. Boots the database (open → migrate → seed), hydrates the global
 * store, and configures the notification channel before rendering the navigator.
 * A lightweight splash keeps the first frame clean while that happens.
 */

import { Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { Text } from '@/components';
import { getDb } from '@/db/database';
import { configureChannel } from '@/services/notifications';
import { useAppStore } from '@/store/appStore';
import { colors, navTheme, spacing } from '@/theme';

export default function RootLayout() {
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const refresh = useAppStore((s) => s.refresh);

  useEffect(() => {
    (async () => {
      try {
        await getDb();
        await refresh();
        await configureChannel();
        setReady(true);
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Failed to start ProgressLog');
      }
    })();
  }, [refresh]);

  if (error) {
    return (
      <View style={styles.center}>
        <Text variant="heading" color="danger" center>
          Something went wrong
        </Text>
        <Text variant="body" color="textSecondary" center style={styles.errorBody}>
          {error}
        </Text>
      </View>
    );
  }

  if (!ready) {
    return (
      <View style={styles.center}>
        <Text variant="display" color="primary">
          ProgressLog
        </Text>
        <ActivityIndicator color={colors.primary} style={styles.spinner} />
      </View>
    );
  }

  return (
    <GestureHandlerRootView style={styles.flex}>
      <SafeAreaProvider>
        <ThemeProvider value={navTheme}>
          <StatusBar style="light" />
          <Stack
            screenOptions={{
              headerStyle: { backgroundColor: colors.background },
              headerTintColor: colors.text,
              headerTitleStyle: { fontWeight: '700' },
              headerShadowVisible: false,
              contentStyle: { backgroundColor: colors.background },
            }}
          >
            <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
            <Stack.Screen name="splits" options={{ title: 'Your Splits', presentation: 'modal' }} />
            <Stack.Screen name="split/[id]" options={{ title: 'Edit Split' }} />
            <Stack.Screen name="day/[id]" options={{ title: 'Edit Day' }} />
            <Stack.Screen
              name="exercises"
              options={{ title: 'Exercise Library', presentation: 'modal' }}
            />
            <Stack.Screen
              name="workout/active"
              options={{ title: 'Workout', headerBackVisible: false, gestureEnabled: false }}
            />
            <Stack.Screen name="workout/[id]" options={{ title: 'Workout' }} />
            <Stack.Screen name="exercise/[id]" options={{ title: 'Progress' }} />
          </Stack>
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
    padding: spacing.xl,
    gap: spacing.sm,
  },
  spinner: { marginTop: spacing.lg },
  errorBody: { marginTop: spacing.sm },
});
