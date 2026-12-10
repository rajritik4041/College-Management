import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, Card, HelperText, Text, TextInput } from 'react-native-paper';
import { AppHeader } from '../../components/AppHeader';
import { ResponsiveContainer, useScrollBottomPadding } from '../../components/ResponsiveLayout';
import { authApi } from '../../services/api';
import { normalizeApiError } from '../../services/apiClient';
import { CARD_SHADOW, RADII, useAppColors } from '../../theme/theme';

export const ForgotPasswordScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const colors = useAppColors();
  const bottomPadding = useScrollBottomPadding();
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
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <AppHeader title="Reset Password" onBack={navigation.canGoBack() ? () => navigation.goBack() : undefined} />
      <ScrollView contentContainerStyle={{ paddingBottom: bottomPadding }} keyboardShouldPersistTaps="handled">
        <ResponsiveContainer size="narrow">
          <Card style={[styles.card, CARD_SHADOW, { backgroundColor: colors.card, borderColor: colors.border }]}>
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
              {msg ? <Text style={[styles.msg, { color: colors.success }]}>{msg}</Text> : null}

              <Button
                mode="contained"
                buttonColor={colors.primary}
                textColor="#FFFFFF"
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
        </ResponsiveContainer>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  card: { borderRadius: RADII.lg, borderWidth: 1 },
  input: { marginBottom: 10 },
  msg: { marginBottom: 10, fontWeight: '600' },
  btn: { marginTop: 8, borderRadius: 10 },
});
