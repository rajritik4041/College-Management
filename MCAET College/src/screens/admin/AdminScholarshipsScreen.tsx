import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { Button, Chip, HelperText, Text, TextInput } from 'react-native-paper';
import { AppHeader } from '../../components/AppHeader';
import { OptionSelector } from '../../components/OptionSelector';
import {
  FormSectionCard,
  ResponsiveContainer,
  ResponsiveGrid,
  SubItemCard,
  useScrollBottomPadding,
} from '../../components/ResponsiveLayout';
import { StatusBadge } from '../../components/StatusBadge';
import { scholarshipApi } from '../../services/api';
import { normalizeApiError } from '../../services/apiClient';
import { useT } from '../../store/i18nStore';
import { useAppColors } from '../../theme/theme';
import type { ScholarshipItem } from '../../types';

const STATUS_OPTS = [
  { label: 'Published', value: 'Published' },
  { label: 'Draft', value: 'Draft' },
  { label: 'Closed', value: 'Closed' },
];

export const AdminScholarshipsScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const colors = useAppColors();
  const bottomPadding = useScrollBottomPadding();
  const { t, tErr } = useT();
  const [scholarships, setScholarships] = useState<ScholarshipItem[]>([]);
  const [applications, setApplications] = useState<any[]>([]);

  const [title, setTitle] = useState('');
  const [provider, setProvider] = useState('Government of Uttar Pradesh');
  const [desc, setDesc] = useState('');
  const [criteria, setCriteria] = useState('');
  const [reqDocs, setReqDocs] = useState('Income Certificate, Fee Receipt');
  const [openDate, setOpenDate] = useState('2026-01-01');
  const [closeDate, setCloseDate] = useState('2027-03-31');
  const [minCgpa, setMinCgpa] = useState('7.0');
  const [statusVal, setStatusVal] = useState('Published');

  const [remarksMap, setRemarksMap] = useState<Record<string, string>>({});
  const [refreshing, setRefreshing] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const loadData = useCallback(async () => {
    setErr('');
    try {
      const [sch, apps] = await Promise.all([scholarshipApi.listScholarships(), scholarshipApi.listApplications()]);
      setScholarships(sch || []);
      setApplications(apps || []);
    } catch (e) {
      setErr(tErr(normalizeApiError(e).message));
    } finally {
      setRefreshing(false);
    }
  }, [tErr]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const createScholarship = async () => {
    if (!title.trim() || desc.trim().length < 5 || criteria.trim().length < 5) {
      setErr('Please enter scholarship title, description, and eligibility criteria.');
      return;
    }
    setErr('');
    setMsg('');
    try {
      await scholarshipApi.createScholarship({
        title: title.trim(),
        provider: provider.trim(),
        description: desc.trim(),
        eligibility_criteria: criteria.trim(),
        required_documents: reqDocs.split(',').map(s => s.trim()).filter(Boolean),
        opening_date: openDate.trim(),
        closing_date: closeDate.trim(),
        min_cgpa: Number(minCgpa) || 0,
        status: statusVal,
      });
      setMsg('Scholarship saved.');
      setTitle('');
      setDesc('');
      setCriteria('');
      await loadData();
    } catch (e) {
      setErr(tErr(normalizeApiError(e).message));
    }
  };

  const reviewApp = async (appId: string, decision: 'Approved' | 'Rejected') => {
    setErr('');
    setMsg('');
    try {
      await scholarshipApi.reviewApplication(appId, { decision, remarks: remarksMap[appId] || (decision === 'Approved' ? 'Verified manually' : '') });
      setMsg(`Application ${decision}.`);
      await loadData();
    } catch (e) {
      setErr(tErr(normalizeApiError(e).message));
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <AppHeader
        title={t('sch.title')}
        onBack={navigation.canGoBack() ? () => navigation.goBack() : undefined}
        rightActionIcon="refresh"
        onRightAction={loadData}
      />
      <ScrollView
        contentContainerStyle={{ paddingBottom: bottomPadding }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadData(); }} />}>
        <ResponsiveContainer size="medium">
          {err ? <HelperText type="error" visible>{err}</HelperText> : null}
          {msg ? <HelperText type="info" visible style={{ color: colors.success }}>{msg}</HelperText> : null}

          <FormSectionCard title={t('sch.create')}>
            <ResponsiveGrid minItemWidth={225}>
              <TextInput mode="outlined" label="Scholarship Title" value={title} onChangeText={setTitle} />
              <TextInput mode="outlined" label="Provider / Scheme" value={provider} onChangeText={setProvider} />
              <TextInput mode="outlined" label="Eligibility Criteria" value={criteria} onChangeText={setCriteria} />
              <TextInput mode="outlined" label="Required Documents (comma separated)" value={reqDocs} onChangeText={setReqDocs} />
              <TextInput mode="outlined" label="Opening Date (YYYY-MM-DD)" value={openDate} onChangeText={setOpenDate} />
              <TextInput mode="outlined" label="Closing Date (YYYY-MM-DD)" value={closeDate} onChangeText={setCloseDate} />
              <TextInput mode="outlined" label="Minimum CGPA" keyboardType="numeric" value={minCgpa} onChangeText={setMinCgpa} />
              <OptionSelector label="Status" value={statusVal} options={STATUS_OPTS} onSelect={setStatusVal} />
            </ResponsiveGrid>
            <TextInput mode="outlined" label="Description" value={desc} onChangeText={setDesc} multiline numberOfLines={2} style={styles.descInput} />
            <Button mode="contained" buttonColor={colors.primary} textColor="#FFFFFF" onPress={createScholarship} style={styles.submitBtn}>
              {t('sch.create')}
            </Button>
          </FormSectionCard>

          <FormSectionCard title={`Published & Draft Scholarships (${scholarships.length})`}>
            {scholarships.map(s => (
              <SubItemCard key={s.id}>
                <View style={styles.rowBetween}>
                  <Text style={[styles.bold, { color: colors.textMain }]}>{s.title}</Text>
                  <Chip compact>{s.status}</Chip>
                </View>
                <Text style={[styles.meta, { color: colors.textSecondary }]}>{s.provider} • Closes: {s.closing_date}</Text>
              </SubItemCard>
            ))}
          </FormSectionCard>

          <FormSectionCard title={`Scholarship Applications (${applications.length})`}>
            {applications.length === 0 ? (
              <Text style={[styles.muted, { color: colors.textSecondary }]}>{t('common.noData')}</Text>
            ) : (
              applications.map(a => (
                <SubItemCard key={a.id}>
                  <View style={styles.rowBetween}>
                    <Text style={[styles.bold, { color: colors.textMain }]}>{a.student_name || a.enrollment_number} — {a.scholarship_title || ''}</Text>
                    <StatusBadge status={a.status} />
                  </View>
                  {a.declared_family_income != null ? <Text style={[styles.meta, { color: colors.textSecondary }]}>Declared Income: Rs {a.declared_family_income}</Text> : null}
                  {a.statement ? <Text style={[styles.meta, { color: colors.textSecondary }]}>Statement: {a.statement}</Text> : null}
                  <TextInput mode="outlined" label={t('common.remarks')} value={remarksMap[a.id] || ''} onChangeText={v => setRemarksMap(p => ({ ...p, [a.id]: v }))} style={styles.remarksInput} />
                  <View style={styles.rowGap}>
                    <Button mode="contained" buttonColor={colors.success} textColor="#FFFFFF" onPress={() => reviewApp(a.id, 'Approved')}>{t('common.approve')}</Button>
                    <Button mode="outlined" textColor={colors.error} onPress={() => reviewApp(a.id, 'Rejected')}>{t('common.reject')}</Button>
                  </View>
                </SubItemCard>
              ))
            )}
          </FormSectionCard>
        </ResponsiveContainer>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  descInput: { marginTop: 10 },
  submitBtn: { marginTop: 10 },
  remarksInput: { marginTop: 8 },
  muted: { textAlign: 'center', marginVertical: 10 },
  rowBetween: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  bold: { fontWeight: '700', flex: 1, minWidth: 160 },
  meta: { fontSize: 12.5, marginTop: 3 },
  rowGap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
});
