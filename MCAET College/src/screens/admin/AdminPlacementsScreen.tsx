import React, { useCallback, useEffect, useState } from 'react';
import { Linking, Platform, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { Button, Chip, HelperText, SegmentedButtons, Text, TextInput, useTheme } from 'react-native-paper';
import { AppHeader } from '../../components/AppHeader';
import { OptionSelector } from '../../components/OptionSelector';
import { FormSectionCard, ResponsiveContainer, ResponsiveGrid } from '../../components/ResponsiveLayout';
import { StatusBadge } from '../../components/StatusBadge';
import { placementApi } from '../../services/api';
import { normalizeApiError } from '../../services/apiClient';
import { useT } from '../../store/i18nStore';
import { PALETTE } from '../../theme/theme';
import type { PlacementOpportunity } from '../../types';

const OPP_TYPES = [
  { label: 'Placement', value: 'Placement' },
  { label: 'Internship', value: 'Internship' },
  { label: 'Apprenticeship', value: 'Apprenticeship' },
];

const APP_STATUSES = [
  { label: 'Under Review', value: 'Under Review' },
  { label: 'Shortlisted', value: 'Shortlisted' },
  { label: 'Interview Scheduled', value: 'Interview Scheduled' },
  { label: 'Selected', value: 'Selected' },
  { label: 'Rejected', value: 'Rejected' },
];

export const AdminPlacementsScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const theme = useTheme();
  const { t, tErr } = useT();
  const [tab, setTab] = useState('drives');
  const [opps, setOpps] = useState<PlacementOpportunity[]>([]);
  const [stats, setStats] = useState<any>(null);
  const [selectedOppId, setSelectedOppId] = useState('');
  const [applicants, setApplicants] = useState<any[]>([]);
  const [candidates, setCandidates] = useState<any[]>([]);

  // Create Drive form
  const [title, setTitle] = useState('');
  const [company, setCompany] = useState('');
  const [oppType, setOppType] = useState('Placement');
  const [desc, setDesc] = useState('');
  const [location, setLocation] = useState('On-Campus / Hybrid');
  const [ctc, setCtc] = useState('');
  const [depts, setDepts] = useState('CSE, AE');
  const [progs, setProgs] = useState('');
  const [skills, setSkills] = useState('Python, SQL');
  const [deadline, setDeadline] = useState('2026-12-31');

  // Applicant update
  const [statusMap, setStatusMap] = useState<Record<string, string>>({});
  const [remarksMap, setRemarksMap] = useState<Record<string, string>>({});

  // Candidate filter
  const [candDept, setCandDept] = useState('');
  const [candSkill, setCandSkill] = useState('');

  const [refreshing, setRefreshing] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const loadAll = useCallback(async () => {
    setErr('');
    try {
      const [list, st] = await Promise.all([placementApi.listOpportunities(), placementApi.getStats()]);
      setOpps(list || []);
      setStats(st || null);
    } catch (e) {
      setErr(tErr(normalizeApiError(e).message));
    } finally {
      setRefreshing(false);
    }
  }, [tErr]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const createOpportunity = async () => {
    if (!title.trim() || !company.trim() || desc.trim().length < 5) {
      setErr('Title, company name, and description are required.');
      return;
    }
    setErr('');
    setMsg('');
    try {
      await placementApi.createOpportunity({
        title: title.trim(),
        company_name: company.trim(),
        opportunity_type: oppType,
        description: desc.trim(),
        location: location.trim(),
        stipend_or_ctc: ctc.trim() || 'As per drive',
        eligible_departments: depts.split(',').map(s => s.trim().toUpperCase()).filter(Boolean),
        eligible_programmes: progs.split(',').map(s => s.trim().toUpperCase()).filter(Boolean),
        required_skills: skills.split(',').map(s => s.trim()).filter(Boolean),
        deadline: deadline.trim(),
        status: 'Open',
      });
      setMsg('Placement opportunity published.');
      setTitle('');
      setCompany('');
      setDesc('');
      await loadAll();
    } catch (e) {
      setErr(tErr(normalizeApiError(e).message));
    }
  };

  const inspectApplicants = async (oppId: string) => {
    setSelectedOppId(oppId);
    setErr('');
    try {
      const rows = await placementApi.listOpportunityApplications(oppId);
      setApplicants(rows || []);
    } catch (e) {
      setErr(tErr(normalizeApiError(e).message));
    }
  };

  const updateAppStatus = async (appId: string) => {
    const newStatus = statusMap[appId] || 'Shortlisted';
    setErr('');
    try {
      await placementApi.updateApplicationStatus(appId, { status: newStatus, remarks: remarksMap[appId] || '' });
      setMsg(`Updated application status to ${newStatus}.`);
      if (selectedOppId) await inspectApplicants(selectedOppId);
      await loadAll();
    } catch (e) {
      setErr(tErr(normalizeApiError(e).message));
    }
  };

  const searchCandidates = async () => {
    setErr('');
    try {
      const rows = await placementApi.searchCandidates({
        department_code: candDept.trim().toUpperCase() || undefined,
        skill: candSkill.trim() || undefined,
      });
      setCandidates(rows || []);
    } catch (e) {
      setErr(tErr(normalizeApiError(e).message));
    }
  };

  const openResumeUrl = (url?: string) => {
    if (!url) return;
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.open(url, '_blank', 'noopener,noreferrer');
    } else {
      Linking.openURL(url);
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <AppHeader title={t('place.title')} onBack={navigation.canGoBack() ? () => navigation.goBack() : undefined} rightActionIcon="refresh" onRightAction={loadAll} />
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadAll(); }} />}
      >
        <ResponsiveContainer size="medium">
          <SegmentedButtons
            value={tab}
            onValueChange={setTab}
            buttons={[
              { value: 'drives', label: 'Drives & Applications' },
              { value: 'create', label: 'Post Drive' },
              { value: 'candidates', label: 'Candidate Pool' },
            ]}
            style={{ marginBottom: 14 }}
          />

          {err ? <HelperText type="error" visible>{err}</HelperText> : null}
          {msg ? <HelperText type="info" visible style={{ color: PALETTE.success }}>{msg}</HelperText> : null}

          {stats ? (
            <FormSectionCard title={t('place.stats')}>
              <ResponsiveGrid columns={4}>
                <Chip>Total Drives: {stats.total_opportunities}</Chip>
                <Chip>Applications: {stats.total_applications}</Chip>
                <Chip>Shortlisted: {stats.shortlisted_count}</Chip>
                <Chip>Selected: {stats.selected_count}</Chip>
              </ResponsiveGrid>
            </FormSectionCard>
          ) : null}

          {tab === 'create' ? (
            <FormSectionCard title={t('place.createOpp')}>
              <TextInput mode="outlined" label="Role / Drive Title" value={title} onChangeText={setTitle} style={styles.input} />
              <TextInput mode="outlined" label="Company Name" value={company} onChangeText={setCompany} style={styles.input} />
              <OptionSelector label="Opportunity Type" value={oppType} options={OPP_TYPES} onSelect={setOppType} />
              <TextInput mode="outlined" label="Location" value={location} onChangeText={setLocation} style={styles.input} />
              <TextInput mode="outlined" label="Package / Stipend" value={ctc} onChangeText={setCtc} style={styles.input} />
              <TextInput mode="outlined" label="Eligible Departments (comma separated)" value={depts} onChangeText={setDepts} style={styles.input} />
              <TextInput mode="outlined" label="Eligible Programmes (optional)" value={progs} onChangeText={setProgs} style={styles.input} />
              <TextInput mode="outlined" label="Required Skills (comma separated)" value={skills} onChangeText={setSkills} style={styles.input} />
              <TextInput mode="outlined" label="Deadline (YYYY-MM-DD)" value={deadline} onChangeText={setDeadline} style={styles.input} />
              <TextInput mode="outlined" label="Job Description" value={desc} onChangeText={setDesc} multiline numberOfLines={3} style={styles.input} />
              <Button mode="contained" onPress={createOpportunity}>{t('place.createOpp')}</Button>
            </FormSectionCard>
          ) : null}

          {tab === 'drives' ? (
            <>
              <FormSectionCard title={`Posted Opportunities (${opps.length})`}>
                {opps.map(o => (
                  <View key={o.id} style={styles.itemCard}>
                    <View style={styles.rowBetween}>
                      <Text style={styles.bold}>{o.title} — {o.company_name}</Text>
                      <Chip compact>{o.application_count ?? 0} Applied</Chip>
                    </View>
                    <Text style={styles.meta}>{o.opportunity_type} • Deadline: {o.deadline} • Depts: {(o.eligible_departments || []).join(', ') || 'All'}</Text>
                    <Button mode="outlined" style={{ marginTop: 8 }} onPress={() => inspectApplicants(o.id)}>
                      Inspect Applicants & Resumes
                    </Button>
                  </View>
                ))}
              </FormSectionCard>

              {selectedOppId ? (
                <FormSectionCard title="Authorized Placement Coordinator Review" subtitle="Candidate contacts and signed resume URLs are restricted strictly to authorized placement staff.">
                  {applicants.length === 0 ? (
                    <Text style={styles.muted}>{t('common.noData')}</Text>
                  ) : (
                    applicants.map(a => (
                      <View key={a.id} style={styles.itemCard}>
                        <View style={styles.rowBetween}>
                          <Text style={styles.bold}>{a.candidate_name} ({a.enrollment_number})</Text>
                          <StatusBadge status={a.status} />
                        </View>
                        <Text style={styles.meta}>{a.department_code} • Sem {a.current_semester} • Email: {a.contact_email || 'N/A'} {a.contact_mobile ? `• ${a.contact_mobile}` : ''}</Text>
                        {a.skills?.length ? <Text style={styles.meta}>Skills: {a.skills.join(', ')}</Text> : null}
                        {a.resume?.signed_url ? (
                          <Button mode="text" icon="file-pdf-box" onPress={() => openResumeUrl(a.resume.signed_url)}>
                            Open Resume ({a.resume.file_name || 'PDF'})
                          </Button>
                        ) : null}
                        <OptionSelector
                          label="Next Status"
                          value={statusMap[a.id] || a.status || 'Shortlisted'}
                          options={APP_STATUSES}
                          onSelect={val => setStatusMap(p => ({ ...p, [a.id]: val }))}
                        />
                        <TextInput mode="outlined" label={t('common.remarks')} value={remarksMap[a.id] || ''} onChangeText={v => setRemarksMap(p => ({ ...p, [a.id]: v }))} style={styles.input} />
                        <Button mode="contained" onPress={() => updateAppStatus(a.id)}>Update Status</Button>
                      </View>
                    ))
                  )}
                </FormSectionCard>
              ) : null}
            </>
          ) : null}

          {tab === 'candidates' ? (
            <FormSectionCard title="Filter Eligible Placement Candidates">
              <TextInput mode="outlined" label="Department Code (e.g. CSE)" value={candDept} onChangeText={setCandDept} style={styles.input} />
              <TextInput mode="outlined" label="Skill Keyword (e.g. Python)" value={candSkill} onChangeText={setCandSkill} style={styles.input} />
              <Button mode="contained" onPress={searchCandidates} style={{ marginBottom: 10 }}>{t('common.search')}</Button>
              {candidates.map(c => (
                <View key={c.student_id} style={styles.itemCard}>
                  <Text style={styles.bold}>{c.full_name} ({c.enrollment_number})</Text>
                  <Text style={styles.meta}>{c.department_code} • {c.programme_code} • Sem {c.current_semester} • {c.email}</Text>
                  <Text style={styles.meta}>Skills: {(c.skills || []).join(', ') || 'None listed'} • Resume: {c.has_resume ? 'Attached' : 'No'}</Text>
                </View>
              ))}
            </FormSectionCard>
          ) : null}
        </ResponsiveContainer>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { padding: 16, paddingBottom: 32 },
  input: { marginBottom: 8 },
  muted: { color: PALETTE.textSecondary, textAlign: 'center', marginVertical: 10 },
  itemCard: { backgroundColor: '#F8FAFC', borderRadius: 10, padding: 12, marginBottom: 10, borderWidth: 1, borderColor: '#E2E8F0' },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  bold: { fontWeight: '700', flex: 1 },
  meta: { color: PALETTE.textSecondary, fontSize: 12.5, marginTop: 3 },
});
