import React, { useContext } from 'react';
import { Pressable, StyleSheet, View, ViewStyle, useWindowDimensions } from 'react-native';
import { Button, Card, Dialog, Portal, Switch, Text } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { ContainerWidthContext, useLayoutContext } from '../context/LayoutContext';
import { CARD_SHADOW, RADII, SPACING, useAppColors } from '../theme/theme';

export const useResponsive = () => {
  const { width } = useWindowDimensions();
  const { sidebarWidth, isSidebarPinned, isAuthenticated, isTabScreen } = useLayoutContext();
  const insets = useSafeAreaInsets();

  const contentWidth = Math.max(280, width - sidebarWidth);
  const isSmallPhone = width < 375;
  const isMobile = contentWidth < 600;
  const isTablet = contentWidth >= 600 && contentWidth < 900;
  const isDesktop = contentWidth >= 900;
  const isWide = contentWidth >= 600;
  const horizontalPadding = isDesktop ? 24 : isTablet ? 18 : width < 360 ? 12 : 14;

  // On mobile/tablet when authenticated, the floating ERP Menu pill sits near the bottom-right.
  // Give scrollable views enough bottom padding so users can scroll all buttons/cards cleanly above it.
  const bottomScrollPadding =
    isAuthenticated && !isSidebarPinned
      ? (isTabScreen ? 104 : 84 + insets.bottom)
      : Math.max(insets.bottom, 16) + 16;

  return {
    width,
    windowWidth: width,
    contentWidth,
    isSmallPhone,
    isMobile,
    isTablet,
    isDesktop,
    isWide,
    horizontalPadding,
    bottomScrollPadding,
    gridColumns: isDesktop ? 3 : isTablet ? 2 : 1,
    formColumns: isWide ? 2 : 1,
  };
};

export const useScrollBottomPadding = (): number => {
  const { bottomScrollPadding } = useResponsive();
  return bottomScrollPadding;
};

interface ResponsiveContainerProps {
  children: React.ReactNode;
  size?: 'narrow' | 'medium' | 'wide';
  style?: ViewStyle;
}

const MAX_WIDTH_MAP = {
  narrow: 560,
  medium: 960,
  wide: 1220,
};

export const ResponsiveContainer: React.FC<ResponsiveContainerProps> = ({
  children,
  size = 'medium',
  style,
}) => {
  const { contentWidth, horizontalPadding } = useResponsive();
  const maxWidth = MAX_WIDTH_MAP[size];
  const innerWidth = Math.max(240, Math.min(contentWidth, maxWidth) - horizontalPadding * 2);

  return (
    <ContainerWidthContext.Provider value={innerWidth}>
      <View
        style={[
          styles.container,
          {
            maxWidth,
            paddingHorizontal: horizontalPadding,
          },
          style,
        ]}>
        {children}
      </View>
    </ContainerWidthContext.Provider>
  );
};

interface ResponsiveGridProps {
  children: React.ReactNode;
  columns?: number;
  minItemWidth?: number;
  gap?: number;
  style?: ViewStyle;
}

export const ResponsiveGrid: React.FC<ResponsiveGridProps> = ({
  children,
  columns,
  minItemWidth,
  gap = 12,
  style,
}) => {
  const { contentWidth, horizontalPadding, formColumns } = useResponsive();
  const contextWidth = useContext(ContainerWidthContext);
  const availableWidth = contextWidth ?? Math.max(240, contentWidth - horizontalPadding * 2);

  const requestedMaxCols = columns ?? formColumns;
  const effectiveMinWidth = minItemWidth ?? (requestedMaxCols >= 4 ? 148 : 245);
  const fitCols = Math.max(1, Math.floor((availableWidth + gap) / (effectiveMinWidth + gap)));
  const cols = Math.max(1, Math.min(requestedMaxCols, fitCols));

  const items = React.Children.toArray(children).filter(Boolean);

  if (cols <= 1) {
    return <View style={[{ gap }, style]}>{items}</View>;
  }

  const rows: React.ReactNode[][] = [];
  for (let i = 0; i < items.length; i += cols) {
    rows.push(items.slice(i, i + cols));
  }

  return (
    <View style={[{ gap }, style]}>
      {rows.map((rowItems, rowIndex) => (
        <View key={rowIndex} style={[styles.gridRow, { gap }]}>
          {rowItems.map((child, colIndex) => (
            <View key={colIndex} style={styles.gridCell}>
              {child}
            </View>
          ))}
          {Array.from({ length: cols - rowItems.length }).map((_, padIdx) => (
            <View key={`pad-${padIdx}`} style={styles.gridCell} />
          ))}
        </View>
      ))}
    </View>
  );
};

interface FormSectionCardProps {
  title: string;
  subtitle?: string;
  rightElement?: React.ReactNode;
  children: React.ReactNode;
  style?: ViewStyle;
}

