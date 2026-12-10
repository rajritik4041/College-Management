import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { Button, Chip, HelperText, Text, TextInput } from 'react-native-paper';
import { AppHeader } from '../../components/AppHeader';
import {
  FormSectionCard,
  ResponsiveContainer,
  ResponsiveGrid,
  ResponsiveTabBar,
  SubItemCard,
  SwitchRow,
  useScrollBottomPadding,
} from '../../components/ResponsiveLayout';
import { StatusBadge } from '../../components/StatusBadge';
import { alumniApi } from '../../services/api';
import { normalizeApiError } from '../../services/apiClient';
import { useAuthStore } from '../../store/authStore';
import { useT } from '../../store/i18nStore';
import { useAppColors } from '../../theme/theme';
import type { AlumniItem } from '../../types';

export const AlumniScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const colors = useAppColors();
  const bottomPadding = useScrollBottomPadding();
  const user = useAuthStore(s => s.user);
  const { t, tErr } = useT();
  const [tab, setTab] = useState('directory');
  const [directory, setDirectory] = useState<AlumniItem[]>([]);
  const [events, setEvents] = useState<any[]>([]);
  const [myProfile, setMyProfile] = useState<AlumniItem | null>(null);
  const [deptFilter, setDeptFilter] = useState('');

  const [fullName, setFullName] = useState(user?.full_name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [phone, setPhone] = useState('');
  const [enrNo, setEnrNo] = useState('');
  const [deptCode, setDeptCode] = useState('CSE');
  const [progCode, setProgCode] = useState('BTECH_CSE');
  const [gradYear, setGradYear] = useState('2024');
  const [company, setCompany] = useState('');
  const [jobTitle, setJobTitle] = useState('');
  const [location, setLocation] = useState('');
  const [linkedinUrl, setLinkedinUrl] = useState('');
  const [achievements, setAchievements] = useState('');
  const [mentorship, setMentorship] = useState(true);

  const [showInDirectory, setShowInDirectory] = useState(false);
  const [shareEmail, setShareEmail] = useState(false);
  const [sharePhone, setSharePhone] = useState(false);
  const [shareCompanyRole, setShareCompanyRole] = useState(true);
  const [shareLocation, setShareLocation] = useState(false);
  const [shareLinkedin, setShareLinkedin] = useState(false);

  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const loadData = useCallback(async () => {
    setErr('');
    try {
      const [dir, evts] = await Promise.all([
        alumniApi.listDirectory(deptFilter.trim() ? { department_code: deptFilter.trim().toUpperCase() } : undefined),
        alumniApi.listEvents(),
      ]);
      setDirectory(dir || []);
      setEvents(evts || []);
      try {
        const mine = await alumniApi.getMyProfile();
        setMyProfile(mine);
        if (mine?.public_consent) {
          setShowInDirectory(Boolean(mine.public_consent.show_in_directory));
          setShareEmail(Boolean(mine.public_consent.share_email));
          setSharePhone(Boolean(mine.public_consent.share_phone));
          setShareCompanyRole(Boolean(mine.public_consent.share_company_role));
          setShareLocation(Boolean(mine.public_consent.share_location));
          setShareLinkedin(Boolean(mine.public_consent.share_linkedin));
          setCompany(mine.current_company || '');
          setJobTitle(mine.job_title || '');
          setLocation(mine.location || '');
          setLinkedinUrl(mine.linkedin_url || '');
        }
      } catch {
        setMyProfile(null);
      }
    } catch (e) {
      setErr(tErr(normalizeApiError(e).message));
    } finally {
      setRefreshing(false);
    }
  }, [deptFilter, tErr]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const submitRegistrationOrConsent = async () => {
    setErr('');
    setMsg('');
    setSaving(true);
    const consentPayload = {
      show_in_directory: showInDirectory,
      share_email: shareEmail,
      share_phone: sharePhone,
      share_company_role: shareCompanyRole,
      share_location: shareLocation,
      share_linkedin: shareLinkedin,
    };
    try {
      if (myProfile) {
        await alumniApi.updateMyConsent({
          phone: phone.trim() || undefined,
          current_company: company.trim() || undefined,
          job_title: jobTitle.trim() || undefined,
          location: location.trim() || undefined,
          linkedin_url: linkedinUrl.trim() || undefined,
          achievements: achievements.trim() || undefined,
          mentorship_available: mentorship,
          public_consent: consentPayload,
        });
        setMsg('Alumni profile & privacy consent updated.');
      } else {
        await alumniApi.registerAlumni({
          full_name: fullName.trim(),
          email: email.trim(),
          phone: phone.trim() || undefined,
          enrollment_number: enrNo.trim() || undefined,
          department_code: deptCode.trim().toUpperCase(),
          programme_code: progCode.trim().toUpperCase(),
          graduation_year: Number(gradYear) || 2024,
          current_company: company.trim() || undefined,
          job_title: jobTitle.trim() || undefined,
          location: location.trim() || undefined,
          linkedin_url: linkedinUrl.trim() || undefined,
          achievements: achievements.trim() || undefined,
          mentorship_available: mentorship,
          public_consent: consentPayload,
        });
        setMsg('Alumni registration submitted for verification against historical records.');
      }
      await loadData();
    } catch (e) {
      setErr(tErr(normalizeApiError(e).message));
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <AppHeader
        title={t('alumni.title')}
        onBack={navigation.canGoBack() ? () => navigation.goBack() : undefined}
        rightActionIcon="refresh"
        onRightAction={loadData}
      />
      <ScrollView
        contentContainerStyle={{ paddingBottom: bottomPadding }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadData(); }} />}>
        <ResponsiveContainer size="medium">
          <ResponsiveTabBar
            value={tab}
            onValueChange={setTab}
            options={[
              { value: 'directory', label: 'Directory' },
              { value: 'events', label: `Events (${events.length})` },
              { value: 'register', label: myProfile ? 'My Consent' : 'Register' },
            ]}
          />

          {err ? <HelperText type="error" visible>{err}</HelperText> : null}
          {msg ? <HelperText type="info" visible style={{ color: colors.success }}>{msg}</HelperText> : null}

          {tab === 'directory' ? (
            <FormSectionCard
              title={t('alumni.directory')}
              subtitle="Only verified alumni who explicitly opted in appear below. Private contact details remain hidden unless consented.">
              <TextInput
                mode="outlined"
                label="Filter Department Code (e.g. CSE, AE)"
                value={deptFilter}
                onChangeText={setDeptFilter}
                right={<TextInput.Icon icon="magnify" onPress={loadData} />}
                style={styles.filterInput}
              />
              {directory.length === 0 ? (
                <Text style={[styles.muted, { color: colors.textSecondary }]}>{t('common.noData')}</Text>
              ) : (
                directory.map(a => (
                  <SubItemCard key={a.id}>
                    <View style={styles.rowBetween}>
                      <Text style={[styles.bold, { color: colors.textMain }]}>{a.full_name} (Batch {a.graduation_year})</Text>
                      {a.mentorship_available ? <Chip compact icon="school">Mentor</Chip> : null}
                    </View>
                    <Text style={[styles.meta, { color: colors.textSecondary }]}>{a.department_code} • {a.programme_code}</Text>
                    {a.current_company || a.job_title ? (
                      <Text style={[styles.meta, { color: colors.textSecondary }]}>{a.job_title || ''} @ {a.current_company || ''}</Text>
                    ) : null}
                    {a.location ? <Text style={[styles.meta, { color: colors.textSecondary }]}>Location: {a.location}</Text> : null}
                    {a.email ? <Text style={[styles.meta, { color: colors.textSecondary }]}>Email: {a.email}</Text> : null}
                    {a.phone ? <Text style={[styles.meta, { color: colors.textSecondary }]}>Phone: {a.phone}</Text> : null}
                    {a.linkedin_url ? <Text style={[styles.meta, { color: colors.textSecondary }]}>LinkedIn: {a.linkedin_url}</Text> : null}
                    {a.achievements ? <Text style={[styles.achText, { color: colors.textMain }]}>{a.achievements}</Text> : null}
                  </SubItemCard>
                ))
              )}
            </FormSectionCard>
          ) : null}

          {tab === 'events' ? (
            <FormSectionCard title={t('alumni.events')}>
              {events.length === 0 ? (
                <Text style={[styles.muted, { color: colors.textSecondary }]}>{t('common.noData')}</Text>
              ) : (
                events.map(ev => (
                  <SubItemCard key={ev.id}>
                    <Text style={[styles.bold, { color: colors.textMain }]}>{ev.title} ({ev.event_type})</Text>
                    <Text style={[styles.meta, { color: colors.textSecondary }]}>
                      Date: {ev.event_date} {ev.start_time ? `at ${ev.start_time}` : ''} • Venue/Link: {ev.venue_or_link}
                    </Text>
                    <Text style={[styles.descText, { color: colors.textMain }]}>{ev.description}</Text>
                  </SubItemCard>
                ))
              )}
            </FormSectionCard>
          ) : null}

          {tab === 'register' ? (
            <FormSectionCard title={myProfile ? 'Manage Alumni Profile & Consent' : t('alumni.registerTitle')}>
              {myProfile ? (
                <View style={styles.statusBox}>
                  <StatusBadge status={myProfile.verification_status} />
                </View>
              ) : (
                <ResponsiveGrid minItemWidth={225}>
                  <TextInput mode="outlined" label="Full Name" value={fullName} onChangeText={setFullName} />
                  <TextInput mode="outlined" label="Email Address" value={email} onChangeText={setEmail} />
                  <TextInput mode="outlined" label="MCAET Enrollment Number (for auto match)" value={enrNo} onChangeText={setEnrNo} />
                  <TextInput mode="outlined" label="Department Code (e.g. CSE)" value={deptCode} onChangeText={setDeptCode} />
                  <TextInput mode="outlined" label="Programme Code (e.g. BTECH_CSE)" value={progCode} onChangeText={setProgCode} />
                  <TextInput mode="outlined" label="Graduation Year" keyboardType="numeric" value={gradYear} onChangeText={setGradYear} />
                </ResponsiveGrid>
              )}
              <ResponsiveGrid minItemWidth={225} style={styles.gridSpacer}>
                <TextInput mode="outlined" label="Current Organization / Company" value={company} onChangeText={setCompany} />
                <TextInput mode="outlined" label="Job Title / Role" value={jobTitle} onChangeText={setJobTitle} />
                <TextInput mode="outlined" label="City / Location" value={location} onChangeText={setLocation} />
                <TextInput mode="outlined" label="LinkedIn Profile URL" value={linkedinUrl} onChangeText={setLinkedinUrl} />
                <TextInput mode="outlined" label="Phone Number" value={phone} onChangeText={setPhone} />
              </ResponsiveGrid>
              <TextInput mode="outlined" label="Notable Achievements" value={achievements} onChangeText={setAchievements} multiline numberOfLines={2} style={styles.input} />

              <SwitchRow label="Available for Student Mentorship" value={mentorship} onValueChange={setMentorship} />

              <Text variant="titleSmall" style={[styles.consentTitle, { color: colors.primary }]}>{t('alumni.consentTitle')}</Text>
              <SwitchRow label="Opt-in to appear in Student Alumni Directory" value={showInDirectory} onValueChange={setShowInDirectory} />
              <SwitchRow label="Share Company & Job Title publicly" value={shareCompanyRole} onValueChange={setShareCompanyRole} />
              <SwitchRow label="Share Email publicly (opt-in)" value={shareEmail} onValueChange={setShareEmail} />
              <SwitchRow label="Share Phone publicly (opt-in)" value={sharePhone} onValueChange={setSharePhone} />
              <SwitchRow label="Share Location publicly (opt-in)" value={shareLocation} onValueChange={setShareLocation} />
              <SwitchRow label="Share LinkedIn URL publicly (opt-in)" value={shareLinkedin} onValueChange={setShareLinkedin} />

              <Button mode="contained" buttonColor={colors.primary} textColor="#FFFFFF" loading={saving} disabled={saving} onPress={submitRegistrationOrConsent} style={styles.saveBtn}>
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
  filterInput: { marginBottom: 10 },
  muted: { textAlign: 'center', marginVertical: 12 },
  rowBetween: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  bold: { fontWeight: '700', flex: 1, minWidth: 160 },
  meta: { fontSize: 12.5, marginTop: 2 },
  achText: { marginTop: 4, fontSize: 12.5 },
  descText: { marginTop: 4, fontSize: 13 },
  statusBox: { marginBottom: 10 },
  gridSpacer: { marginTop: 8 },
  input: { marginTop: 8, marginBottom: 6 },
  consentTitle: { fontWeight: '700', marginTop: 10, marginBottom: 4 },
  saveBtn: { marginTop: 12 },
});
