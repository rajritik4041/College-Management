import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Appbar, Text } from 'react-native-paper';
import { useLayoutContext } from '../context/LayoutContext';
import { useAppColors } from '../theme/theme';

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
  const colors = useAppColors();
  const { isAuthenticated, isSidebarPinned, openDrawer } = useLayoutContext();
  const showMenuBtn = isAuthenticated && !isSidebarPinned && !onBack;

  return (
    <Appbar.Header style={[styles.header, { backgroundColor: colors.headerBg }]}>
      {onBack ? (
        <Appbar.Action
          icon="arrow-left"
          color={colors.headerFg}
          onPress={onBack}
          accessibilityLabel="Go back"
        />
      ) : showMenuBtn ? (
        <Appbar.Action
          icon="menu"
          color={colors.headerFg}
          onPress={openDrawer}
          accessibilityLabel="Open navigation menu"
        />
      ) : null}
      <View style={styles.titleWrap}>
        <Text variant="titleMedium" style={[styles.title, { color: colors.headerFg }]} numberOfLines={1}>
          {title}
        </Text>
        <Text variant="labelSmall" style={styles.subtitle} numberOfLines={1}>
          {subtitle || 'MCAET, Akbarpur • ANDUAT, Ayodhya'}
        </Text>
      </View>
      {rightActionIcon && onRightAction ? (
        <Appbar.Action
          icon={rightActionIcon}
          color={colors.headerFg}
          onPress={onRightAction}
        />
      ) : null}
    </Appbar.Header>
  );
};

const styles = StyleSheet.create({
  header: {
    elevation: 2,
  },
  titleWrap: {
    flex: 1,
    minWidth: 0,
    paddingHorizontal: 6,
  },
  title: {
    fontWeight: '700',
  },
  subtitle: {
    color: 'rgba(255,255,255,0.82)',
  },
});
