import React, { useCallback, useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, Chip, HelperText, Text, TextInput, useTheme } from 'react-native-paper';
import { AppHeader } from '../../components/AppHeader';
import { FormSectionCard, ResponsiveContainer } from '../../components/ResponsiveLayout';
import { StatusBadge } from '../../components/StatusBadge';
import { systemOpsApi } from '../../services/api';
import { normalizeApiError } from '../../services/apiClient';
import { useT } from '../../store/i18nStore';
import { PALETTE } from '../../theme/theme';

export const AdminGlobalSearchScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const theme = useTheme();
  const { t, tErr } = useT();

  const [q, setQ] = useState('');
  const [dept, setDept] = useState('');
  const [prog, setProg] = useState('');
  const [session, setSession] = useState('');
  const [semester, setSemester] = useState('');

  const [students, setStudents] = useState<any[]>([]);
  const [faculty, setFaculty] = useState<any[]>([]);
  const [savedFilters, setSavedFilters] = useState<any[]>([]);
  const [filterName, setFilterName] = useState('');

  const [searching, setSearching] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const loadFilters = useCallback(async () => {
    try {
      const list = await systemOpsApi.listSavedFilters();
      setSavedFilters(list || []);
    } catch {
      setSavedFilters([]);
    }
  }, []);

  const runSearch = useCallback(
    async (overrides?: { q?: string; dept?: string; prog?: string; session?: string; semester?: string }) => {
      setSearching(true);
      setErr('');
      try {
        const res = await systemOpsApi.globalSearch({
          q: (overrides?.q ?? q).trim() || undefined,
          department_code: (overrides?.dept ?? dept).trim().toUpperCase() || undefined,
          programme_code: (overrides?.prog ?? prog).trim().toUpperCase() || undefined,
          academic_session: (overrides?.session ?? session).trim() || undefined,
          semester_number: (overrides?.semester ?? semester).trim()
            ? Number(overrides?.semester ?? semester)
            : undefined,
        });
        setStudents(res.students || []);
        setFaculty(res.faculty || []);
      } catch (e) {
        setErr(tErr(normalizeApiError(e).message));
      } finally {
        setSearching(false);
      }
    },
    [dept, prog, q, semester, session, tErr],
  );

  useEffect(() => {
    loadFilters();
    runSearch();
  }, [loadFilters, runSearch]);

  const saveCurrentFilter = async () => {
    if (filterName.trim().length < 2) {
      setErr('Enter a name for the saved filter preset.');
      return;
    }
    setErr('');
    setMsg('');
    try {
      await systemOpsApi.createSavedFilter({
        name: filterName.trim(),
        report_scope: 'students',
        filters: { q, department_code: dept, programme_code: prog, academic_session: session, semester },
      });
      setFilterName('');
      setMsg('Saved report filter preset.');
      await loadFilters();
    } catch (e) {
      setErr(tErr(normalizeApiError(e).message));
    }
  };

  const applySavedFilter = (f: any) => {
    const flt = f.filters || {};
    setQ(flt.q || '');
    setDept(flt.department_code || '');
    setProg(flt.programme_code || '');
    setSession(flt.academic_session || '');
    setSemester(flt.semester || '');
    runSearch({
      q: flt.q || '',
      dept: flt.department_code || '',
      prog: flt.programme_code || '',
      session: flt.academic_session || '',
      semester: flt.semester || '',
    });
  };

  const deleteSavedFilter = async (id: string) => {
    try {
      await systemOpsApi.deleteSavedFilter(id);
      await loadFilters();
    } catch (e) {
      setErr(tErr(normalizeApiError(e).message));
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <AppHeader title={t('search.title')} onBack={navigation.canGoBack() ? () => navigation.goBack() : undefined} rightActionIcon="refresh" onRightAction={() => runSearch()} />
      <ScrollView contentContainerStyle={styles.scroll}>
        <ResponsiveContainer size="medium">
          {err ? <HelperText type="error" visible>{err}</HelperText> : null}
          {msg ? <HelperText type="info" visible style={{ color: PALETTE.success }}>{msg}</HelperText> : null}

          <FormSectionCard title="Unified Student & Faculty Search">
            <TextInput mode="outlined" label={t('search.placeholder')} value={q} onChangeText={setQ} style={styles.input} />
            <TextInput mode="outlined" label="Department Code (e.g. CSE, AE)" value={dept} onChangeText={setDept} style={styles.input} />
            <TextInput mode="outlined" label="Programme Code (e.g. BTECH_CSE)" value={prog} onChangeText={setProg} style={styles.input} />
            <TextInput mode="outlined" label="Academic Session (e.g. 2026-27)" value={session} onChangeText={setSession} style={styles.input} />
            <TextInput mode="outlined" label="Semester (1-8)" keyboardType="numeric" value={semester} onChangeText={setSemester} style={styles.input} />
            <Button mode="contained" loading={searching} onPress={() => runSearch()} style={{ marginBottom: 10 }}>
              {t('common.search')}
            </Button>

            <View style={styles.rowGap}>
              <TextInput mode="outlined" label="Save Preset Name" value={filterName} onChangeText={setFilterName} style={{ flex: 1 }} />
              <Button mode="outlined" onPress={saveCurrentFilter}>{t('common.save')}</Button>
            </View>
          </FormSectionCard>

          <FormSectionCard title={t('search.savedFilters')}>
            {savedFilters.length === 0 ? (
              <Text style={styles.muted}>{t('common.noData')}</Text>
            ) : (
              <View style={styles.chipRow}>
                {savedFilters.map(f => (
                  <Chip key={f.id} onPress={() => applySavedFilter(f)} onClose={() => deleteSavedFilter(f.id)}>
                    {f.name}
                  </Chip>
                ))}
              </View>
            )}
          </FormSectionCard>

          <FormSectionCard title={`Students (${students.length})`}>
            {students.map(s => (
              <View key={s.id} style={styles.itemCard}>
                <View style={styles.rowBetween}>
                  <Text style={styles.bold}>{s.full_name} ({s.enrollment_number})</Text>
                  <StatusBadge status={s.application_status || 'submitted'} />
                </View>
                <Text style={styles.meta}>{s.department_code} • {s.programme_code} • Sem {s.semester_number} • {s.academic_session}</Text>
                <Button mode="text" compact onPress={() => navigation.navigate('AdminStudentDetail', { studentId: s.id })}>
                  Inspect Record
                </Button>
              </View>
            ))}
          </FormSectionCard>

          <FormSectionCard title={`Faculty (${faculty.length})`}>
            {faculty.map(f => (
              <View key={f.id} style={styles.itemCard}>
                <View style={styles.rowBetween}>
                  <Text style={styles.bold}>{f.full_name} ({f.employee_id})</Text>
                  <StatusBadge status={f.approval_status || 'pending'} />
                </View>
                <Text style={styles.meta}>{f.department_code} • {f.designation}</Text>
              </View>
            ))}
          </FormSectionCard>
        </ResponsiveContainer>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { padding: 16, paddingBottom: 32 },
  input: { marginBottom: 8 },
  rowGap: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  chipRow: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
  muted: { color: PALETTE.textSecondary, textAlign: 'center', marginVertical: 10 },
  itemCard: { backgroundColor: '#F8FAFC', borderRadius: 10, padding: 12, marginBottom: 8, borderWidth: 1, borderColor: '#E2E8F0' },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  bold: { fontWeight: '700', flex: 1 },
  meta: { color: PALETTE.textSecondary, fontSize: 12.5, marginTop: 3 },
});
