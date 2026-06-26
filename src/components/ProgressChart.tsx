/**
 * Themed line chart wrapper around react-native-chart-kit. Gracefully shows a
 * placeholder until there are at least two data points to plot.
 */

import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { LineChart } from 'react-native-chart-kit';

import { colors, radius, spacing } from '@/theme';
import { Text } from './Text';

interface ProgressChartProps {
  title: string;
  data: number[];
  labels: string[];
  suffix?: string;
  /** rgb triplet for the line, e.g. "79,140,255". */
  rgb?: string;
}

export function ProgressChart({
  title,
  data,
  labels,
  suffix = '',
  rgb = '79,140,255',
}: ProgressChartProps) {
  const [width, setWidth] = useState(0);

  return (
    <View
      style={styles.card}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
    >
      <Text variant="label" color="textSecondary" style={styles.title}>
        {title}
      </Text>
      {data.length < 2 ? (
        <View style={styles.placeholder}>
          <Text variant="caption" color="textTertiary">
            Log a few more sessions to see this chart.
          </Text>
        </View>
      ) : width > 0 ? (
        <LineChart
          data={{ labels, datasets: [{ data }] }}
          width={width - spacing.lg * 2}
          height={180}
          yAxisSuffix={suffix}
          withInnerLines
          withOuterLines={false}
          bezier
          chartConfig={{
            backgroundGradientFrom: colors.surface,
            backgroundGradientTo: colors.surface,
            decimalPlaces: 0,
            color: (opacity = 1) => `rgba(${rgb},${opacity})`,
            labelColor: () => colors.textTertiary,
            propsForDots: { r: '3', strokeWidth: '0' },
            propsForBackgroundLines: { stroke: colors.border, strokeDasharray: '' },
          }}
          style={styles.chart}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    padding: spacing.lg,
    marginBottom: spacing.lg,
  },
  title: { marginBottom: spacing.md },
  chart: { marginLeft: -spacing.sm, borderRadius: radius.md },
  placeholder: {
    height: 120,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
