import React, { useCallback, useEffect, useState } from 'react';
import { Linking, Platform, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { Button, Chip, HelperText, Text, TextInput } from 'react-native-paper';
import { AppHeader } from '../../components/AppHeader';
import { OptionSelector } from '../../components/OptionSelector';
import {
  FormSectionCard,
  ResponsiveContainer,
  ResponsiveGrid,
  ResponsiveTabBar,
  StatKpiCard,
  SubItemCard,
  useScrollBottomPadding,
} from '../../components/ResponsiveLayout';
import { StatusBadge } from '../../components/StatusBadge';
import { placementApi } from '../../services/api';
import { normalizeApiError } from '../../services/apiClient';
import { useT } from '../../store/i18nStore';
import { useAppColors } from '../../theme/theme';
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
  const colors = useAppColors();
  const bottomPadding = useScrollBottomPadding();
  const { t, tErr } = useT();
  const [tab, setTab] = useState('drives');
  const [opps, setOpps] = useState<PlacementOpportunity[]>([]);
  const [stats, setStats] = useState<any>(null);
  const [selectedOppId, setSelectedOppId] = useState('');
  const [applicants, setApplicants] = useState<any[]>([]);
  const [candidates, setCandidates] = useState<any[]>([]);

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

  const [statusMap, setStatusMap] = useState<Record<string, string>>({});
  const [remarksMap, setRemarksMap] = useState<Record<string, string>>({});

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
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <AppHeader
        title={t('place.title')}
        onBack={navigation.canGoBack() ? () => navigation.goBack() : undefined}
        rightActionIcon="refresh"
        onRightAction={loadAll}
      />
      <ScrollView
        contentContainerStyle={{ paddingBottom: bottomPadding }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadAll(); }} />}>
        <ResponsiveContainer size="medium">
          <ResponsiveTabBar
            value={tab}
            onValueChange={setTab}
            options={[
              { value: 'drives', label: 'Drives & Apps' },
              { value: 'create', label: 'Post Drive' },
              { value: 'candidates', label: 'Candidates' },
            ]}
          />

          {err ? <HelperText type="error" visible>{err}</HelperText> : null}
          {msg ? <HelperText type="info" visible style={{ color: colors.success }}>{msg}</HelperText> : null}

          {stats ? (
            <FormSectionCard title={t('place.stats')}>
              <ResponsiveGrid columns={4} minItemWidth={145}>
                <StatKpiCard label="Total Drives" value={stats.total_opportunities ?? 0} icon="briefcase-outline" accentColor={colors.primary} />
                <StatKpiCard label="Applications" value={stats.total_applications ?? 0} icon="file-account-outline" accentColor={colors.secondary} />
                <StatKpiCard label="Shortlisted" value={stats.shortlisted_count ?? 0} icon="account-check-outline" accentColor={colors.accent} />
                <StatKpiCard label="Selected" value={stats.selected_count ?? 0} icon="trophy-outline" accentColor={colors.success} />
              </ResponsiveGrid>
            </FormSectionCard>
          ) : null}

          {tab === 'create' ? (
            <FormSectionCard title={t('place.createOpp')}>
              <ResponsiveGrid minItemWidth={225}>
                <TextInput mode="outlined" label="Role / Drive Title" value={title} onChangeText={setTitle} />
                <TextInput mode="outlined" label="Company Name" value={company} onChangeText={setCompany} />
                <OptionSelector label="Opportunity Type" value={oppType} options={OPP_TYPES} onSelect={setOppType} />
                <TextInput mode="outlined" label="Location" value={location} onChangeText={setLocation} />
                <TextInput mode="outlined" label="Package / Stipend" value={ctc} onChangeText={setCtc} />
                <TextInput mode="outlined" label="Eligible Departments (comma separated)" value={depts} onChangeText={setDepts} />
                <TextInput mode="outlined" label="Eligible Programmes (optional)" value={progs} onChangeText={setProgs} />
                <TextInput mode="outlined" label="Required Skills (comma separated)" value={skills} onChangeText={setSkills} />
                <TextInput mode="outlined" label="Deadline (YYYY-MM-DD)" value={deadline} onChangeText={setDeadline} />
              </ResponsiveGrid>
              <TextInput mode="outlined" label="Job Description" value={desc} onChangeText={setDesc} multiline numberOfLines={3} style={styles.descInput} />
              <Button mode="contained" buttonColor={colors.primary} textColor="#FFFFFF" onPress={createOpportunity} style={styles.submitBtn}>
                {t('place.createOpp')}
              </Button>
            </FormSectionCard>
          ) : null}

          {tab === 'drives' ? (
            <>
              <FormSectionCard title={`Posted Opportunities (${opps.length})`}>
                {opps.map(o => (
                  <SubItemCard key={o.id}>
                    <View style={styles.rowBetween}>
                      <Text style={[styles.bold, { color: colors.textMain }]}>{o.title} — {o.company_name}</Text>
                      <Chip compact>{o.application_count ?? 0} Applied</Chip>
                    </View>
                    <Text style={[styles.meta, { color: colors.textSecondary }]}>
                      {o.opportunity_type} • Deadline: {o.deadline} • Depts: {(o.eligible_departments || []).join(', ') || 'All'}
                    </Text>
                    <Button mode="outlined" style={styles.inspectBtn} onPress={() => inspectApplicants(o.id)}>
                      Inspect Applicants &amp; Resumes
                    </Button>
                  </SubItemCard>
                ))}
              </FormSectionCard>

              {selectedOppId ? (
                <FormSectionCard title="Authorized Placement Coordinator Review" subtitle="Candidate contacts and signed resume URLs are restricted strictly to authorized placement staff.">
                  {applicants.length === 0 ? (
                    <Text style={[styles.muted, { color: colors.textSecondary }]}>{t('common.noData')}</Text>
                  ) : (
                    applicants.map(a => (
                      <SubItemCard key={a.id}>
                        <View style={styles.rowBetween}>
                          <Text style={[styles.bold, { color: colors.textMain }]}>{a.candidate_name} ({a.enrollment_number})</Text>
                          <StatusBadge status={a.status} />
                        </View>
                        <Text style={[styles.meta, { color: colors.textSecondary }]}>
                          {a.department_code} • Sem {a.current_semester} • Email: {a.contact_email || 'N/A'} {a.contact_mobile ? `• ${a.contact_mobile}` : ''}
                        </Text>
                        {a.skills?.length ? <Text style={[styles.meta, { color: colors.textSecondary }]}>Skills: {a.skills.join(', ')}</Text> : null}
                        {a.resume?.signed_url ? (
                          <Button mode="text" icon="file-pdf-box" onPress={() => openResumeUrl(a.resume.signed_url)}>
                            Open Resume ({a.resume.file_name || 'PDF'})
                          </Button>
                        ) : null}
                        <View style={styles.inputGap}>
                          <OptionSelector
                            label="Next Status"
                            value={statusMap[a.id] || a.status || 'Shortlisted'}
                            options={APP_STATUSES}
                            onSelect={val => setStatusMap(p => ({ ...p, [a.id]: val }))}
                          />
                          <TextInput mode="outlined" label={t('common.remarks')} value={remarksMap[a.id] || ''} onChangeText={v => setRemarksMap(p => ({ ...p, [a.id]: v }))} />
                          <Button mode="contained" buttonColor={colors.primary} textColor="#FFFFFF" onPress={() => updateAppStatus(a.id)}>
                            Update Status
                          </Button>
                        </View>
                      </SubItemCard>
                    ))
                  )}
                </FormSectionCard>
              ) : null}
            </>
          ) : null}

          {tab === 'candidates' ? (
            <FormSectionCard title="Filter Eligible Placement Candidates">
              <ResponsiveGrid minItemWidth={210}>
                <TextInput mode="outlined" label="Department Code (e.g. CSE)" value={candDept} onChangeText={setCandDept} />
                <TextInput mode="outlined" label="Skill Keyword (e.g. Python)" value={candSkill} onChangeText={setCandSkill} />
              </ResponsiveGrid>
              <Button mode="contained" buttonColor={colors.primary} textColor="#FFFFFF" onPress={searchCandidates} style={styles.searchBtn}>
                {t('common.search')}
              </Button>
              {candidates.map(c => (
                <SubItemCard key={c.student_id}>
                  <Text style={[styles.bold, { color: colors.textMain }]}>{c.full_name} ({c.enrollment_number})</Text>
                  <Text style={[styles.meta, { color: colors.textSecondary }]}>{c.department_code} • {c.programme_code} • Sem {c.current_semester} • {c.email}</Text>
                  <Text style={[styles.meta, { color: colors.textSecondary }]}>Skills: {(c.skills || []).join(', ') || 'None listed'} • Resume: {c.has_resume ? 'Attached' : 'No'}</Text>
                </SubItemCard>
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
  descInput: { marginTop: 10 },
  submitBtn: { marginTop: 10 },
  inspectBtn: { marginTop: 8, alignSelf: 'flex-start' },
  inputGap: { gap: 8, marginTop: 8 },
  searchBtn: { marginTop: 10, marginBottom: 10 },
  muted: { textAlign: 'center', marginVertical: 10 },
  rowBetween: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  bold: { fontWeight: '700', flex: 1, minWidth: 160 },
  meta: { fontSize: 12.5, marginTop: 3 },
});
