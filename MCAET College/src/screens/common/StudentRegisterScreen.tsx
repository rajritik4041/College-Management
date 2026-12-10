import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, HelperText } from 'react-native-paper';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { AppHeader } from '../../components/AppHeader';
import { FormInput } from '../../components/FormInput';
import { OptionSelector } from '../../components/OptionSelector';
import {
  FormSectionCard,
  ResponsiveContainer,
  ResponsiveGrid,
  useScrollBottomPadding,
} from '../../components/ResponsiveLayout';
import { authApi } from '../../services/api';
import { normalizeApiError } from '../../services/apiClient';
import { useAuthStore } from '../../store/authStore';
import { useAppColors } from '../../theme/theme';
import { studentRegisterSchema } from '../../validation/schemas';

export const StudentRegisterScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const colors = useAppColors();
  const bottomPadding = useScrollBottomPadding();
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
    resolver: zodResolver(studentRegisterSchema),
    defaultValues: {
      full_name: '',
      email: '',
      password: '',
      confirm_password: '',
      enrollment_number: '',
      department_code: 'AE',
      programme_code: 'BTECH_AE',
      admission_year: '2026',
      current_semester: '1',
      section_name: 'A',
    },
  });

  const deptCode = watch('department_code');
  const progCode = watch('programme_code');
  const sectionName = watch('section_name');

  const deptOptions = (catalog?.departments || []).map(d => ({
    label: d.name,
    value: d.code,
    subtitle: d.short_description,
  }));

  const progOptions = (catalog?.programmes || []).map(p => ({
    label: p.name,
    value: p.code,
    subtitle: `${p.degree_type} • ${p.level === 'PHD' ? 'Research Mode' : `${p.total_semesters} Semesters`}`,
  }));

  const onSubmit = async (values: any) => {
    setServerError('');
    try {
      await authApi.registerStudent({
        ...values,
        admission_year: Number(values.admission_year),
        current_semester: Number(values.current_semester),
      });
      navigation.navigate('EmailVerification', { email: values.email });
    } catch (err) {
      setServerError(normalizeApiError(err).message);
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <AppHeader title="Student Registration" onBack={() => navigation.goBack()} />
      <ScrollView
        contentContainerStyle={{ paddingBottom: bottomPadding }}
        keyboardShouldPersistTaps="handled">
        <ResponsiveContainer size="medium">
          <FormSectionCard
            title="Create Student Account"
            subtitle="After email verification, your registration enters PENDING_ADMIN_APPROVAL until verified by Admin or your assigned Faculty advisor.">
            <ResponsiveGrid minItemWidth={235}>
              <FormInput control={control} name="full_name" label="Full Name" />
              <FormInput control={control} name="email" label="Email Address" keyboardType="email-address" autoCapitalize="none" />
              <FormInput control={control} name="enrollment_number" label="Enrollment Number" autoCapitalize="characters" />

              <OptionSelector
                label="Department"
                value={deptCode}
                options={deptOptions}
                onSelect={v => setValue('department_code', v)}
                errorText={errors.department_code?.message as string}
              />
              <OptionSelector
                label="Programme"
                value={progCode}
                options={progOptions}
                onSelect={v => {
                  setValue('programme_code', v);
                  if (v.startsWith('PHD')) {
                    setValue('current_semester', '0');
                  }
                }}
                errorText={errors.programme_code?.message as string}
              />

              <OptionSelector
                label="Section"
                value={sectionName}
                options={[
                  { label: 'Section A', value: 'A' },
                  { label: 'Section B', value: 'B' },
                  { label: 'Section C', value: 'C' },
                ]}
                onSelect={v => setValue('section_name', v)}
              />

              <FormInput control={control} name="admission_year" label="Admission Year" placeholder="e.g. 2024" keyboardType="numeric" />
              <FormInput control={control} name="current_semester" label="Current Semester (0 for PhD)" placeholder="e.g. 1 to 8" keyboardType="numeric" />
              <FormInput control={control} name="password" label="Password" secureTextEntry />
              <FormInput control={control} name="confirm_password" label="Confirm Password" secureTextEntry />
            </ResponsiveGrid>

            {serverError ? <HelperText type="error">{serverError}</HelperText> : null}

            <Button
              mode="contained"
              buttonColor={colors.primary}
              textColor="#FFFFFF"
              loading={isSubmitting}
              disabled={isSubmitting}
              onPress={() => handleSubmit(onSubmit)()}
              style={styles.btn}>
              Register &amp; Send Verification OTP
            </Button>
          </FormSectionCard>
        </ResponsiveContainer>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  btn: { marginTop: 10, borderRadius: 10, paddingVertical: 3 },
});
