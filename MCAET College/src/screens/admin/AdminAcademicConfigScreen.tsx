import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, Chip, Divider, HelperText, Text, TextInput } from 'react-native-paper';
import { AppHeader } from '../../components/AppHeader';
import {
  FormSectionCard,
  ResponsiveContainer,
  ResponsiveGrid,
  SubItemCard,
  useScrollBottomPadding,
} from '../../components/ResponsiveLayout';
import { adminApi } from '../../services/api';
import { normalizeApiError } from '../../services/apiClient';
import { useAuthStore } from '../../store/authStore';
import { useAppColors } from '../../theme/theme';

export const AdminAcademicConfigScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const colors = useAppColors();
  const bottomPadding = useScrollBottomPadding();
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
    if (deptCode.trim().length < 2 || deptName.trim().length < 2) {
      setErr('Department code and full name are required.');
      return;
    }
    try {
      await adminApi.upsertDepartment({
        code: deptCode.trim().toUpperCase(),
        name: deptName.trim(),
        short_description: deptDesc.trim(),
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
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <AppHeader
        title="Departments, Programmes & Sessions"
        onBack={navigation.canGoBack() ? () => navigation.goBack() : undefined}
      />
      <ScrollView contentContainerStyle={{ paddingBottom: bottomPadding }} keyboardShouldPersistTaps="handled">
        <ResponsiveContainer size="wide">
          <ResponsiveGrid columns={2} minItemWidth={280}>
            <FormSectionCard title={`Department Management (${catalog?.departments?.length || 0})`}>
              <View style={styles.listGap}>
                {(catalog?.departments || []).map(d => (
                  <SubItemCard key={d.code} style={styles.compactCard}>
                    <Text variant="labelLarge" style={{ fontWeight: '700', color: colors.primary }}>
                      {d.code} — {d.name}
                    </Text>
                    {d.short_description ? (
                      <Text variant="bodySmall" style={{ color: colors.textSecondary, marginTop: 2 }}>
                        {d.short_description}
                      </Text>
                    ) : null}
                  </SubItemCard>
                ))}
              </View>
              <Divider style={styles.divider} />
              <View style={styles.formGap}>
                <TextInput mode="outlined" label="Department Code" value={deptCode} onChangeText={setDeptCode} />
                <TextInput mode="outlined" label="Department Name" value={deptName} onChangeText={setDeptName} />
                <TextInput mode="outlined" label="Description" value={deptDesc} onChangeText={setDeptDesc} />
                <Button mode="contained" buttonColor={colors.primary} textColor="#FFFFFF" onPress={saveDepartment}>
                  Save Department
                </Button>
              </View>
            </FormSectionCard>

            <View>
              <FormSectionCard title={`Academic Sessions (${catalog?.academic_sessions?.length || 0})`}>
                <View style={styles.chipWrap}>
                  {(catalog?.academic_sessions || []).map(s => (
                    <Chip key={s.name} icon={s.is_current ? 'check-circle' : 'calendar'}>
                      {s.name} {s.is_current ? '(Current)' : ''}
                    </Chip>
                  ))}
                </View>
                <Divider style={styles.divider} />
                <View style={styles.formGap}>
                  <TextInput mode="outlined" label="Session Name (e.g. 2027-28)" value={sessName} onChangeText={setSessName} />
                  <ResponsiveGrid columns={2} minItemWidth={140}>
                    <TextInput mode="outlined" label="Start Year" value={sessStart} onChangeText={setSessStart} keyboardType="numeric" />
                    <TextInput mode="outlined" label="End Year" value={sessEnd} onChangeText={setSessEnd} keyboardType="numeric" />
                  </ResponsiveGrid>
                  {err ? <HelperText type="error">{err}</HelperText> : null}
                  {msg ? <Text style={[styles.msg, { color: colors.success }]}>{msg}</Text> : null}
                  <Button mode="contained" buttonColor={colors.secondary} textColor="#FFFFFF" onPress={saveSession}>
                    Set Active Academic Session
                  </Button>
                </View>
              </FormSectionCard>

              <FormSectionCard title={`Programme Catalogue (${catalog?.programmes?.length || 0})`}>
                {(catalog?.programmes || []).length === 0 ? (
                  <Text variant="bodySmall" style={{ color: colors.textSecondary }}>
                    No programmes configured yet.
                  </Text>
                ) : (
                  (catalog?.programmes || []).map(p => (
                    <SubItemCard key={p.code} style={styles.compactCard}>
                      <View style={styles.rowBetween}>
                        <Text variant="labelLarge" style={[styles.progTitle, { color: colors.textMain }]}>
                          {p.name}
                        </Text>
                        <Chip compact>{p.degree_type}</Chip>
                      </View>
                      <Text variant="bodySmall" style={{ color: colors.textSecondary, marginTop: 2 }}>
                        Code: {p.code} • Dept: {p.department_code} • {p.level === 'PHD' ? 'Research Mode' : `${p.total_semesters} Semesters`}
                      </Text>
                    </SubItemCard>
                  ))
                )}
              </FormSectionCard>
            </View>
          </ResponsiveGrid>
        </ResponsiveContainer>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  listGap: { gap: 4 },
  compactCard: { marginBottom: 6, padding: 10 },
  divider: { marginVertical: 10 },
  formGap: { gap: 10 },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  msg: { fontWeight: '600' },
  rowBetween: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  progTitle: { fontWeight: '700', flex: 1, minWidth: 150 },
});
