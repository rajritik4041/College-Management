import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, Card, HelperText, Text, TextInput, useTheme } from 'react-native-paper';
import { AppHeader } from '../../components/AppHeader';
import { authApi } from '../../services/api';
import { normalizeApiError } from '../../services/apiClient';
import { PALETTE } from '../../theme/theme';

export const EmailVerificationScreen: React.FC<{ navigation: any; route: any }> = ({
  navigation,
  route,
}) => {
  const theme = useTheme();
  const [email, setEmail] = useState(route.params?.email || '');
  const [otp, setOtp] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const handleVerify = async () => {
    setError('');
    setMessage('');
    setLoading(true);
    try {
      const res = await authApi.verifyEmail({ email: email.trim(), otp: otp.trim() });
      setMessage(res.message || 'Email verified successfully! You can now sign in.');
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
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <AppHeader title="Email Verification" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={styles.content}>
        <Card style={[styles.card, { backgroundColor: theme.colors.surface }]}>
          <Card.Content>
            <Text variant="titleMedium" style={{ fontWeight: '700', color: PALETTE.primary }}>
              Verify Your Email Address
            </Text>
            <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant, marginTop: 4, marginBottom: 14 }}>
              Enter the 6-digit OTP code sent to your email address.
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
            {message ? <Text style={{ color: PALETTE.success, marginBottom: 10 }}>{message}</Text> : null}

            <Button mode="contained" buttonColor={PALETTE.primary} loading={loading} onPress={handleVerify} style={styles.btn}>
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
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: 16 },
  card: { borderRadius: 14 },
  input: { marginBottom: 10 },
  btn: { marginTop: 8, borderRadius: 10 },
});
