import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Control, Controller, FieldPath, FieldValues } from 'react-hook-form';
import { Text, TextInput, TextInputProps, useTheme } from 'react-native-paper';

interface FormInputProps<T extends FieldValues> extends Omit<TextInputProps, 'value' | 'onChangeText'> {
  control: Control<T>;
  name: FieldPath<T>;
  label: string;
}

export function FormInput<T extends FieldValues>({
  control,
  name,
  label,
  ...rest
}: FormInputProps<T>) {
  const theme = useTheme();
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
            {...rest}
          />
          {error?.message ? (
            <Text style={[styles.err, { color: theme.colors.error }]}>{error.message}</Text>
          ) : null}
        </View>
      )}
    />
  );
}

const styles = StyleSheet.create({
  wrap: { marginBottom: 10 },
  err: { fontSize: 12, marginTop: 3, marginLeft: 4 },
});
