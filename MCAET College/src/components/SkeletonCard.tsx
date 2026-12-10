import React from 'react';
import { StyleSheet, View } from 'react-native';
import { RADII, useAppColors } from '../theme/theme';

export const SkeletonCard: React.FC<{ lines?: number }> = ({ lines = 3 }) => {
  const colors = useAppColors();
  return (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <View style={[styles.bar, styles.titleBar, { backgroundColor: colors.surfaceTint }]} />
      {Array.from({ length: lines }).map((_, idx) => (
        <View
          key={idx}
          style={[
            styles.bar,
            { backgroundColor: colors.surfaceTint, width: idx === lines - 1 ? '62%' : '92%' },
          ]}
        />
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    borderRadius: RADII.md,
    borderWidth: 1,
    padding: 16,
    marginBottom: 12,
  },
  bar: {
    height: 12,
    borderRadius: 6,
    marginBottom: 10,
  },
  titleBar: {
    height: 16,
    width: '50%',
    marginBottom: 14,
  },
});
