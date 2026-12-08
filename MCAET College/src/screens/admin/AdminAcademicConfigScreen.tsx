import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, Card, Divider, HelperText, Text, TextInput, useTheme } from 'react-native-paper';
import { AppHeader } from '../../components/AppHeader';
import { adminApi } from '../../services/api';
import { normalizeApiError } from '../../services/apiClient';
import { useAuthStore } from '../../store/authStore';
import { PALETTE } from '../../theme/theme';

export const AdminAcademicConfigScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const theme = useTheme();
  const { catalog, loadCatalog } = useAuthStore();
  const [deptCode, setDeptCode] = useState('');
  const [deptName, setDeptName] = useState('');
  const [deptDesc, setDeptDesc] = useState('');
  const [sessName, setSessName] = useState('2027-28');
  const [sessStart, setSessStart] = useState('2027');
  const [sessEnd, setSessEnd] = useState('2028');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const saveDepartment = async () => {
    setErr('');
    setMsg('');
    try {
      await adminApi.upsertDepartment({
        code: deptCode,
        name: deptName,
        short_description: deptDesc,
        is_active: true,
      });
      await loadCatalog();
      setDeptCode('');
      setDeptName('');
      setDeptDesc('');
      setMsg('Department saved.');
    } catch (e) {
      setErr(normalizeApiError(e).message);
    }
  };

  const saveSession = async () => {
    setErr('');
    setMsg('');
    try {
      await adminApi.upsertSession({
        name: sessName,
        start_year: Number(sessStart),
        end_year: Number(sessEnd),
        is_current: true,
        is_active: true,
      });
      await loadCatalog();
      setMsg('Academic session updated.');
    } catch (e) {
      setErr(normalizeApiError(e).message);
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <AppHeader title="Academic Configuration" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={styles.content}>
        <Card style={[styles.card, { backgroundColor: theme.colors.surface }]}>
          <Card.Content style={{ gap: 8 }}>
            <Text variant="titleMedium" style={{ fontWeight: '700', color: PALETTE.primary }}>
              Departments ({catalog?.departments.length || 0})
            </Text>
            {(catalog?.departments || []).map(d => (
              <Text key={d.code} variant="bodySmall">• {d.code} — {d.name}</Text>
            ))}
            <Divider style={{ marginVertical: 6 }} />
            <TextInput mode="outlined" label="Department Code" value={deptCode} onChangeText={setDeptCode} />
            <TextInput mode="outlined" label="Department Name" value={deptName} onChangeText={setDeptName} />
            <TextInput mode="outlined" label="Description" value={deptDesc} onChangeText={setDeptDesc} />
            <Button mode="contained" buttonColor={PALETTE.primary} onPress={saveDepartment}>
              Save Department
            </Button>
          </Card.Content>
        </Card>

        <Card style={[styles.card, { backgroundColor: theme.colors.surface }]}>
          <Card.Content style={{ gap: 8 }}>
            <Text variant="titleMedium" style={{ fontWeight: '700', color: PALETTE.primary }}>
              Academic Sessions ({catalog?.academic_sessions.length || 0})
            </Text>
            {(catalog?.academic_sessions || []).map(s => (
              <Text key={s.name} variant="bodySmall">• {s.name} {s.is_current ? '(Current)' : ''}</Text>
            ))}
            <Divider style={{ marginVertical: 6 }} />
            <TextInput mode="outlined" label="Session Name (e.g. 2027-28)" value={sessName} onChangeText={setSessName} />
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <TextInput mode="outlined" label="Start Year" value={sessStart} onChangeText={setSessStart} style={{ flex: 1 }} />
              <TextInput mode="outlined" label="End Year" value={sessEnd} onChangeText={setSessEnd} style={{ flex: 1 }} />
            </View>
            {err ? <HelperText type="error">{err}</HelperText> : null}
            {msg ? <Text style={{ color: PALETTE.success }}>{msg}</Text> : null}
            <Button mode="contained" buttonColor={PALETTE.secondary} onPress={saveSession}>
              Set Active Academic Session
            </Button>
          </Card.Content>
        </Card>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: 16, paddingBottom: 32 },
  card: { borderRadius: 14, marginBottom: 14 },
});
