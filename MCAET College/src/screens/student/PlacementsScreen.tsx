import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { Button, Chip, HelperText, SegmentedButtons, Text, TextInput, useTheme } from 'react-native-paper';
import { AppHeader } from '../../components/AppHeader';
import { FormSectionCard, ResponsiveContainer, ResponsiveGrid } from '../../components/ResponsiveLayout';
import { StatusBadge } from '../../components/StatusBadge';
import { documentApi, placementApi } from '../../services/api';
import { normalizeApiError } from '../../services/apiClient';
import { useT } from '../../store/i18nStore';
import { PALETTE } from '../../theme/theme';
import type { PlacementOpportunity, PlacementProfile } from '../../types';
import { pickDocumentFile } from '../../utils/filePicker';

export const PlacementsScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const theme = useTheme();
  const { t, tErr } = useT();
  const [tab, setTab] = useState('opportunities');
  const [opps, setOpps] = useState<PlacementOpportunity[]>([]);
  const [myApps, setMyApps] = useState<any[]>([]);
  const [stats, setStats] = useState<any>(null);
  const [skillFilter, setSkillFilter] = useState('');
  const [coverNoteMap, setCoverNoteMap] = useState<Record<string, string>>({});

  // Placement Profile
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
              { value: 'opportunities', label: 'Opportunities' },
              { value: 'applications', label: `Applied (${myApps.length})` },
              { value: 'profile', label: 'Resume & Skills' },
            ]}
            style={{ marginBottom: 14 }}
          />

          {err ? <HelperText type="error" visible>{err}</HelperText> : null}
          {msg ? <HelperText type="info" visible style={{ color: PALETTE.success }}>{msg}</HelperText> : null}

          {stats ? (
            <FormSectionCard title={t('place.stats')}>
              <ResponsiveGrid columns={4}>
                <Chip icon="briefcase">Open Drives: {stats.open_opportunities}</Chip>
                <Chip icon="domain">Companies: {stats.participating_companies}</Chip>
                <Chip icon="account-check">Shortlisted: {stats.shortlisted_count}</Chip>
                <Chip icon="trophy">Selected: {stats.selected_count}</Chip>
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
                style={{ marginBottom: 12 }}
              />
              {opps.length === 0 ? (
                <FormSectionCard title={t('place.opportunities')}>
                  <Text style={styles.muted}>{t('common.noData')}</Text>
                </FormSectionCard>
              ) : (
                opps.map(opp => (
                  <FormSectionCard key={opp.id} title={`${opp.title} — ${opp.company_name}`} subtitle={`${opp.opportunity_type} • ${opp.location} • ${opp.stipend_or_ctc}`}>
                    <View style={styles.chipRow}>
                      <Chip compact>{opp.status}</Chip>
                      <Chip compact>Deadline: {opp.deadline}</Chip>
                      {opp.min_cgpa > 0 ? <Chip compact>Min CGPA: {opp.min_cgpa}</Chip> : null}
                    </View>
                    <Text style={styles.desc}>{opp.description}</Text>
                    {opp.required_skills?.length ? <Text style={styles.meta}>Skills: {opp.required_skills.join(', ')}</Text> : null}
                    {opp.eligible === false && opp.eligibility_reasons?.length ? (
                      <Text style={{ color: PALETTE.error, fontSize: 12.5, marginTop: 4 }}>
                        Ineligible: {opp.eligibility_reasons.join('; ')}
                      </Text>
                    ) : null}

                    {opp.my_application_status ? (
                      <View style={{ marginTop: 8, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                        <Text style={{ fontWeight: '700' }}>Status:</Text>
                        <StatusBadge status={opp.my_application_status} />
                      </View>
                    ) : (
                      <View style={{ marginTop: 8, gap: 8 }}>
                        <TextInput
                          mode="outlined"
                          label="Cover Note / Key Highlight (Optional)"
                          value={coverNoteMap[opp.id] || ''}
                          onChangeText={v => setCoverNoteMap(p => ({ ...p, [opp.id]: v }))}
                        />
                        <Button mode="contained" disabled={opp.eligible === false} onPress={() => applyOpp(opp.id)}>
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
                <Text style={styles.muted}>{t('common.noData')}</Text>
              ) : (
                myApps.map(a => (
                  <View key={a.id} style={styles.itemCard}>
                    <View style={styles.rowBetween}>
                      <Text style={styles.bold}>{a.opportunity_title} ({a.company_name})</Text>
                      <StatusBadge status={a.status} />
                    </View>
                    {a.interview_date ? <Text style={styles.meta}>Interview Date: {a.interview_date}</Text> : null}
                    {a.remarks ? <Text style={styles.meta}>Remarks: {a.remarks}</Text> : null}
                  </View>
                ))
              )}
            </FormSectionCard>
          ) : null}

          {tab === 'profile' ? (
            <FormSectionCard title={t('place.myProfile')}>
              <View style={styles.rowBetween}>
                <Text style={{ fontWeight: '600' }}>
                  Resume PDF: {profile?.resume_document?.file_name || 'Not uploaded yet'}
                </Text>
                <Button mode="outlined" icon="upload" onPress={uploadResume}>
                  Upload Resume PDF
                </Button>
              </View>
              <TextInput mode="outlined" label="Skills (comma separated)" value={skillsInput} onChangeText={setSkillsInput} style={styles.input} />
              <TextInput mode="outlined" label="Preferred Roles (comma separated)" value={rolesInput} onChangeText={setRolesInput} style={styles.input} />
              <TextInput mode="outlined" label="Career Summary" value={summary} onChangeText={setSummary} multiline numberOfLines={3} style={styles.input} />
              <TextInput mode="outlined" label="LinkedIn URL" value={linkedinUrl} onChangeText={setLinkedinUrl} style={styles.input} />
              <TextInput mode="outlined" label="GitHub / Portfolio URL" value={githubUrl} onChangeText={setGithubUrl} style={styles.input} />

              <Text variant="labelLarge" style={styles.subhead}>Add Project (Optional)</Text>
              <TextInput mode="outlined" label="Project Title" value={projTitle} onChangeText={setProjTitle} style={styles.input} />
              <TextInput mode="outlined" label="Tech Stack" value={projTech} onChangeText={setProjTech} style={styles.input} />
              <TextInput mode="outlined" label="Project Description" value={projDesc} onChangeText={setProjDesc} style={styles.input} />

              <Text variant="labelLarge" style={styles.subhead}>Add Certification (Optional)</Text>
              <TextInput mode="outlined" label="Certification Name" value={certName} onChangeText={setCertName} style={styles.input} />
              <TextInput mode="outlined" label="Issuing Organization" value={certIssuer} onChangeText={setCertIssuer} style={styles.input} />

              <Button mode="contained" loading={saving} disabled={saving} onPress={() => saveProfileWithResume()}>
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
  scroll: { padding: 16, paddingBottom: 32 },
  muted: { color: PALETTE.textSecondary, textAlign: 'center', marginVertical: 12 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 6 },
  desc: { fontSize: 13.5, color: PALETTE.textMain, marginBottom: 4 },
  meta: { fontSize: 12.5, color: PALETTE.textSecondary, marginTop: 3 },
  itemCard: { backgroundColor: '#F8FAFC', borderRadius: 10, padding: 12, marginBottom: 10, borderWidth: 1, borderColor: '#E2E8F0' },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 10 },
  bold: { fontWeight: '700', flex: 1 },
  input: { marginBottom: 8 },
  subhead: { fontWeight: '700', marginTop: 8, marginBottom: 4 },
});
