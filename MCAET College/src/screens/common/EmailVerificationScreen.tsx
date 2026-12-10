import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, Card, HelperText, Text, TextInput } from 'react-native-paper';
import { AppHeader } from '../../components/AppHeader';
import { ResponsiveContainer, useScrollBottomPadding } from '../../components/ResponsiveLayout';
import { authApi } from '../../services/api';
import { normalizeApiError } from '../../services/apiClient';
import { CARD_SHADOW, RADII, useAppColors } from '../../theme/theme';

export const EmailVerificationScreen: React.FC<{ navigation: any; route: any }> = ({
  navigation,
  route,
}) => {
  const colors = useAppColors();
  const bottomPadding = useScrollBottomPadding();
  const [email, setEmail] = useState(route.params?.email || '');
  const [otp, setOtp] = useState('');
  const [loading, setLoading] = useState(false);
  const [verifiedDone, setVerifiedDone] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const handleVerify = async () => {
    setError('');
    setMessage('');
    setLoading(true);
    try {
      const res = await authApi.verifyEmail({ email: email.trim(), otp: otp.trim() });
      setVerifiedDone(true);
      setMessage(
        res.message ||
          'Email verified successfully! Your status is now PENDING_ADMIN_APPROVAL. Sign in will be enabled after institutional approval.',
      );
    } catch (err) {
      setError(normalizeApiError(err).message);
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    setError('');
    setMessage('');
    try {
      const res = await authApi.resendVerification(email.trim());
      setMessage(res.message);
    } catch (err) {
      setError(normalizeApiError(err).message);
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <AppHeader title="Email Verification" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={{ paddingBottom: bottomPadding }} keyboardShouldPersistTaps="handled">
        <ResponsiveContainer size="narrow">
          <Card style={[styles.card, CARD_SHADOW, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Card.Content>
              <Text variant="titleMedium" style={[styles.title, { color: colors.primary }]}>
                Verify Your Email Address
              </Text>
              <Text variant="bodySmall" style={[styles.subtitle, { color: colors.textSecondary }]}>
                Step 1 of 2: Enter the 6-digit OTP sent to your email. Step 2: Admin / authorized Faculty approves your registration before portal login.
              </Text>
              <TextInput
                mode="outlined"
                label="Email Address"
                value={email}
                onChangeText={setEmail}
                autoCapitalize="none"
                keyboardType="email-address"
                style={styles.input}
              />
              <TextInput
                mode="outlined"
                label="6-Digit OTP"
                value={otp}
                onChangeText={setOtp}
                keyboardType="number-pad"
                maxLength={6}
                style={styles.input}
              />
              {error ? <HelperText type="error">{error}</HelperText> : null}
              {message ? (
                <View style={[styles.infoBox, { backgroundColor: verifiedDone ? colors.successSoft : colors.infoSoft }]}>
                  <Text style={[styles.infoText, { color: verifiedDone ? colors.success : colors.primary }]}>
                    {message}
                  </Text>
                </View>
              ) : null}

              <Button mode="contained" buttonColor={colors.primary} textColor="#FFFFFF" loading={loading} onPress={handleVerify} style={styles.btn}>
                Verify Email
              </Button>
              <Button mode="text" onPress={handleResend} style={styles.btn}>
                Resend Verification Code
              </Button>
              <Button mode="outlined" onPress={() => navigation.navigate('Login')} style={styles.btn}>
                Proceed to Sign In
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
  card: { borderRadius: RADII.lg, borderWidth: 1 },
  title: { fontWeight: '700' },
  subtitle: { marginTop: 4, marginBottom: 14, lineHeight: 19 },
  input: { marginBottom: 10 },
  infoBox: { borderRadius: 10, padding: 12, marginBottom: 10 },
  infoText: { fontWeight: '600', lineHeight: 19 },
  btn: { marginTop: 8, borderRadius: 10 },
});
