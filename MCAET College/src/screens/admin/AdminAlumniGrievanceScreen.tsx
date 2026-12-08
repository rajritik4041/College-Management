import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { Button, Chip, HelperText, SegmentedButtons, Text, TextInput, useTheme } from 'react-native-paper';
import { AppHeader } from '../../components/AppHeader';
import { OptionSelector } from '../../components/OptionSelector';
import { FormSectionCard, ResponsiveContainer } from '../../components/ResponsiveLayout';
import { StatusBadge } from '../../components/StatusBadge';
import { alumniApi, grievanceApi } from '../../services/api';
import { normalizeApiError } from '../../services/apiClient';
import { useAuthStore } from '../../store/authStore';
import { useT } from '../../store/i18nStore';
import { PALETTE } from '../../theme/theme';
import type { AlumniItem, GrievanceTicketItem } from '../../types';

const GRV_STATUS_OPTS = [
  { label: 'In Review', value: 'In Review' },
  { label: 'Action Taken', value: 'Action Taken' },
  { label: 'Resolved', value: 'Resolved' },
  { label: 'Closed', value: 'Closed' },
];

export const AdminAlumniGrievanceScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const theme = useTheme();
  const user = useAuthStore(s => s.user);
  const isAdmin = user?.role === 'admin';
  const { t, tErr } = useT();

  const [tab, setTab] = useState('grievances');
  const [grievances, setGrievances] = useState<GrievanceTicketItem[]>([]);
  const [feedbackData, setFeedbackData] = useState<{ items: any[]; summary: Record<string, any> } | null>(null);
  const [alumniList, setAlumniList] = useState<AlumniItem[]>([]);
  const [events, setEvents] = useState<any[]>([]);

  const [statusMap, setStatusMap] = useState<Record<string, string>>({});
  const [respMap, setRespMap] = useState<Record<string, string>>({});
  const [evtTitle, setEvtTitle] = useState('');
  const [evtDate, setEvtDate] = useState('2026-12-20');
  const [evtVenue, setEvtVenue] = useState('MCAET Auditorium');
  const [evtDesc, setEvtDesc] = useState('');

  const [refreshing, setRefreshing] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const loadAll = useCallback(async () => {
    setErr('');
    try {
      const grv = await grievanceApi.listStaffGrievances();
      setGrievances(grv || []);
      if (isAdmin) {
        const [fb, alum, evts] = await Promise.all([
          grievanceApi.listFeedback(),
          alumniApi.listDirectory(),
          alumniApi.listEvents(),
        ]);
        setFeedbackData(fb);
        setAlumniList(alum || []);
        setEvents(evts || []);
      }
    } catch (e) {
      setErr(tErr(normalizeApiError(e).message));
    } finally {
      setRefreshing(false);
    }
  }, [isAdmin, tErr]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const respondTicket = async (tk: GrievanceTicketItem) => {
    const response_message = (respMap[tk.id] || '').trim();
    if (!response_message) {
      setErr('Please enter a response note.');
      return;
    }
    setErr('');
    setMsg('');
    try {
      await grievanceApi.respondGrievance(tk.id, {
        status: statusMap[tk.id] || 'Resolved',
        response_message,
      });
      setMsg(`Updated grievance ${tk.ticket_id}.`);
      setRespMap(p => ({ ...p, [tk.id]: '' }));
      await loadAll();
    } catch (e) {
      setErr(tErr(normalizeApiError(e).message));
    }
  };

  const verifyAlumnus = async (id: string, decision: 'Approved' | 'Rejected') => {
    setErr('');
    try {
      await alumniApi.verifyAlumni(id, { decision, remarks: `${decision} by Admin` });
      setMsg(`Alumni profile ${decision}.`);
      await loadAll();
    } catch (e) {
      setErr(tErr(normalizeApiError(e).message));
    }
  };

  const createAlumniEvent = async () => {
    if (!evtTitle.trim() || evtDesc.trim().length < 5) {
      setErr('Event title and description required.');
      return;
    }
    setErr('');
    try {
      await alumniApi.createEvent({
        title: evtTitle.trim(),
        event_type: 'Reunion',
        event_date: evtDate.trim(),
        venue_or_link: evtVenue.trim(),
        description: evtDesc.trim(),
      });
      setEvtTitle('');
      setEvtDesc('');
      setMsg('Alumni event published.');
      await loadAll();
    } catch (e) {
      setErr(tErr(normalizeApiError(e).message));
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <AppHeader
        title={isAdmin ? 'Grievances, Feedback & Alumni' : 'Department Grievances'}
        onBack={navigation.canGoBack() ? () => navigation.goBack() : undefined}
        rightActionIcon="refresh"
        onRightAction={loadAll}
      />
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadAll(); }} />}
      >
        <ResponsiveContainer size="medium">
          {isAdmin ? (
            <SegmentedButtons
              value={tab}
              onValueChange={setTab}
              buttons={[
                { value: 'grievances', label: `Grievances (${grievances.length})` },
                { value: 'feedback', label: 'Feedback' },
                { value: 'alumni', label: `Alumni (${alumniList.length})` },
              ]}
              style={{ marginBottom: 14 }}
            />
          ) : null}

          {err ? <HelperText type="error" visible>{err}</HelperText> : null}
          {msg ? <HelperText type="info" visible style={{ color: PALETTE.success }}>{msg}</HelperText> : null}

          {tab === 'grievances' ? (
            <FormSectionCard title={t('grv.grievanceTab')} subtitle="Anonymous grievances never expose submitter identity.">
              {grievances.length === 0 ? (
                <Text style={styles.muted}>{t('common.noData')}</Text>
              ) : (
                grievances.map(tk => (
                  <View key={tk.id} style={styles.itemCard}>
                    <View style={styles.rowBetween}>
                      <Text style={styles.bold}>{tk.ticket_id} — {tk.subject}</Text>
                      <StatusBadge status={tk.status} />
                    </View>
                    <Text style={styles.meta}>
                      {tk.category} • Dept: {tk.assigned_department} • Priority: {tk.priority} •{' '}
                      {tk.is_anonymous ? 'Anonymous' : tk.submitter_name || 'Identified'}
                    </Text>
                    {tk.description ? <Text style={{ marginTop: 4, fontSize: 13 }}>{tk.description}</Text> : null}
                    <OptionSelector
                      label="Update Status"
                      value={statusMap[tk.id] || 'Resolved'}
                      options={GRV_STATUS_OPTS}
                      onSelect={v => setStatusMap(p => ({ ...p, [tk.id]: v }))}
                    />
                    <TextInput mode="outlined" label="Official Response / Action" value={respMap[tk.id] || ''} onChangeText={v => setRespMap(p => ({ ...p, [tk.id]: v }))} style={styles.input} />
                    <Button mode="contained" onPress={() => respondTicket(tk)}>Send Response</Button>
                  </View>
                ))
              )}
            </FormSectionCard>
          ) : null}

          {tab === 'feedback' && isAdmin ? (
            <FormSectionCard title="Institutional Feedback Analytics">
              {feedbackData?.summary ? (
                <View style={styles.chipRow}>
                  {Object.entries(feedbackData.summary).map(([cat, info]: [string, any]) => (
                    <Chip key={cat}>{cat}: {info.avg_rating} ★ ({info.count})</Chip>
                  ))}
                </View>
              ) : null}
              {(feedbackData?.items || []).map(f => (
                <View key={f.id} style={styles.itemCard}>
                  <View style={styles.rowBetween}>
                    <Text style={styles.bold}>{f.category}: {f.subject}</Text>
                    <Chip compact>{f.rating} ★</Chip>
                  </View>
                  <Text style={styles.meta}>{f.is_anonymous ? 'Anonymous Submitter' : f.submitter_name}</Text>
                  <Text style={{ marginTop: 4 }}>{f.comments}</Text>
                </View>
              ))}
            </FormSectionCard>
          ) : null}

          {tab === 'alumni' && isAdmin ? (
            <>
              <FormSectionCard title="Alumni Verification Queue">
                {alumniList.map(a => (
                  <View key={a.id} style={styles.itemCard}>
                    <View style={styles.rowBetween}>
                      <Text style={styles.bold}>{a.full_name} ({a.graduation_year})</Text>
                      <StatusBadge status={a.verification_status} />
                    </View>
                    <Text style={styles.meta}>
                      {a.department_code} • Enr: {a.enrollment_number || 'N/A'} • Historical Match: {a.historical_match_found ? 'Verified Match' : 'Manual Check Needed'}
                    </Text>
                    <Text style={styles.meta}>{a.email} • {a.current_company || ''} ({a.job_title || ''})</Text>
                    <View style={styles.rowGap}>
                      <Button mode="contained" onPress={() => verifyAlumnus(a.id, 'Approved')}>{t('common.approve')}</Button>
                      <Button mode="outlined" textColor={PALETTE.error} onPress={() => verifyAlumnus(a.id, 'Rejected')}>{t('common.reject')}</Button>
                    </View>
                  </View>
                ))}
              </FormSectionCard>

              <FormSectionCard title="Publish Alumni Event">
                <TextInput mode="outlined" label="Event Title" value={evtTitle} onChangeText={setEvtTitle} style={styles.input} />
                <TextInput mode="outlined" label="Event Date (YYYY-MM-DD)" value={evtDate} onChangeText={setEvtDate} style={styles.input} />
                <TextInput mode="outlined" label="Venue or Meet Link" value={evtVenue} onChangeText={setEvtVenue} style={styles.input} />
                <TextInput mode="outlined" label="Description" value={evtDesc} onChangeText={setEvtDesc} multiline numberOfLines={2} style={styles.input} />
                <Button mode="contained" onPress={createAlumniEvent}>Publish Alumni Event</Button>
                {events.map(e => (
                  <Text key={e.id} style={styles.meta}>• {e.title} ({e.event_date} @ {e.venue_or_link})</Text>
                ))}
              </FormSectionCard>
            </>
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
  chipRow: { flexDirection: 'row', gap: 6, flexWrap: 'wrap', marginBottom: 10 },
  rowGap: { flexDirection: 'row', gap: 8, marginTop: 8 },
  bold: { fontWeight: '700', flex: 1 },
  meta: { color: PALETTE.textSecondary, fontSize: 12.5, marginTop: 3 },
});
