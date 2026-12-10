import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Control, Controller, FieldPath, FieldValues } from 'react-hook-form';
import { Text, TextInput, TextInputProps } from 'react-native-paper';
import { useAppColors } from '../theme/theme';

interface FormInputProps<T extends FieldValues> extends Omit<TextInputProps, 'value' | 'onChangeText'> {
  control: Control<T>;
  name: FieldPath<T>;
  label: string;
}

export function FormInput<T extends FieldValues>({
  control,
  name,
  label,
  style,
  ...rest
}: FormInputProps<T>) {
  const colors = useAppColors();
  return (
    <Controller
      control={control}
      name={name}
      render={({ field: { onChange, onBlur, value }, fieldState: { error } }) => (
        <View style={styles.wrap}>
          <TextInput
            mode="outlined"
            label={label}
            value={value !== undefined && value !== null ? String(value) : ''}
            onBlur={onBlur}
            onChangeText={onChange}
            error={Boolean(error)}
            style={style}
            {...rest}
          />
          {error?.message ? (
            <Text style={[styles.err, { color: colors.error }]}>{error.message}</Text>
          ) : null}
        </View>
      )}
    />
  );
}

const styles = StyleSheet.create({
  wrap: { marginBottom: 6, minWidth: 0 },
  err: { fontSize: 12, marginTop: 3, marginLeft: 4 },
});
