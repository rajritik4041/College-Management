import React from 'react';
import { StyleSheet, View } from 'react-native';
import { ProgressBar, Text } from 'react-native-paper';
import { RADII, useAppColors } from '../theme/theme';

interface StepIndicatorProps {
  currentStep: number;
  steps: string[];
}

export const StepIndicator: React.FC<StepIndicatorProps> = ({ currentStep, steps }) => {
  const colors = useAppColors();
  const progress = (currentStep + 1) / steps.length;

  return (
    <View style={[styles.container, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <View style={styles.row}>
        <Text variant="labelLarge" style={[styles.label, { color: colors.primary }]}>
          Step {currentStep + 1} of {steps.length}: {steps[currentStep]}
        </Text>
        <Text variant="labelMedium" style={{ color: colors.textSecondary, flexShrink: 0 }}>
          {Math.round(progress * 100)}%
        </Text>
      </View>
      <ProgressBar progress={progress} color={colors.accent} style={styles.bar} />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    padding: 14,
    borderRadius: RADII.md,
    borderWidth: 1,
    marginBottom: 14,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  label: {
    flex: 1,
    minWidth: 0,
    fontWeight: '700',
  },
  bar: {
    height: 7,
    borderRadius: 4,
  },
});
