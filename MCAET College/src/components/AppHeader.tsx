import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Appbar, Text, useTheme } from 'react-native-paper';
import { PALETTE } from '../theme/theme';

interface AppHeaderProps {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  rightActionIcon?: string;
  onRightAction?: () => void;
}

export const AppHeader: React.FC<AppHeaderProps> = ({
  title,
  subtitle,
  onBack,
  rightActionIcon,
  onRightAction,
}) => {
  const theme = useTheme();
  return (
    <Appbar.Header style={[styles.header, { backgroundColor: PALETTE.primary }]}>
      {onBack && <Appbar.Action icon="arrow-left" color="#FFFFFF" onPress={onBack} />}
      <View style={styles.titleWrap}>
        <Text variant="titleMedium" style={styles.title} numberOfLines={1}>
          {title}
        </Text>
        {subtitle ? (
          <Text variant="labelSmall" style={styles.subtitle} numberOfLines={1}>
            {subtitle}
          </Text>
        ) : (
          <Text variant="labelSmall" style={styles.subtitle} numberOfLines={1}>
            MCAET, Akbarpur • ANDUAT, Ayodhya
          </Text>
        )}
      </View>
      {rightActionIcon && onRightAction && (
        <Appbar.Action icon={rightActionIcon} color="#FFFFFF" onPress={onRightAction} />
      )}
    </Appbar.Header>
  );
};

const styles = StyleSheet.create({
  header: {
    elevation: 2,
  },
  titleWrap: {
    flex: 1,
    paddingHorizontal: 6,
  },
  title: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  subtitle: {
    color: 'rgba(255,255,255,0.82)',
  },
});
