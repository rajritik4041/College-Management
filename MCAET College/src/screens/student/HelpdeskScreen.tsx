import React, { useCallback, useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, Card, Divider, HelperText, Text, TextInput, useTheme } from 'react-native-paper';
import { AppHeader } from '../../components/AppHeader';
import { OptionSelector } from '../../components/OptionSelector';
import { FormSectionCard, ResponsiveContainer, ResponsiveGrid } from '../../components/ResponsiveLayout';
import { StatusBadge } from '../../components/StatusBadge';
import { documentApi, helpdeskApi } from '../../services/api';
import { normalizeApiError } from '../../services/apiClient';
import { PALETTE } from '../../theme/theme';
import type { SupportTicketItem } from '../../types';
import { pickDocumentFile, PickedFile } from '../../utils/filePicker';

const HELPDESK_CATEGORIES = [
  'Name correction',
  "Father's Name correction",
  "Mother's Name correction",
  'Enrollment correction',
  'Department correction',
  'Programme correction',
  'Date of Birth correction',
  'Address correction',
  'Document replacement',
  'Academic record correction',
  'Technical support',
  'Other',
].map(c => ({ label: c, value: c }));

export const HelpdeskScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const theme = useTheme();
  const [category, setCategory] = useState('Name correction');
  const [subject, setSubject] = useState('');
  const [requestedValue, setRequestedValue] = useState('');
  const [description, setDescription] = useState('');
  const [pickedFile, setPickedFile] = useState<PickedFile | null>(null);
  const [tickets, setTickets] = useState<SupportTicketItem[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');

  const load = useCallback(async () => {
    try {
      const list = await helpdeskApi.listMyTickets();
      setTickets(list);
    } catch (e) {
      setErr(normalizeApiError(e).message);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleSubmit = async () => {
    setErr('');
    setMsg('');
    if (subject.trim().length < 3 || description.trim().length < 5) {
      setErr('Subject (min 3 chars) and detailed description (min 5 chars) are required.');
      return;
    }
    setSubmitting(true);
    try {
      let docId: string | undefined;
      if (pickedFile) {
        const uploaded = await documentApi.uploadDocument('support_attachment', pickedFile);
        docId = uploaded.id;
      }
      const created = await helpdeskApi.createTicket({
        category,
        subject: subject.trim(),
        description: description.trim(),
        requested_value: requestedValue.trim() || undefined,
        supporting_doc_id: docId,
      });
      setSubject('');
      setDescription('');
      setRequestedValue('');
      setPickedFile(null);
      setMsg(`Ticket ${created.ticket_id} submitted! Verified records update only after authorized approval.`);
      await load();
    } catch (e) {
      setErr(normalizeApiError(e).message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <AppHeader title="Student Helpdesk & Support" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={{ paddingBottom: 32 }} keyboardShouldPersistTaps="handled">
        <ResponsiveContainer size="medium">
          <FormSectionCard
            title="Raise Support / Record Correction Ticket"
            subtitle="Verified identity and academic records are NEVER modified directly on submission. Changes apply only after Faculty/Admin approval.">
            <View style={{ gap: 10 }}>
              <OptionSelector label="Request Category" value={category} options={HELPDESK_CATEGORIES} onSelect={setCategory} />
              <ResponsiveGrid>
                <TextInput mode="outlined" label="Ticket Subject" value={subject} onChangeText={setSubject} />
                <TextInput
                  mode="outlined"
                  label="Requested Updated Value (if applicable)"
                  placeholder="e.g. Correct Name / DOB / Address"
                  value={requestedValue}
                  onChangeText={setRequestedValue}
                />
              </ResponsiveGrid>
              <TextInput
                mode="outlined"
                label="Detailed Description"
                multiline
                numberOfLines={3}
                value={description}
                onChangeText={setDescription}
              />
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <Button
                  mode="outlined"
                  icon="paperclip"
                  onPress={async () => {
                    const p = await pickDocumentFile();
                    if (p) setPickedFile(p);
                  }}>
                  {pickedFile ? `Attached: ${pickedFile.name}` : 'Attach Supporting PDF/Image'}
                </Button>
              </View>
              {err ? <HelperText type="error">{err}</HelperText> : null}
              {msg ? <Text style={{ color: PALETTE.success, fontWeight: '600' }}>{msg}</Text> : null}
              <Button mode="contained" buttonColor={PALETTE.primary} loading={submitting} disabled={submitting} onPress={handleSubmit}>
                Submit Helpdesk Ticket
              </Button>
            </View>
          </FormSectionCard>

          <FormSectionCard title={`My Helpdesk Tickets (${tickets.length})`}>
            {tickets.length === 0 ? (
              <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
                No support or correction tickets raised yet.
              </Text>
            ) : (
              tickets.map(t => (
                <Card key={t.id} style={[styles.card, { backgroundColor: theme.colors.background }]}>
                  <Card.Content style={{ gap: 6 }}>
                    <View style={styles.row}>
                      <View style={{ flex: 1 }}>
                        <Text variant="titleSmall" style={{ fontWeight: '700', color: PALETTE.primary }}>
                          {t.ticket_id} • {t.category}
                        </Text>
                        <Text variant="bodyMedium" style={{ fontWeight: '600' }}>{t.subject}</Text>
                      </View>
                      <StatusBadge status={t.status.toLowerCase().replace(/\s+/g, '_')} />
                    </View>
                    <Text variant="bodySmall">{t.description}</Text>
                    {t.requested_value ? (
                      <Text variant="labelSmall" style={{ color: PALETTE.accent }}>
                        Requested Value: {t.requested_value}
                      </Text>
                    ) : null}
                    <Text variant="labelSmall" style={{ color: theme.colors.onSurfaceVariant }}>
                      Assigned Authority: {t.assigned_authority.toUpperCase()} • Submitted {new Date(t.created_at).toLocaleDateString()}
                    </Text>
                    {t.response_text ? (
                      <Text variant="bodySmall" style={{ color: PALETTE.success, fontWeight: '600' }}>
                        Authority Response: {t.response_text}
                      </Text>
                    ) : null}
                    <Divider />
                    {(t.history || []).map((h: any, idx: number) => (
                      <Text key={idx} variant="labelSmall" style={{ color: theme.colors.onSurfaceVariant }}>
                        • {h.to_status} ({h.actor_role}) — {h.note}
                      </Text>
                    ))}
                  </Card.Content>
                </Card>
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
  card: { borderRadius: 12, borderWidth: 1, borderColor: PALETTE.border, marginBottom: 10 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 },
});
