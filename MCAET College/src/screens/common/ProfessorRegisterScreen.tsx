import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Button, Card, HelperText, Text, useTheme } from 'react-native-paper';
import { AppHeader } from '../../components/AppHeader';
import { FormInput } from '../../components/FormInput';
import { OptionSelector } from '../../components/OptionSelector';
import { authApi } from '../../services/api';
import { normalizeApiError } from '../../services/apiClient';
import { useAuthStore } from '../../store/authStore';
import { PALETTE } from '../../theme/theme';
import { professorRegisterSchema } from '../../validation/schemas';

export const ProfessorRegisterScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const theme = useTheme();
  const catalog = useAuthStore(s => s.catalog);
  const loadCatalog = useAuthStore(s => s.loadCatalog);
  const [serverError, setServerError] = useState('');

  useEffect(() => {
    if (!catalog) {
      loadCatalog();
    }
  }, [catalog, loadCatalog]);

  const {
    control,
    handleSubmit,
    setValue,
    watch,
    formState: { isSubmitting, errors },
  } = useForm({
    resolver: zodResolver(professorRegisterSchema),
    defaultValues: {
      full_name: '',
      official_email: '',
      password: '',
      confirm_password: '',
      employee_id: '',
      designation: 'Assistant Professor',
      department_code: 'FMPE',
      mobile_number: '',
      authorization_details: '',
    },
  });

  const deptCode = watch('department_code');
  const deptOptions = (catalog?.departments || []).map(d => ({
    label: d.name,
    value: d.code,
  }));

  const onSubmit = async (values: any) => {
    setServerError('');
    try {
      await authApi.registerProfessor(values);
      navigation.navigate('EmailVerification', { email: values.official_email });
    } catch (err) {
      setServerError(normalizeApiError(err).message);
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <AppHeader title="Faculty Registration" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Card style={[styles.card, { backgroundColor: theme.colors.surface }]}>
          <Card.Content>
            <Text variant="titleMedium" style={{ fontWeight: '700', color: PALETTE.primary }}>
              Professor Verification Registration
            </Text>
            <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant, marginTop: 4, marginBottom: 14 }}>
              Faculty accounts require Administrator verification and department/section assignment before accessing student records.
            </Text>

            <FormInput control={control} name="full_name" label="Full Name (with Title)" />
            <FormInput control={control} name="official_email" label="Official Email" keyboardType="email-address" autoCapitalize="none" />
            <FormInput control={control} name="employee_id" label="Employee ID" autoCapitalize="characters" />
            <FormInput control={control} name="designation" label="Designation" />
            <OptionSelector
              label="Department"
              value={deptCode}
              options={deptOptions}
              onSelect={v => setValue('department_code', v)}
              errorText={errors.department_code?.message as string}
            />
            <FormInput control={control} name="mobile_number" label="Mobile Number" keyboardType="phone-pad" />
            <FormInput control={control} name="authorization_details" label="Authorization / Office Order Details" multiline />
            <FormInput control={control} name="password" label="Password" secureTextEntry />
            <FormInput control={control} name="confirm_password" label="Confirm Password" secureTextEntry />

            {serverError ? <HelperText type="error">{serverError}</HelperText> : null}

            <Button
              mode="contained"
              buttonColor={PALETTE.primary}
              loading={isSubmitting}
              disabled={isSubmitting}
              onPress={() => handleSubmit(onSubmit)()}
              style={styles.btn}>
              Submit Faculty Registration
            </Button>
          </Card.Content>
        </Card>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: 16, paddingBottom: 32 },
  card: { borderRadius: 14 },
  btn: { marginTop: 8, borderRadius: 10, paddingVertical: 4 },
});
