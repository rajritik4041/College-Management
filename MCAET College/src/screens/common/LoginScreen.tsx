import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, Card, HelperText, Text, TextInput } from 'react-native-paper';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { AppHeader } from '../../components/AppHeader';
import { FormInput } from '../../components/FormInput';
import { ResponsiveContainer, ResponsiveTabBar, useScrollBottomPadding } from '../../components/ResponsiveLayout';
import { authApi } from '../../services/api';
import { normalizeApiError } from '../../services/apiClient';
import { useAuthStore } from '../../store/authStore';
import { CARD_SHADOW, RADII, useAppColors } from '../../theme/theme';
import { loginSchema } from '../../validation/schemas';

export const LoginScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const colors = useAppColors();
  const bottomPadding = useScrollBottomPadding();
  const setSession = useAuthStore(s => s.setSession);
  const [secure, setSecure] = useState(true);
  const [roleHint, setRoleHint] = useState<'student' | 'professor' | 'admin'>('student');
  const [serverError, setServerError] = useState('');
  const [errorCode, setErrorCode] = useState('');
  const [lastEmail, setLastEmail] = useState('');

  const {
    control,
    handleSubmit,
    formState: { isSubmitting },
  } = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const onSubmit = async (values: { email: string; password: string }) => {
    setServerError('');
    setErrorCode('');
    setLastEmail(values.email);
    try {
      const data = await authApi.login(values);
      await setSession(data.access_token, data.refresh_token, data.user);
    } catch (err) {
      const normalized = normalizeApiError(err);
      setServerError(normalized.message);
      setErrorCode(normalized.code || '');
      if (normalized.code === 'EMAIL_NOT_VERIFIED') {
        navigation.navigate('EmailVerification', { email: values.email });
      }
    }
  };

  const isPendingCode = errorCode === 'APPROVAL_PENDING' || errorCode === 'PENDING_ADMIN_APPROVAL';

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <AppHeader title="Portal Sign In" onBack={navigation.canGoBack() ? () => navigation.goBack() : undefined} />
      <ScrollView
        contentContainerStyle={{ paddingBottom: bottomPadding }}
        keyboardShouldPersistTaps="handled">
        <ResponsiveContainer size="narrow">
          <Card style={[styles.card, CARD_SHADOW, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Card.Content style={styles.cardContent}>
              <Text variant="titleLarge" style={[styles.heading, { color: colors.primary }]}>
                Welcome Back
              </Text>
              <ResponsiveTabBar
                value={roleHint}
                onValueChange={v => setRoleHint(v as 'student' | 'professor' | 'admin')}
                options={[
                  { value: 'student', label: 'Student' },
                  { value: 'professor', label: 'Faculty' },
                  { value: 'admin', label: 'Admin' },
                ]}
                style={styles.tabBar}
              />
              <Text variant="bodySmall" style={[styles.roleHint, { color: colors.textSecondary }]}>
                {roleHint === 'admin'
                  ? 'Administrator Sign In: Enter your configured Institutional Admin email and password below to open the Admin Control Center.'
                  : roleHint === 'professor'
                  ? 'Faculty Sign In: Enter your verified Official Email and password (requires Admin approval before first sign-in).'
                  : 'Student Sign In: Enter your registered email and password. Verified accounts require Faculty or Admin approval.'}
              </Text>

              <FormInput
                control={control}
                name="email"
                label="Email Address"
                keyboardType="email-address"
                autoCapitalize="none"
              />
              <FormInput
                control={control}
                name="password"
                label="Password"
                secureTextEntry={secure}
                right={
                  <TextInput.Icon
                    icon={secure ? 'eye' : 'eye-off'}
                    onPress={() => setSecure(prev => !prev)}
                  />
                }
              />

              {serverError ? (
                <View
                  style={[
                    styles.alertBox,
                    { backgroundColor: isPendingCode ? colors.warningSoft : colors.errorSoft },
                  ]}>
                  <HelperText
                    type="error"
                    visible
                    style={{ color: isPendingCode ? colors.warning : colors.error }}>
                    {serverError}
                  </HelperText>
                  {errorCode === 'ACCOUNT_REJECTED' ? (
                    <Button
                      mode="outlined"
                      compact
                      onPress={() => navigation.navigate('ProfessorRegister', { mode: 'resubmit', email: lastEmail })}
                      style={styles.resubmitBtn}>
                      Resubmit Rejected Faculty Registration
                    </Button>
                  ) : null}
                </View>
              ) : null}

              <Button
                mode="contained"
                buttonColor={colors.primary}
                textColor="#FFFFFF"
                loading={isSubmitting}
                disabled={isSubmitting}
                onPress={() => handleSubmit(onSubmit)()}
                style={styles.submitBtn}>
                Sign In
              </Button>

              <View style={styles.linkRow}>
                <Button mode="text" compact onPress={() => navigation.navigate('ForgotPassword')}>
                  Forgot Password?
                </Button>
                <Button mode="text" compact onPress={() => navigation.navigate('EmailVerification', {})}>
                  Verify Email
                </Button>
              </View>
            </Card.Content>
          </Card>

          <Card style={[styles.card, CARD_SHADOW, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Card.Content style={styles.regLinks}>
              <Text variant="labelLarge" style={{ color: colors.textMain }}>
                Don&apos;t have an account?
              </Text>
              <Button mode="outlined" onPress={() => navigation.navigate('StudentRegister')}>
                Register as Student
              </Button>
              <Button mode="outlined" onPress={() => navigation.navigate('ProfessorRegister')}>
                Register as Faculty / Professor
              </Button>
            </Card.Content>
          </Card>
        </ResponsiveContainer>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  card: { borderRadius: RADII.lg, marginBottom: 14, borderWidth: 1 },
  cardContent: { gap: 4 },
  heading: { fontWeight: '700' },
  tabBar: { marginTop: 10, marginBottom: 8 },
  roleHint: { marginBottom: 12, lineHeight: 19 },
  alertBox: { borderRadius: 10, padding: 8, marginBottom: 8 },
  resubmitBtn: { marginTop: 4, alignSelf: 'flex-start' },
  submitBtn: { marginTop: 8, borderRadius: 10, paddingVertical: 3 },
  linkRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 8, marginTop: 8 },
  regLinks: { gap: 10 },
});