export const FormSectionCard: React.FC<FormSectionCardProps> = ({
  title,
  subtitle,
  rightElement,
  children,
  style,
}) => {
  const colors = useAppColors();
  const parentWidth = useContext(ContainerWidthContext);
  const nestedWidth = parentWidth !== null ? Math.max(220, parentWidth - 32) : null;

  return (
    <ContainerWidthContext.Provider value={nestedWidth}>
      <Card
        style={[
          styles.sectionCard,
          CARD_SHADOW,
          {
            backgroundColor: colors.card,
            borderColor: colors.border,
          },
          style,
        ]}>
        <Card.Content style={styles.sectionContent}>
          <View style={styles.sectionHeader}>
            <View style={styles.sectionTitleWrap}>
              <Text variant="titleMedium" style={[styles.sectionTitle, { color: colors.primary }]}>
                {title}
              </Text>
              {subtitle ? (
                <Text variant="bodySmall" style={[styles.sectionSubtitle, { color: colors.textSecondary }]}>
                  {subtitle}
                </Text>
              ) : null}
            </View>
            {rightElement ? <View style={styles.sectionRight}>{rightElement}</View> : null}
          </View>
          <View style={styles.sectionBody}>{children}</View>
        </Card.Content>
      </Card>
    </ContainerWidthContext.Provider>
  );
};

interface StatKpiCardProps {
  label: string;
  value: string | number;
  icon?: string;
  accentColor?: string;
  onPress?: () => void;
  style?: ViewStyle;
}

export const StatKpiCard: React.FC<StatKpiCardProps> = ({
  label,
  value,
  icon,
  accentColor,
  onPress,
  style,
}) => {
  const colors = useAppColors();
  const accent = accentColor || colors.primary;

  return (
    <Card
      onPress={onPress}
      style={[
        styles.kpiCard,
        CARD_SHADOW,
        {
          backgroundColor: colors.card,
          borderColor: colors.border,
        },
        style,
      ]}>
      <Card.Content style={styles.kpiContent}>
        <View style={styles.kpiTopRow}>
          <Text variant="headlineSmall" style={[styles.kpiValue, { color: accent }]} numberOfLines={1}>
            {value}
          </Text>
          {icon ? (
            <View style={[styles.kpiIconBadge, { backgroundColor: colors.surfaceTint }]}>
              <Icon name={icon} size={18} color={accent} />
            </View>
          ) : null}
        </View>
        <Text variant="labelMedium" style={[styles.kpiLabel, { color: colors.textSecondary }]} numberOfLines={2}>
          {label}
        </Text>
      </Card.Content>
    </Card>
  );
};

interface ModuleActionCardProps {
  title: string;
  subtitle?: string;
  icon: string;
  iconColor?: string;
  onPress: () => void;
  style?: ViewStyle;
}

export const ModuleActionCard: React.FC<ModuleActionCardProps> = ({
  title,
  subtitle,
  icon,
  iconColor,
  onPress,
  style,
}) => {
  const colors = useAppColors();
  const tintColor = iconColor || colors.primary;

  return (
    <Card
      onPress={onPress}
      style={[
        styles.moduleCard,
        CARD_SHADOW,
        {
          backgroundColor: colors.card,
          borderColor: colors.border,
        },
        style,
      ]}>
      <Card.Content style={styles.moduleRow}>
        <View style={[styles.moduleIconBox, { backgroundColor: colors.surfaceTint }]}>
          <Icon name={icon} size={22} color={tintColor} />
        </View>
        <View style={styles.moduleTextWrap}>
          <Text variant="titleSmall" style={[styles.moduleTitle, { color: colors.textMain }]} numberOfLines={2}>
            {title}
          </Text>
          {subtitle ? (
            <Text variant="bodySmall" style={[styles.moduleSub, { color: colors.textSecondary }]} numberOfLines={2}>
              {subtitle}
            </Text>
          ) : null}
        </View>
        <Icon name="chevron-right" size={18} color={colors.textSecondary} />
      </Card.Content>
    </Card>
  );
};

interface SubItemCardProps {
  children: React.ReactNode;
  style?: ViewStyle;
}

export const SubItemCard: React.FC<SubItemCardProps> = ({ children, style }) => {
  const colors = useAppColors();
  return (
    <View
      style={[
        styles.subItemCard,
        {
          backgroundColor: colors.surfaceMuted,
          borderColor: colors.border,
        },
        style,
      ]}>
      {children}
    </View>
  );
};

interface SwitchRowProps {
  label: string;
  description?: string;
  value: boolean;
  onValueChange: (val: boolean) => void;
  style?: ViewStyle;
}

export const SwitchRow: React.FC<SwitchRowProps> = ({
  label,
  description,
  value,
  onValueChange,
  style,
}) => {
  const colors = useAppColors();
  return (
    <View style={[styles.switchRow, style]}>
      <View style={styles.switchTextWrap}>
        <Text variant="bodyMedium" style={[styles.switchLabel, { color: colors.textMain }]}>
          {label}
        </Text>
        {description ? (
          <Text variant="bodySmall" style={[styles.switchDesc, { color: colors.textSecondary }]}>
            {description}
          </Text>
        ) : null}
      </View>
      <Switch value={value} onValueChange={onValueChange} />
    </View>
  );
};

