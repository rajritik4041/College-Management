import React from 'react';
import { StyleSheet, View, ViewStyle, useWindowDimensions } from 'react-native';
import { Button, Card, Dialog, Portal, Text, useTheme } from 'react-native-paper';
import { PALETTE } from '../theme/theme';

export const useResponsive = () => {
  const { width } = useWindowDimensions();
  const isDesktop = width >= 1024;
  const isTablet = width >= 680 && width < 1024;
  const isWide = width >= 680;
  return {
    width,
    isDesktop,
    isTablet,
    isWide,
    gridColumns: isDesktop ? 3 : isTablet ? 2 : 1,
    formColumns: isWide ? 2 : 1,
  };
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
  const { isWide } = useResponsive();
  return (
    <View
      style={[
        styles.container,
        {
          maxWidth: MAX_WIDTH_MAP[size],
          paddingHorizontal: isWide ? 24 : 14,
        },
        style,
      ]}>
      {children}
    </View>
  );
};

interface ResponsiveGridProps {
  children: React.ReactNode;
  columns?: number;
  gap?: number;
  style?: ViewStyle;
}

export const ResponsiveGrid: React.FC<ResponsiveGridProps> = ({
  children,
  columns,
  gap = 12,
  style,
}) => {
  const { formColumns } = useResponsive();
  const cols = columns ?? formColumns;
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
        <View key={rowIndex} style={{ flexDirection: 'row', gap }}>
          {rowItems.map((child, colIndex) => (
            <View key={colIndex} style={{ flex: 1 }}>
              {child}
            </View>
          ))}
          {Array.from({ length: cols - rowItems.length }).map((_, padIdx) => (
            <View key={`pad-${padIdx}`} style={{ flex: 1 }} />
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
  const theme = useTheme();
  return (
    <Card
      style={[
        styles.sectionCard,
        {
          backgroundColor: theme.colors.surface,
          borderColor: PALETTE.border,
        },
        style,
      ]}>
      <Card.Content>
        <View style={styles.sectionHeader}>
          <View style={{ flex: 1 }}>
            <Text variant="titleMedium" style={{ fontWeight: '700', color: PALETTE.primary }}>
              {title}
            </Text>
            {subtitle ? (
              <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant, marginTop: 2 }}>
                {subtitle}
              </Text>
            ) : null}
          </View>
          {rightElement}
        </View>
        <View style={{ marginTop: 12 }}>{children}</View>
      </Card.Content>
    </Card>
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
  confirmColor = PALETTE.primary,
  loading = false,
  onConfirm,
  onDismiss,
}) => (
  <Portal>
    <Dialog visible={visible} onDismiss={onDismiss} style={{ maxWidth: 480, alignSelf: 'center', width: '92%' }}>
      <Dialog.Title style={{ color: PALETTE.primary, fontWeight: '700' }}>{title}</Dialog.Title>
      <Dialog.Content>
        <Text variant="bodyMedium">{message}</Text>
      </Dialog.Content>
      <Dialog.Actions>
        <Button onPress={onDismiss} disabled={loading}>
          {cancelLabel}
        </Button>
        <Button mode="contained" buttonColor={confirmColor} loading={loading} disabled={loading} onPress={onConfirm}>
          {confirmLabel}
        </Button>
      </Dialog.Actions>
    </Dialog>
  </Portal>
);

const styles = StyleSheet.create({
  container: {
    width: '100%',
    alignSelf: 'center',
    paddingVertical: 16,
  },
  sectionCard: {
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 14,
    elevation: 1,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 10,
  },
});
