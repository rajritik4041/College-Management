import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { Button, Chip, HelperText, SegmentedButtons, Switch, Text, TextInput, useTheme } from 'react-native-paper';
import { AppHeader } from '../../components/AppHeader';
import { OptionSelector } from '../../components/OptionSelector';
import { FormSectionCard, ResponsiveContainer } from '../../components/ResponsiveLayout';
import { StatusBadge } from '../../components/StatusBadge';
import { documentApi, grievanceApi } from '../../services/api';
import { normalizeApiError } from '../../services/apiClient';
import { useT } from '../../store/i18nStore';
import { PALETTE } from '../../theme/theme';
import type { GrievanceTicketItem } from '../../types';
import { pickDocumentFile } from '../../utils/filePicker';

const FEEDBACK_CATEGORIES = [
  { label: 'Teaching', value: 'Teaching' },
  { label: 'Laboratory Facilities', value: 'Laboratory Facilities' },
  { label: 'Library', value: 'Library' },
  { label: 'Infrastructure', value: 'Infrastructure' },
  { label: 'Academic Services', value: 'Academic Services' },
  { label: 'General Suggestions', value: 'General Suggestions' },
];

const GRIEVANCE_CATEGORIES = [
  { label: 'Academic Issues', value: 'Academic Issues' },
  { label: 'Document Issues', value: 'Document Issues' },
  { label: 'Technical Issues', value: 'Technical Issues' },
  { label: 'Administrative Issues', value: 'Administrative Issues' },
  { label: 'Other Institutional Issues', value: 'Other Institutional Issues' },
];

const PRIORITIES = [
  { label: 'Normal', value: 'Normal' },
  { label: 'Low', value: 'Low' },
  { label: 'High', value: 'High' },
  { label: 'Urgent', value: 'Urgent' },
];

