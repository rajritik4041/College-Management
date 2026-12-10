import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Text } from 'react-native-paper';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { RADII, useAppColors } from '../theme/theme';

interface EmptyStateProps {
  icon?: string;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon = 'folder-outline',
  title,
  description,
  actionLabel,
  onAction,
}) => {
  const colors = useAppColors();
  return (
    <View style={[styles.container, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <Icon name={icon} size={42} color={colors.textSecondary} />
      <Text variant="titleMedium" style={[styles.title, { color: colors.textMain }]}>
        {title}
      </Text>
      <Text variant="bodyMedium" style={[styles.desc, { color: colors.textSecondary }]}>
        {description}
      </Text>
      {actionLabel && onAction ? (
        <Button mode="contained-tonal" onPress={onAction} style={styles.btn}>
          {actionLabel}
        </Button>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    borderRadius: RADII.md,
    borderWidth: 1,
    padding: 24,
    alignItems: 'center',
    marginVertical: 12,
  },
  title: {
    marginTop: 10,
    fontWeight: '700',
    textAlign: 'center',
  },
  desc: {
    marginTop: 6,
    textAlign: 'center',
    lineHeight: 20,
  },
  btn: {
    marginTop: 14,
  },
});
