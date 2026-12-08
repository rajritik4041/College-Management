import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, Card, HelperText, Text, TextInput, useTheme } from 'react-native-paper';
import { AppHeader } from '../../components/AppHeader';
import { professorApi } from '../../services/api';
import { normalizeApiError } from '../../services/apiClient';
import { PALETTE } from '../../theme/theme';

export const ProfessorProfileScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const theme = useTheme();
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
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <AppHeader title="Faculty Profile" onBack={navigation.canGoBack() ? () => navigation.goBack() : undefined} />
      <ScrollView contentContainerStyle={styles.content}>
        {prof && (
          <Card style={[styles.card, { backgroundColor: theme.colors.surface }]}>
            <Card.Content style={{ gap: 10 }}>
              <Text variant="titleLarge" style={{ fontWeight: '700' }}>{prof.full_name}</Text>
              <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
                Employee ID: {prof.employee_id} • {prof.official_email} • Dept: {prof.department_code}
              </Text>
              <TextInput mode="outlined" label="Designation" value={designation} onChangeText={setDesignation} />
              <TextInput mode="outlined" label="Mobile Number" value={mobile} onChangeText={setMobile} />
              {err ? <HelperText type="error">{err}</HelperText> : null}
              {msg ? <Text style={{ color: PALETTE.success }}>{msg}</Text> : null}
              <Button mode="contained" buttonColor={PALETTE.primary} loading={saving} onPress={save}>
                Save Profile
              </Button>
            </Card.Content>
          </Card>
        )}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: 16 },
  card: { borderRadius: 14 },
});
