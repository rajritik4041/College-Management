import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Button, Card, HelperText, Text, TextInput, useTheme } from 'react-native-paper';
import { AppHeader } from '../../components/AppHeader';
import { FormInput } from '../../components/FormInput';
import { ResponsiveContainer } from '../../components/ResponsiveLayout';
import { authApi } from '../../services/api';
import { normalizeApiError } from '../../services/apiClient';
import { useAuthStore } from '../../store/authStore';
import { PALETTE } from '../../theme/theme';
import { loginSchema } from '../../validation/schemas';

export const LoginScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const theme = useTheme();
  const setSession = useAuthStore(s => s.setSession);
  const [secure, setSecure] = useState(true);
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

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <AppHeader title="Portal Sign In" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <ResponsiveContainer size="narrow">
          <Card style={[styles.card, { backgroundColor: theme.colors.surface }]}>
            <Card.Content>
              <Text variant="titleLarge" style={{ fontWeight: '700', color: PALETTE.primary }}>
                Welcome Back
              </Text>
              <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant, marginTop: 4, marginBottom: 16 }}>
                Sign in with your registered Student, Faculty, or Administrator credentials. Verified student and faculty accounts require institutional approval before login.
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
                <View style={[styles.alertBox, { backgroundColor: errorCode === 'APPROVAL_PENDING' ? PALETTE.warningSoft : PALETTE.errorSoft }]}>
                  <HelperText type="error" visible style={{ color: errorCode === 'APPROVAL_PENDING' ? PALETTE.warning : PALETTE.error }}>
                    {serverError}
                  </HelperText>
                  {errorCode === 'ACCOUNT_REJECTED' ? (
                    <Button
                      mode="outlined"
                      compact
                      onPress={() => navigation.navigate('ProfessorRegister', { mode: 'resubmit', email: lastEmail })}
                      style={{ marginTop: 4, alignSelf: 'flex-start' }}>
                      Resubmit Rejected Faculty Registration
                    </Button>
                  ) : null}
                </View>
              ) : null}

              <Button
                mode="contained"
                buttonColor={PALETTE.primary}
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

          <Card style={[styles.card, { backgroundColor: theme.colors.surface }]}>
            <Card.Content style={styles.regLinks}>
              <Text variant="labelLarge" style={{ color: theme.colors.onSurface }}>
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
  content: { paddingBottom: 32 },
  card: { borderRadius: 14, marginBottom: 14, borderWidth: 1, borderColor: PALETTE.border },
  alertBox: { borderRadius: 10, padding: 8, marginBottom: 8 },
  submitBtn: { marginTop: 8, borderRadius: 10, paddingVertical: 4 },
  linkRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 },
  regLinks: { gap: 10 },
});