export const FeedbackGrievanceScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const theme = useTheme();
  const { t, tErr } = useT();
  const [tab, setTab] = useState('grievance');

  // Feedback form
  const [fbCat, setFbCat] = useState('Teaching');
  const [fbSubject, setFbSubject] = useState('');
  const [fbRating, setFbRating] = useState(5);
  const [fbComments, setFbComments] = useState('');
  const [fbAnon, setFbAnon] = useState(false);

  // Grievance form
  const [grvCat, setGrvCat] = useState('Academic Issues');
  const [grvSubject, setGrvSubject] = useState('');
  const [grvDesc, setGrvDesc] = useState('');
  const [grvPriority, setGrvPriority] = useState('Normal');
  const [grvDept, setGrvDept] = useState('Administration');
  const [grvAnon, setGrvAnon] = useState(false);
  const [attachDocId, setAttachDocId] = useState('');
  const [attachDocName, setAttachDocName] = useState('');

  // History / Tracking
  const [myTickets, setMyTickets] = useState<GrievanceTicketItem[]>([]);
  const [trackCode, setTrackCode] = useState('');
  const [trackedTicket, setTrackedTicket] = useState<GrievanceTicketItem | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const loadMyTickets = useCallback(async () => {
    setErr('');
    try {
      const list = await grievanceApi.listMyGrievances();
      setMyTickets(list || []);
    } catch {
      setMyTickets([]);
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadMyTickets();
  }, [loadMyTickets]);

  const submitFeedback = async () => {
    if (fbSubject.trim().length < 3 || fbComments.trim().length < 5) {
      setErr('Please fill subject and feedback comments.');
      return;
    }
    setErr('');
    setMsg('');
    setSubmitting(true);
    try {
      await grievanceApi.submitFeedback({
        category: fbCat,
        subject: fbSubject.trim(),
        rating: fbRating,
        comments: fbComments.trim(),
        is_anonymous: fbAnon,
      });
      setMsg(fbAnon ? 'Anonymous feedback recorded without storing identity.' : 'Feedback submitted.');
      setFbSubject('');
      setFbComments('');
    } catch (e) {
      setErr(tErr(normalizeApiError(e).message));
    } finally {
      setSubmitting(false);
    }
  };

  const attachEvidence = async () => {
    if (grvAnon) return;
    setErr('');
    try {
      const picked = await pickDocumentFile();
      if (!picked) return;
      const doc = await documentApi.uploadDocument('grievance_doc', picked, undefined, undefined, {
        document_title: `Grievance Evidence (${picked.name})`,
      });
      setAttachDocId(doc.id);
      setAttachDocName(picked.name);
    } catch (e) {
      setErr(tErr(normalizeApiError(e).message));
    }
  };

  const submitGrievance = async () => {
    if (grvSubject.trim().length < 3 || grvDesc.trim().length < 8) {
      setErr('Please enter a descriptive subject and issue summary.');
      return;
    }
    setErr('');
    setMsg('');
    setSubmitting(true);
    try {
      const created = await grievanceApi.createGrievance({
        category: grvCat,
        subject: grvSubject.trim(),
        description: grvDesc.trim(),
        priority: grvPriority,
        assigned_department: grvDept.trim() || 'Administration',
        attachment_doc_ids: !grvAnon && attachDocId ? [attachDocId] : [],
        is_anonymous: grvAnon,
      });
      setMsg(`Grievance submitted! Ticket ID: ${created.ticket_id}${grvAnon ? ' (Save this ID to track anonymous progress)' : ''}`);
      setGrvSubject('');
      setGrvDesc('');
      setAttachDocId('');
      setAttachDocName('');
      setTrackCode(created.ticket_id);
      await loadMyTickets();
    } catch (e) {
      setErr(tErr(normalizeApiError(e).message));
    } finally {
      setSubmitting(false);
    }
  };

  const trackNow = async () => {
    if (!trackCode.trim()) return;
    setErr('');
    try {
      const data = await grievanceApi.trackTicket(trackCode.trim());
      setTrackedTicket(data);
    } catch (e) {
      setTrackedTicket(null);
      setErr(tErr(normalizeApiError(e).message));
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <AppHeader title={t('grv.title')} onBack={navigation.canGoBack() ? () => navigation.goBack() : undefined} rightActionIcon="refresh" onRightAction={loadMyTickets} />
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadMyTickets(); }} />}
      >
        <ResponsiveContainer size="medium">
          <SegmentedButtons
            value={tab}
            onValueChange={setTab}
            buttons={[
              { value: 'grievance', label: 'Submit Grievance' },
              { value: 'feedback', label: 'Feedback' },
              { value: 'track', label: `Track (${myTickets.length})` },
            ]}
            style={{ marginBottom: 14 }}
          />

          {err ? <HelperText type="error" visible>{err}</HelperText> : null}
          {msg ? <HelperText type="info" visible style={{ color: PALETTE.success }}>{msg}</HelperText> : null}

          {tab === 'feedback' ? (
            <FormSectionCard title={t('grv.feedbackTab')}>
              <OptionSelector label="Category" value={fbCat} options={FEEDBACK_CATEGORIES} onSelect={setFbCat} />
              <TextInput mode="outlined" label="Subject / Course / Facility" value={fbSubject} onChangeText={setFbSubject} style={styles.input} />
              <Text style={{ fontWeight: '600', marginBottom: 6 }}>Rating (1 to 5)</Text>
              <View style={styles.chipRow}>
                {[1, 2, 3, 4, 5].map(star => (
                  <Chip key={star} selected={fbRating === star} onPress={() => setFbRating(star)}>
                    {star} ★
                  </Chip>
                ))}
              </View>
              <TextInput mode="outlined" label="Detailed Feedback" value={fbComments} onChangeText={setFbComments} multiline numberOfLines={3} style={styles.input} />
              <View style={styles.switchRow}>
                <Text>{t('common.anonymous')}</Text>
                <Switch value={fbAnon} onValueChange={setFbAnon} />
              </View>
              {fbAnon ? <Text style={styles.anonNote}>{t('grv.anonNotice')}</Text> : null}
              <Button mode="contained" loading={submitting} disabled={submitting} onPress={submitFeedback}>
                {t('common.submit')}
              </Button>
            </FormSectionCard>
          ) : null}

          {tab === 'grievance' ? (
            <FormSectionCard title={t('grv.grievanceTab')}>
              <OptionSelector label="Category" value={grvCat} options={GRIEVANCE_CATEGORIES} onSelect={setGrvCat} />
              <OptionSelector label="Priority" value={grvPriority} options={PRIORITIES} onSelect={setGrvPriority} />
              <TextInput mode="outlined" label="Assigned Department (e.g. Administration, CSE, Exam Cell)" value={grvDept} onChangeText={setGrvDept} style={styles.input} />
              <TextInput mode="outlined" label="Subject" value={grvSubject} onChangeText={setGrvSubject} style={styles.input} />
              <TextInput mode="outlined" label="Grievance Description" value={grvDesc} onChangeText={setGrvDesc} multiline numberOfLines={4} style={styles.input} />
              <View style={styles.switchRow}>
                <Text>{t('common.anonymous')}</Text>
                <Switch
                  value={grvAnon}
                  onValueChange={val => {
                    setGrvAnon(val);
                    if (val) {
                      setAttachDocId('');
                      setAttachDocName('');
                    }
                  }}
                />
              </View>
              {grvAnon ? (
                <Text style={styles.anonNote}>{t('grv.anonNotice')}</Text>
              ) : (
                <Button mode="outlined" icon="paperclip" onPress={attachEvidence} style={{ marginBottom: 10 }}>
                  {attachDocName ? `Attached: ${attachDocName}` : 'Attach Supporting Evidence (Optional)'}
                </Button>
              )}
              <Button mode="contained" loading={submitting} disabled={submitting} onPress={submitGrievance}>
                {t('common.submit')}
              </Button>
            </FormSectionCard>
          ) : null}

          {tab === 'track' ? (
            <>
              <FormSectionCard title={t('grv.trackTicket')}>
                <TextInput
                  mode="outlined"
                  label="Ticket ID (e.g. MCAET-GRV-XXXXXX)"
                  value={trackCode}
                  onChangeText={setTrackCode}
                  right={<TextInput.Icon icon="magnify" onPress={trackNow} />}
                  style={styles.input}
                />
                {trackedTicket ? (
                  <View style={styles.itemCard}>
                    <View style={styles.rowBetween}>
                      <Text style={styles.bold}>{trackedTicket.ticket_id} — {trackedTicket.subject}</Text>
                      <StatusBadge status={trackedTicket.status} />
                    </View>
                    <Text style={styles.meta}>Dept: {trackedTicket.assigned_department} • Priority: {trackedTicket.priority}</Text>
                    {(trackedTicket.resolution_history || []).map((h, idx) => (
                      <Text key={idx} style={styles.meta}>• [{h.status}] {h.response_message}</Text>
                    ))}
                  </View>
                ) : null}
              </FormSectionCard>

              <FormSectionCard title="My Submitted Grievance Tickets">
                {myTickets.length === 0 ? (
                  <Text style={styles.muted}>{t('common.noData')}</Text>
                ) : (
                  myTickets.map(tk => (
                    <View key={tk.id} style={styles.itemCard}>
                      <View style={styles.rowBetween}>
                        <Text style={styles.bold}>{tk.ticket_id} — {tk.subject}</Text>
                        <StatusBadge status={tk.status} />
                      </View>
                      <Text style={styles.meta}>{tk.category} • Dept: {tk.assigned_department}</Text>
                      {(tk.resolution_history || []).map((h, idx) => (
                        <Text key={idx} style={styles.meta}>• [{h.status}] {h.response_message}</Text>
                      ))}
                    </View>
                  ))
                )}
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
  chipRow: { flexDirection: 'row', gap: 6, flexWrap: 'wrap', marginBottom: 10 },
  switchRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 6 },
  anonNote: { fontSize: 12, color: PALETTE.accent, backgroundColor: '#EFF6FF', padding: 8, borderRadius: 8, marginBottom: 10 },
  itemCard: { backgroundColor: '#F8FAFC', borderRadius: 10, padding: 12, marginBottom: 10, borderWidth: 1, borderColor: '#E2E8F0' },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  bold: { fontWeight: '700', flex: 1 },
  meta: { fontSize: 12.5, color: PALETTE.textSecondary, marginTop: 3 },
  muted: { color: PALETTE.textSecondary, textAlign: 'center', marginVertical: 12 },
});
