import React, { useState } from 'react';
import { FlatList, StyleSheet, TouchableOpacity, View } from 'react-native';
import { Button, Dialog, Portal, Text, TextInput, useTheme } from 'react-native-paper';

export interface SelectOption {
  label: string;
  value: string;
  subtitle?: string;
}

interface OptionSelectorProps {
  label: string;
  value: string;
  options: SelectOption[];
  onSelect: (val: string) => void;
  errorText?: string;
  disabled?: boolean;
}

export const OptionSelector: React.FC<OptionSelectorProps> = ({
  label,
  value,
  options,
  onSelect,
  errorText,
  disabled,
}) => {
  const theme = useTheme();
  const [visible, setVisible] = useState(false);
  const selected = options.find(o => o.value === value);

  return (
    <View style={styles.wrap}>
      <TouchableOpacity onPress={() => !disabled && setVisible(true)} activeOpacity={0.7}>
        <View pointerEvents="none">
          <TextInput
            mode="outlined"
            label={label}
            value={selected ? `${selected.label} (${selected.value})` : value}
            editable={false}
            right={<TextInput.Icon icon="chevron-down" />}
            error={Boolean(errorText)}
          />
        </View>
      </TouchableOpacity>
      {errorText ? <Text style={[styles.err, { color: theme.colors.error }]}>{errorText}</Text> : null}

      <Portal>
        <Dialog visible={visible} onDismiss={() => setVisible(false)} style={styles.dialog}>
          <Dialog.Title>{label}</Dialog.Title>
          <Dialog.ScrollArea style={styles.scrollArea}>
            <FlatList
              data={options}
              keyExtractor={item => item.value}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={[
                    styles.item,
                    item.value === value && { backgroundColor: theme.colors.surfaceVariant },
                  ]}
                  onPress={() => {
                    onSelect(item.value);
                    setVisible(false);
                  }}>
                  <Text variant="bodyLarge" style={styles.itemLabel}>
                    {item.label}
                  </Text>
                  {item.subtitle ? (
                    <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
                      {item.subtitle}
                    </Text>
                  ) : null}
                </TouchableOpacity>
              )}
            />
          </Dialog.ScrollArea>
          <Dialog.Actions>
            <Button onPress={() => setVisible(false)}>Close</Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: { marginBottom: 10 },
  err: { fontSize: 12, marginTop: 4, marginLeft: 4 },
  dialog: { maxHeight: '75%' },
  scrollArea: { paddingHorizontal: 0 },
  item: {
    paddingVertical: 12,
    paddingHorizontal: 18,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#CBD5E1',
  },
  itemLabel: { fontWeight: '600' },
});
