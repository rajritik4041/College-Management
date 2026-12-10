import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, HelperText, Text, TextInput } from 'react-native-paper';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { AppHeader } from '../../components/AppHeader';
import { FormInput } from '../../components/FormInput';
import { OptionSelector } from '../../components/OptionSelector';
import {
  FormSectionCard,
  ResponsiveContainer,
  ResponsiveGrid,
  ResponsiveTabBar,
  useScrollBottomPadding,
} from '../../components/ResponsiveLayout';
import { authApi } from '../../services/api';
import { normalizeApiError } from '../../services/apiClient';
import { useAuthStore } from '../../store/authStore';
import { useAppColors } from '../../theme/theme';
import { professorRegisterSchema } from '../../validation/schemas';

export const ProfessorRegisterScreen: React.FC<{ navigation: any; route?: any }> = ({
  navigation,
  route,
}) => {
  const colors = useAppColors();
  const bottomPadding = useScrollBottomPadding();
  const catalog = useAuthStore(s => s.catalog);
  const loadCatalog = useAuthStore(s => s.loadCatalog);
  const [mode, setMode] = useState<'register' | 'resubmit'>(
    route?.params?.mode === 'resubmit' ? 'resubmit' : 'register',
  );
  const [serverError, setServerError] = useState('');
  const [resubmitMsg, setResubmitMsg] = useState('');
  const [resubmitForm, setResubmitForm] = useState({
    official_email: route?.params?.email || '',
    password: '',
    full_name: '',
    designation: 'Assistant Professor',
    department_code: 'FMPE',
    mobile_number: '',
    authorization_details: '',
  });
  const [resubmitLoading, setResubmitLoading] = useState(false);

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

  const onResubmit = async () => {
    setServerError('');
    setResubmitMsg('');
    if (!resubmitForm.official_email || !resubmitForm.password || !resubmitForm.full_name) {
      setServerError('Please enter your official email, current password, and updated faculty details.');
      return;
    }
    setResubmitLoading(true);
    try {
      const res = await authApi.resubmitProfessor(resubmitForm);
      setResubmitMsg(
        res.message || 'Faculty registration resubmitted. Status is now PENDING_ADMIN_APPROVAL.',
      );
    } catch (err) {
      setServerError(normalizeApiError(err).message);
    } finally {
      setResubmitLoading(false);
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <AppHeader
        title={mode === 'register' ? 'Faculty Registration' : 'Resubmit Faculty Application'}
        onBack={() => navigation.goBack()}
      />
      <ScrollView
        contentContainerStyle={{ paddingBottom: bottomPadding }}
        keyboardShouldPersistTaps="handled">
        <ResponsiveContainer size="medium">
          <ResponsiveTabBar
            value={mode}
            onValueChange={v => {
              setServerError('');
              setResubmitMsg('');
              setMode(v as 'register' | 'resubmit');
            }}
            options={[
              { value: 'register', label: 'New Registration' },
              { value: 'resubmit', label: 'Resubmit Rejected' },
            ]}
          />

          {mode === 'register' ? (
            <FormSectionCard
              title="Professor Verification Registration"
              subtitle="Faculty accounts require email verification, Administrator approval, and department/section assignment before accessing student records.">
              <ResponsiveGrid minItemWidth={235}>
                <FormInput control={control} name="full_name" label="Full Name (with Title)" />
                <FormInput
                  control={control}
                  name="official_email"
                  label="Official Email"
                  keyboardType="email-address"
                  autoCapitalize="none"
                />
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
              </ResponsiveGrid>

              <FormInput
                control={control}
                name="authorization_details"
                label="Authorization / Office Order Details"
                multiline
              />

              <ResponsiveGrid minItemWidth={235}>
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
                Register Faculty &amp; Send OTP
              </Button>
            </FormSectionCard>
          ) : (
            <FormSectionCard
              title="Correct & Resubmit Rejected Registration"
              subtitle="Enter your registered official email and password along with updated authorization/office order details.">
              <ResponsiveGrid minItemWidth={235}>
                <TextInput
                  mode="outlined"
                  label="Official Email"
                  value={resubmitForm.official_email}
                  onChangeText={v => setResubmitForm(prev => ({ ...prev, official_email: v }))}
                  autoCapitalize="none"
                  keyboardType="email-address"
                  style={styles.input}
                />
                <TextInput
                  mode="outlined"
                  label="Account Password"
                  secureTextEntry
                  value={resubmitForm.password}
                  onChangeText={v => setResubmitForm(prev => ({ ...prev, password: v }))}
                  style={styles.input}
                />
                <TextInput
                  mode="outlined"
                  label="Full Name (with Title)"
                  value={resubmitForm.full_name}
                  onChangeText={v => setResubmitForm(prev => ({ ...prev, full_name: v }))}
                  style={styles.input}
                />
                <TextInput
                  mode="outlined"
                  label="Designation"
                  value={resubmitForm.designation}
                  onChangeText={v => setResubmitForm(prev => ({ ...prev, designation: v }))}
                  style={styles.input}
                />
                <OptionSelector
                  label="Department"
                  value={resubmitForm.department_code}
                  options={deptOptions}
                  onSelect={v => setResubmitForm(prev => ({ ...prev, department_code: v }))}
                />
                <TextInput
                  mode="outlined"
                  label="Mobile Number"
                  keyboardType="phone-pad"
                  value={resubmitForm.mobile_number}
                  onChangeText={v => setResubmitForm(prev => ({ ...prev, mobile_number: v }))}
                  style={styles.input}
                />
              </ResponsiveGrid>
              <TextInput
                mode="outlined"
                label="Updated Authorization / Office Order Details"
                multiline
                value={resubmitForm.authorization_details}
                onChangeText={v => setResubmitForm(prev => ({ ...prev, authorization_details: v }))}
                style={styles.input}
              />

              {serverError ? <HelperText type="error">{serverError}</HelperText> : null}
              {resubmitMsg ? (
                <Text style={[styles.successMsg, { color: colors.success }]}>{resubmitMsg}</Text>
              ) : null}

              <Button
                mode="contained"
                buttonColor={colors.primary}
                textColor="#FFFFFF"
                loading={resubmitLoading}
                disabled={resubmitLoading}
                onPress={onResubmit}
                style={styles.btn}>
                Resubmit for Admin Approval
              </Button>
            </FormSectionCard>
          )}
        </ResponsiveContainer>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  input: { marginBottom: 6 },
  btn: { marginTop: 10, borderRadius: 10, paddingVertical: 3 },
  successMsg: { fontWeight: '600', marginBottom: 10 },
});
