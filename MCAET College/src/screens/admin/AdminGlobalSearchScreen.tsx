import React, { useCallback, useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, Chip, HelperText, Text, TextInput } from 'react-native-paper';
import { AppHeader } from '../../components/AppHeader';
import {
  FormSectionCard,
  ResponsiveContainer,
  ResponsiveGrid,
  SubItemCard,
  useScrollBottomPadding,
} from '../../components/ResponsiveLayout';
import { StatusBadge } from '../../components/StatusBadge';
import { systemOpsApi } from '../../services/api';
import { normalizeApiError } from '../../services/apiClient';
import { useT } from '../../store/i18nStore';
import { useAppColors } from '../../theme/theme';

export const AdminGlobalSearchScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const colors = useAppColors();
  const bottomPadding = useScrollBottomPadding();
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
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <AppHeader
        title={t('search.title')}
        onBack={navigation.canGoBack() ? () => navigation.goBack() : undefined}
        rightActionIcon="refresh"
        onRightAction={() => runSearch()}
      />
      <ScrollView contentContainerStyle={{ paddingBottom: bottomPadding }}>
        <ResponsiveContainer size="medium">
          {err ? <HelperText type="error" visible>{err}</HelperText> : null}
          {msg ? <HelperText type="info" visible style={{ color: colors.success }}>{msg}</HelperText> : null}

          <FormSectionCard title="Unified Student & Faculty Search">
            <TextInput mode="outlined" label={t('search.placeholder')} value={q} onChangeText={setQ} style={styles.input} />
            <ResponsiveGrid minItemWidth={210}>
              <TextInput mode="outlined" label="Department Code (e.g. CSE, AE)" value={dept} onChangeText={setDept} />
              <TextInput mode="outlined" label="Programme Code (e.g. BTECH_CSE)" value={prog} onChangeText={setProg} />
              <TextInput mode="outlined" label="Academic Session (e.g. 2026-27)" value={session} onChangeText={setSession} />
              <TextInput mode="outlined" label="Semester (1-8)" keyboardType="numeric" value={semester} onChangeText={setSemester} />
            </ResponsiveGrid>
            <Button mode="contained" buttonColor={colors.primary} textColor="#FFFFFF" loading={searching} onPress={() => runSearch()} style={styles.searchBtn}>
              {t('common.search')}
            </Button>

            <View style={styles.rowGap}>
              <TextInput mode="outlined" label="Save Preset Name" value={filterName} onChangeText={setFilterName} style={styles.presetInput} />
              <Button mode="outlined" onPress={saveCurrentFilter}>{t('common.save')}</Button>
            </View>
          </FormSectionCard>

          <FormSectionCard title={t('search.savedFilters')}>
            {savedFilters.length === 0 ? (
              <Text style={[styles.muted, { color: colors.textSecondary }]}>{t('common.noData')}</Text>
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
              <SubItemCard key={s.id}>
                <View style={styles.rowBetween}>
                  <Text style={[styles.bold, { color: colors.textMain }]}>{s.full_name} ({s.enrollment_number})</Text>
                  <StatusBadge status={s.application_status || 'submitted'} />
                </View>
                <Text style={[styles.meta, { color: colors.textSecondary }]}>
                  {s.department_code} • {s.programme_code} • Sem {s.semester_number} • {s.academic_session}
                </Text>
                <Button mode="text" compact style={styles.inspectBtn} onPress={() => navigation.navigate('AdminStudentDetail', { studentId: s.id })}>
                  Inspect Record
                </Button>
              </SubItemCard>
            ))}
          </FormSectionCard>

          <FormSectionCard title={`Faculty (${faculty.length})`}>
            {faculty.map(f => (
              <SubItemCard key={f.id}>
                <View style={styles.rowBetween}>
                  <Text style={[styles.bold, { color: colors.textMain }]}>{f.full_name} ({f.employee_id})</Text>
                  <StatusBadge status={f.approval_status || 'pending'} />
                </View>
                <Text style={[styles.meta, { color: colors.textSecondary }]}>{f.department_code} • {f.designation}</Text>
              </SubItemCard>
            ))}
          </FormSectionCard>
        </ResponsiveContainer>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  input: { marginBottom: 10 },
  searchBtn: { marginTop: 12, marginBottom: 10 },
  rowGap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' },
  presetInput: { flex: 1, minWidth: 180 },
  chipRow: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
  muted: { textAlign: 'center', marginVertical: 10 },
  rowBetween: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  bold: { fontWeight: '700', flex: 1, minWidth: 160 },
  meta: { fontSize: 12.5, marginTop: 3 },
  inspectBtn: { alignSelf: 'flex-start', marginTop: 2 },
});
