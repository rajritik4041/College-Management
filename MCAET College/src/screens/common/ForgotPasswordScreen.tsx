import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, Card, HelperText, Text, TextInput, useTheme } from 'react-native-paper';
import { AppHeader } from '../../components/AppHeader';
import { authApi } from '../../services/api';
import { normalizeApiError } from '../../services/apiClient';
import { PALETTE } from '../../theme/theme';

export const ForgotPasswordScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const theme = useTheme();
  const [step, setStep] = useState<'request' | 'reset'>('request');
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const sendOtp = async () => {
    setErr('');
    setMsg('');
    setLoading(true);
    try {
      const res = await authApi.forgotPassword(email.trim());
      setMsg(res.message);
      setStep('reset');
    } catch (e) {
      setErr(normalizeApiError(e).message);
    } finally {
      setLoading(false);
    }
  };

  const resetPwd = async () => {
    setErr('');
    setMsg('');
    setLoading(true);
    try {
      const res = await authApi.resetPassword({
        email: email.trim(),
        otp: otp.trim(),
        new_password: newPassword,
        confirm_password: confirmPassword,
      });
      setMsg(res.message);
    } catch (e) {
      setErr(normalizeApiError(e).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <AppHeader title="Reset Password" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={styles.content}>
        <Card style={[styles.card, { backgroundColor: theme.colors.surface }]}>
          <Card.Content>
            <TextInput
              mode="outlined"
              label="Registered Email"
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              style={styles.input}
            />
            {step === 'reset' && (
              <>
                <TextInput mode="outlined" label="6-Digit Reset OTP" value={otp} onChangeText={setOtp} keyboardType="number-pad" style={styles.input} />
                <TextInput mode="outlined" label="New Password" value={newPassword} onChangeText={setNewPassword} secureTextEntry style={styles.input} />
                <TextInput mode="outlined" label="Confirm New Password" value={confirmPassword} onChangeText={setConfirmPassword} secureTextEntry style={styles.input} />
              </>
            )}
            {err ? <HelperText type="error">{err}</HelperText> : null}
            {msg ? <Text style={{ color: PALETTE.success, marginBottom: 10 }}>{msg}</Text> : null}

            <Button
              mode="contained"
              buttonColor={PALETTE.primary}
              loading={loading}
              onPress={step === 'request' ? sendOtp : resetPwd}
              style={styles.btn}>
              {step === 'request' ? 'Send Reset OTP' : 'Reset Password'}
            </Button>
            {step === 'reset' && (
              <Button mode="text" onPress={() => navigation.navigate('Login')} style={styles.btn}>
                Back to Sign In
              </Button>
            )}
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
