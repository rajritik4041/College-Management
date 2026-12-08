import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useTheme } from 'react-native-paper';

export const SkeletonCard: React.FC<{ lines?: number }> = ({ lines = 3 }) => {
  const theme = useTheme();
  return (
    <View style={[styles.card, { backgroundColor: theme.colors.surface, borderColor: theme.colors.outline }]}>
      <View style={[styles.bar, styles.titleBar, { backgroundColor: theme.colors.surfaceVariant }]} />
      {Array.from({ length: lines }).map((_, idx) => (
        <View
          key={idx}
          style={[
            styles.bar,
            { backgroundColor: theme.colors.surfaceVariant, width: idx === lines - 1 ? '62%' : '92%' },
          ]}
        />
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    borderRadius: 12,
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