export interface TabOption {
  value: string;
  label: string;
  icon?: string;
}

interface ResponsiveTabBarProps {
  value: string;
  onValueChange: (val: string) => void;
  options: TabOption[];
  style?: ViewStyle;
}

export const ResponsiveTabBar: React.FC<ResponsiveTabBarProps> = ({
  value,
  onValueChange,
  options,
  style,
}) => {
  const colors = useAppColors();
  return (
    <View
      style={[
        styles.tabBarWrap,
        {
          backgroundColor: colors.surfaceMuted,
          borderColor: colors.border,
        },
        style,
      ]}>
      {options.map(opt => {
        const active = opt.value === value;
        return (
          <Pressable
            key={opt.value}
            onPress={() => onValueChange(opt.value)}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            style={[
              styles.tabPill,
              active && {
                backgroundColor: colors.headerBg,
              },
            ]}>
            {opt.icon ? (
              <Icon
                name={opt.icon}
                size={15}
                color={active ? '#FFFFFF' : colors.textSecondary}
              />
            ) : null}
            <Text
              variant="labelMedium"
              style={[
                styles.tabPillText,
                { color: active ? '#FFFFFF' : colors.textMain },
              ]}
              numberOfLines={1}>
              {opt.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
};

interface ConfirmDialogProps {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  confirmColor?: string;
  loading?: boolean;
  onConfirm: () => void;
  onDismiss: () => void;
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  visible,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  confirmColor,
  loading = false,
  onConfirm,
  onDismiss,
}) => {
  const colors = useAppColors();
  return (
    <Portal>
      <Dialog visible={visible} onDismiss={onDismiss} style={styles.confirmDialog}>
        <Dialog.Title style={[styles.confirmTitle, { color: colors.primary }]}>{title}</Dialog.Title>
        <Dialog.Content>
          <Text variant="bodyMedium" style={{ color: colors.textMain }}>
            {message}
          </Text>
        </Dialog.Content>
        <Dialog.Actions>
          <Button onPress={onDismiss} disabled={loading}>
            {cancelLabel}
          </Button>
          <Button
            mode="contained"
            buttonColor={confirmColor || colors.primary}
            loading={loading}
            disabled={loading}
            onPress={onConfirm}>
            {confirmLabel}
          </Button>
        </Dialog.Actions>
      </Dialog>
    </Portal>
  );
};

const styles = StyleSheet.create({
  container: {
    width: '100%',
    alignSelf: 'center',
    paddingVertical: SPACING.md,
  },
  gridRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  gridCell: {
    flex: 1,
    minWidth: 0,
  },
  sectionCard: {
    borderRadius: RADII.lg,
    borderWidth: 1,
    marginBottom: SPACING.md,
  },
  sectionContent: {
    paddingVertical: 14,
  },
  sectionHeader: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 10,
  },
  sectionTitleWrap: {
    flex: 1,
    minWidth: 180,
  },
  sectionTitle: {
    fontWeight: '700',
  },
  sectionSubtitle: {
    marginTop: 3,
    lineHeight: 18,
  },
  sectionRight: {
    flexShrink: 0,
  },
  sectionBody: {
    marginTop: SPACING.md,
  },
  kpiCard: {
    flex: 1,
    borderRadius: RADII.md,
    borderWidth: 1,
  },
  kpiContent: {
    paddingVertical: 12,
    paddingHorizontal: 14,
    justifyContent: 'space-between',
    gap: 6,
  },
  kpiTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  kpiValue: {
    fontWeight: '800',
    flexShrink: 1,
  },
  kpiIconBadge: {
    width: 34,
    height: 34,
    borderRadius: RADII.sm,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  kpiLabel: {
    fontWeight: '600',
    lineHeight: 16,
  },
  moduleCard: {
    flex: 1,
    borderRadius: RADII.md,
    borderWidth: 1,
  },
  moduleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
  },
  moduleIconBox: {
    width: 42,
    height: 42,
    borderRadius: RADII.sm + 2,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  moduleTextWrap: {
    flex: 1,
    minWidth: 0,
  },
  moduleTitle: {
    fontWeight: '700',
    lineHeight: 19,
  },
  moduleSub: {
    marginTop: 2,
    lineHeight: 17,
  },
  subItemCard: {
    borderRadius: RADII.sm + 2,
    borderWidth: 1,
    padding: 12,
    marginBottom: 10,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 6,
  },
  switchTextWrap: {
    flex: 1,
    minWidth: 0,
  },
  switchLabel: {
    fontWeight: '500',
  },
  switchDesc: {
    marginTop: 2,
    lineHeight: 18,
  },
  tabBarWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    padding: 5,
    borderRadius: RADII.md,
    borderWidth: 1,
    marginBottom: 14,
  },
  tabPill: {
    flexGrow: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: RADII.sm,
    minHeight: 38,
  },
  tabPillText: {
    fontWeight: '700',
    textAlign: 'center',
  },
  confirmDialog: {
    maxWidth: 480,
    alignSelf: 'center',
    width: '92%',
  },
  confirmTitle: {
    fontWeight: '700',
  },
});
