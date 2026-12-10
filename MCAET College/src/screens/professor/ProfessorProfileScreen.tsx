import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, Card, HelperText, Text, TextInput } from 'react-native-paper';
import { AppHeader } from '../../components/AppHeader';
import { ResponsiveContainer, useScrollBottomPadding } from '../../components/ResponsiveLayout';
import { professorApi } from '../../services/api';
import { normalizeApiError } from '../../services/apiClient';
import { CARD_SHADOW, RADII, useAppColors } from '../../theme/theme';

export const ProfessorProfileScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const colors = useAppColors();
  const bottomPadding = useScrollBottomPadding();
  const [prof, setProf] = useState<any>(null);
  const [designation, setDesignation] = useState('');
  const [mobile, setMobile] = useState('');
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  useEffect(() => {
    professorApi
      .getAssignments()
      .then(res => {
        setProf(res.professor);
        setDesignation(res.professor?.designation || '');
        setMobile(res.professor?.mobile_number || '');
      })
      .catch(e => setErr(normalizeApiError(e).message));
  }, []);

  const save = async () => {
    setSaving(true);
    setErr('');
    setMsg('');
    try {
      const updated = await professorApi.updateProfile({ designation, mobile_number: mobile });
      setProf(updated);
      setMsg('Faculty profile updated.');
    } catch (e) {
      setErr(normalizeApiError(e).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <AppHeader title="Faculty Profile" onBack={navigation.canGoBack() ? () => navigation.goBack() : undefined} />
      <ScrollView contentContainerStyle={{ paddingBottom: bottomPadding }} keyboardShouldPersistTaps="handled">
        <ResponsiveContainer size="medium">
          {prof ? (
            <Card style={[styles.card, CARD_SHADOW, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <Card.Content style={styles.cardBody}>
                <Text variant="titleLarge" style={[styles.name, { color: colors.textMain }]}>{prof.full_name}</Text>
                <Text variant="bodySmall" style={{ color: colors.textSecondary }}>
                  Employee ID: {prof.employee_id} • {prof.official_email} • Dept: {prof.department_code}
                </Text>
                <TextInput mode="outlined" label="Designation" value={designation} onChangeText={setDesignation} />
                <TextInput mode="outlined" label="Mobile Number" value={mobile} onChangeText={setMobile} keyboardType="phone-pad" />
                {err ? <HelperText type="error">{err}</HelperText> : null}
                {msg ? <Text style={{ color: colors.success, fontWeight: '600' }}>{msg}</Text> : null}
                <Button mode="contained" buttonColor={colors.primary} textColor="#FFFFFF" loading={saving} onPress={save}>
                  Save Profile
                </Button>
              </Card.Content>
            </Card>
          ) : err ? (
            <HelperText type="error">{err}</HelperText>
          ) : null}
        </ResponsiveContainer>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  card: { borderRadius: RADII.lg, borderWidth: 1 },
  cardBody: { gap: 10 },
  name: { fontWeight: '700' },
});
