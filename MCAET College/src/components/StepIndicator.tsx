import React from 'react';
import { StyleSheet, View } from 'react-native';
import { ProgressBar, Text, useTheme } from 'react-native-paper';
import { PALETTE } from '../theme/theme';

interface StepIndicatorProps {
  currentStep: number;
  steps: string[];
}

export const StepIndicator: React.FC<StepIndicatorProps> = ({ currentStep, steps }) => {
  const theme = useTheme();
  const progress = (currentStep + 1) / steps.length;

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.surface, borderColor: theme.colors.outline }]}>
      <View style={styles.row}>
        <Text variant="labelLarge" style={{ color: PALETTE.primary, fontWeight: '700' }}>
          Step {currentStep + 1} of {steps.length}: {steps[currentStep]}
        </Text>
        <Text variant="labelMedium" style={{ color: theme.colors.onSurfaceVariant }}>
          {Math.round(progress * 100)}%
        </Text>
      </View>
      <ProgressBar progress={progress} color={PALETTE.accent} style={styles.bar} />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 14,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  bar: {
    height: 7,
    borderRadius: 4,
  },
});
