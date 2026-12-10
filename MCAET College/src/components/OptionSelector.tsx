import React, { useState } from 'react';
import { FlatList, StyleSheet, TouchableOpacity, View } from 'react-native';
import { Button, Dialog, Portal, Text, TextInput } from 'react-native-paper';
import { useAppColors } from '../theme/theme';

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
  const colors = useAppColors();
  const [visible, setVisible] = useState(false);
  const selected = options.find(o => o.value === value);

  return (
    <View style={styles.wrap}>
      <TouchableOpacity
        onPress={() => !disabled && setVisible(true)}
        activeOpacity={0.7}
        disabled={disabled}>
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
      {errorText ? <Text style={[styles.err, { color: colors.error }]}>{errorText}</Text> : null}

      <Portal>
        <Dialog visible={visible} onDismiss={() => setVisible(false)} style={styles.dialog}>
          <Dialog.Title style={{ color: colors.primary, fontWeight: '700' }}>{label}</Dialog.Title>
          <Dialog.ScrollArea style={[styles.scrollArea, { borderColor: colors.border }]}>
            <FlatList
              data={options}
              keyExtractor={item => `${item.value}-${item.label}`}
              style={styles.list}
              renderItem={({ item }) => {
                const isSelected = item.value === value;
                return (
                  <TouchableOpacity
                    style={[
                      styles.item,
                      { borderBottomColor: colors.border },
                      isSelected && { backgroundColor: colors.surfaceTint },
                    ]}
                    onPress={() => {
                      onSelect(item.value);
                      setVisible(false);
                    }}>
                    <Text variant="bodyLarge" style={[styles.itemLabel, { color: colors.textMain }]}>
                      {item.label}
                    </Text>
                    {item.subtitle ? (
                      <Text variant="bodySmall" style={{ color: colors.textSecondary, marginTop: 2 }}>
                        {item.subtitle}
                      </Text>
                    ) : null}
                  </TouchableOpacity>
                );
              }}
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
  wrap: { marginBottom: 6, minWidth: 0 },
  err: { fontSize: 12, marginTop: 4, marginLeft: 4 },
  dialog: {
    maxWidth: 480,
    width: '92%',
    alignSelf: 'center',
    maxHeight: '78%',
  },
  scrollArea: { paddingHorizontal: 0, maxHeight: 360 },
  list: { width: '100%' },
  item: {
    paddingVertical: 12,
    paddingHorizontal: 18,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  itemLabel: { fontWeight: '600' },
});
