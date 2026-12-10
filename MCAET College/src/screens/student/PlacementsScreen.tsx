import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { Button, Chip, HelperText, Text, TextInput } from 'react-native-paper';
import { AppHeader } from '../../components/AppHeader';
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
import { documentApi, placementApi } from '../../services/api';
import { normalizeApiError } from '../../services/apiClient';
import { useT } from '../../store/i18nStore';
import { useAppColors } from '../../theme/theme';
import type { PlacementOpportunity, PlacementProfile } from '../../types';
import { pickDocumentFile } from '../../utils/filePicker';

export const PlacementsScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const colors = useAppColors();
  const bottomPadding = useScrollBottomPadding();
  const { t, tErr } = useT();
  const [tab, setTab] = useState('opportunities');
  const [opps, setOpps] = useState<PlacementOpportunity[]>([]);
  const [myApps, setMyApps] = useState<any[]>([]);
  const [stats, setStats] = useState<any>(null);
  const [skillFilter, setSkillFilter] = useState('');
  const [coverNoteMap, setCoverNoteMap] = useState<Record<string, string>>({});

  const [profile, setProfile] = useState<PlacementProfile | null>(null);
  const [skillsInput, setSkillsInput] = useState('');
  const [rolesInput, setRolesInput] = useState('');
  const [summary, setSummary] = useState('');
  const [linkedinUrl, setLinkedinUrl] = useState('');
  const [githubUrl, setGithubUrl] = useState('');
  const [projTitle, setProjTitle] = useState('');
  const [projDesc, setProjDesc] = useState('');
  const [projTech, setProjTech] = useState('');
  const [certName, setCertName] = useState('');
  const [certIssuer, setCertIssuer] = useState('');

  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const loadAll = useCallback(async () => {
    setErr('');
    try {
      const [oppList, appsList, statsData, myProf] = await Promise.all([
        placementApi.listOpportunities(skillFilter.trim() ? { skill: skillFilter.trim() } : undefined),
        placementApi.listMyApplications(),
        placementApi.getStats(),
        placementApi.getMyProfile(),
      ]);
      setOpps(oppList || []);
      setMyApps(appsList || []);
      setStats(statsData || null);
      setProfile(myProf || null);
      if (myProf) {
        setSkillsInput((myProf.skills || []).join(', '));
        setRolesInput((myProf.preferred_roles || []).join(', '));
        setSummary(myProf.career_summary || '');
        setLinkedinUrl(myProf.linkedin_url || '');
        setGithubUrl(myProf.github_url || '');
      }
    } catch (e) {
      setErr(tErr(normalizeApiError(e).message));
    } finally {
      setRefreshing(false);
    }
  }, [skillFilter, tErr]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const uploadResume = async () => {
    setErr('');
    try {
      const picked = await pickDocumentFile();
      if (!picked) return;
      const doc = await documentApi.uploadDocument('placement_resume', picked, undefined, undefined, {
        document_title: `Placement Resume (${picked.name})`,
      });
      await saveProfileWithResume(doc.id);
      setMsg(`Resume uploaded: ${picked.name}`);
    } catch (e) {
      setErr(tErr(normalizeApiError(e).message));
    }
  };

  const saveProfileWithResume = async (overrideResumeId?: string) => {
    setErr('');
    setMsg('');
    setSaving(true);
    try {
      const projects = [...(profile?.projects || [])];
      if (projTitle.trim() && projDesc.trim()) {
        projects.push({ title: projTitle.trim(), description: projDesc.trim(), tech_stack: projTech.trim() });
      }
      const certifications = [...(profile?.certifications || [])];
      if (certName.trim() && certIssuer.trim()) {
        certifications.push({ name: certName.trim(), issuer: certIssuer.trim() });
      }
      const updated = await placementApi.upsertMyProfile({
        skills: skillsInput.split(',').map(s => s.trim()).filter(Boolean),
        preferred_roles: rolesInput.split(',').map(s => s.trim()).filter(Boolean),
        career_summary: summary.trim(),
        linkedin_url: linkedinUrl.trim() || null,
        github_url: githubUrl.trim() || null,
        resume_doc_id: overrideResumeId ?? profile?.resume_doc_id ?? null,
        projects,
        certifications,
      });
      setProfile(updated);
      setProjTitle('');
      setProjDesc('');
      setProjTech('');
      setCertName('');
      setCertIssuer('');
      setMsg('Placement profile saved.');
    } catch (e) {
      setErr(tErr(normalizeApiError(e).message));
    } finally {
      setSaving(false);
    }
  };

  const applyOpp = async (oppId: string) => {
    setErr('');
    setMsg('');
    try {
      await placementApi.apply(oppId, { cover_note: coverNoteMap[oppId] || '' });
      setMsg('Application submitted to Placement Cell.');
      await loadAll();
    } catch (e) {
      setErr(tErr(normalizeApiError(e).message));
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
              { value: 'opportunities', label: 'Opportunities' },
              { value: 'applications', label: `Applied (${myApps.length})` },
              { value: 'profile', label: 'Resume & Skills' },
            ]}
          />

          {err ? <HelperText type="error" visible>{err}</HelperText> : null}
          {msg ? <HelperText type="info" visible style={{ color: colors.success }}>{msg}</HelperText> : null}

          {stats ? (
            <FormSectionCard title={t('place.stats')}>
              <ResponsiveGrid columns={4} minItemWidth={145}>
                <StatKpiCard label="Open Drives" value={stats.open_opportunities ?? 0} icon="briefcase" accentColor={colors.primary} />
                <StatKpiCard label="Companies" value={stats.participating_companies ?? 0} icon="domain" accentColor={colors.secondary} />
                <StatKpiCard label="Shortlisted" value={stats.shortlisted_count ?? 0} icon="account-check" accentColor={colors.accent} />
                <StatKpiCard label="Selected" value={stats.selected_count ?? 0} icon="trophy" accentColor={colors.success} />
              </ResponsiveGrid>
            </FormSectionCard>
          ) : null}

          {tab === 'opportunities' ? (
            <>
              <TextInput
                mode="outlined"
                label="Filter by Required Skill (e.g. Python, IoT)"
                value={skillFilter}
                onChangeText={setSkillFilter}
                right={<TextInput.Icon icon="magnify" onPress={loadAll} />}
                style={styles.filterInput}
              />
              {opps.length === 0 ? (
                <FormSectionCard title={t('place.opportunities')}>
                  <Text style={[styles.muted, { color: colors.textSecondary }]}>{t('common.noData')}</Text>
                </FormSectionCard>
              ) : (
                opps.map(opp => (
                  <FormSectionCard key={opp.id} title={`${opp.title} — ${opp.company_name}`} subtitle={`${opp.opportunity_type} • ${opp.location} • ${opp.stipend_or_ctc}`}>
                    <View style={styles.chipRow}>
                      <Chip compact>{opp.status}</Chip>
                      <Chip compact>Deadline: {opp.deadline}</Chip>
                      {opp.min_cgpa > 0 ? <Chip compact>Min CGPA: {opp.min_cgpa}</Chip> : null}
                    </View>
                    <Text style={[styles.desc, { color: colors.textMain }]}>{opp.description}</Text>
                    {opp.required_skills?.length ? <Text style={[styles.meta, { color: colors.textSecondary }]}>Skills: {opp.required_skills.join(', ')}</Text> : null}
                    {opp.eligible === false && opp.eligibility_reasons?.length ? (
                      <Text style={[styles.ineligText, { color: colors.error }]}>
                        Ineligible: {opp.eligibility_reasons.join('; ')}
                      </Text>
                    ) : null}

                    {opp.my_application_status ? (
                      <View style={styles.statusRow}>
                        <Text style={[styles.statusLabel, { color: colors.textMain }]}>Status:</Text>
                        <StatusBadge status={opp.my_application_status} />
                      </View>
                    ) : (
                      <View style={styles.applyWrap}>
                        <TextInput
                          mode="outlined"
                          label="Cover Note / Key Highlight (Optional)"
                          value={coverNoteMap[opp.id] || ''}
                          onChangeText={v => setCoverNoteMap(p => ({ ...p, [opp.id]: v }))}
                        />
                        <Button mode="contained" buttonColor={colors.primary} textColor="#FFFFFF" disabled={opp.eligible === false} onPress={() => applyOpp(opp.id)}>
                          {t('common.apply')}
                        </Button>
                      </View>
                    )}
                  </FormSectionCard>
                ))
              )}
            </>
          ) : null}

          {tab === 'applications' ? (
            <FormSectionCard title="My Placement Applications">
              {myApps.length === 0 ? (
                <Text style={[styles.muted, { color: colors.textSecondary }]}>{t('common.noData')}</Text>
              ) : (
                myApps.map(a => (
                  <SubItemCard key={a.id}>
                    <View style={styles.rowBetween}>
                      <Text style={[styles.bold, { color: colors.textMain }]}>{a.opportunity_title} ({a.company_name})</Text>
                      <StatusBadge status={a.status} />
                    </View>
                    {a.interview_date ? <Text style={[styles.meta, { color: colors.textSecondary }]}>Interview Date: {a.interview_date}</Text> : null}
                    {a.remarks ? <Text style={[styles.meta, { color: colors.textSecondary }]}>Remarks: {a.remarks}</Text> : null}
                  </SubItemCard>
                ))
              )}
            </FormSectionCard>
          ) : null}

          {tab === 'profile' ? (
            <FormSectionCard title={t('place.myProfile')}>
              <View style={styles.rowBetween}>
                <Text style={[styles.resumeLabel, { color: colors.textMain }]}>
                  Resume PDF: {profile?.resume_document?.file_name || 'Not uploaded yet'}
                </Text>
                <Button mode="outlined" icon="upload" onPress={uploadResume}>
                  Upload Resume PDF
                </Button>
              </View>
              <ResponsiveGrid minItemWidth={225}>
                <TextInput mode="outlined" label="Skills (comma separated)" value={skillsInput} onChangeText={setSkillsInput} />
                <TextInput mode="outlined" label="Preferred Roles (comma separated)" value={rolesInput} onChangeText={setRolesInput} />
                <TextInput mode="outlined" label="LinkedIn URL" value={linkedinUrl} onChangeText={setLinkedinUrl} />
                <TextInput mode="outlined" label="GitHub / Portfolio URL" value={githubUrl} onChangeText={setGithubUrl} />
              </ResponsiveGrid>
              <TextInput mode="outlined" label="Career Summary" value={summary} onChangeText={setSummary} multiline numberOfLines={3} style={styles.input} />

              <Text variant="labelLarge" style={[styles.subhead, { color: colors.primary }]}>Add Project (Optional)</Text>
              <ResponsiveGrid minItemWidth={225}>
                <TextInput mode="outlined" label="Project Title" value={projTitle} onChangeText={setProjTitle} />
                <TextInput mode="outlined" label="Tech Stack" value={projTech} onChangeText={setProjTech} />
              </ResponsiveGrid>
              <TextInput mode="outlined" label="Project Description" value={projDesc} onChangeText={setProjDesc} style={styles.input} />

              <Text variant="labelLarge" style={[styles.subhead, { color: colors.primary }]}>Add Certification (Optional)</Text>
              <ResponsiveGrid minItemWidth={225}>
                <TextInput mode="outlined" label="Certification Name" value={certName} onChangeText={setCertName} />
                <TextInput mode="outlined" label="Issuing Organization" value={certIssuer} onChangeText={setCertIssuer} />
              </ResponsiveGrid>

              <Button mode="contained" buttonColor={colors.primary} textColor="#FFFFFF" loading={saving} disabled={saving} onPress={() => saveProfileWithResume()} style={styles.saveBtn}>
                {t('common.save')}
              </Button>
            </FormSectionCard>
          ) : null}
        </ResponsiveContainer>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  filterInput: { marginBottom: 12 },
  muted: { textAlign: 'center', marginVertical: 12 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 6 },
  desc: { fontSize: 13.5, marginBottom: 4 },
  meta: { fontSize: 12.5, marginTop: 3 },
  ineligText: { fontSize: 12.5, marginTop: 4 },
  statusRow: { marginTop: 8, flexDirection: 'row', alignItems: 'center', gap: 8 },
  statusLabel: { fontWeight: '700' },
  applyWrap: { marginTop: 8, gap: 8 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 10 },
  resumeLabel: { fontWeight: '600', flex: 1, minWidth: 160 },
  bold: { fontWeight: '700', flex: 1, minWidth: 160 },
  input: { marginTop: 8, marginBottom: 8 },
  subhead: { fontWeight: '700', marginTop: 10, marginBottom: 6 },
  saveBtn: { marginTop: 12 },
});
