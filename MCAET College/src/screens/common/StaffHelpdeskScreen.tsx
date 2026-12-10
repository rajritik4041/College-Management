import React, { useCallback, useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, Card, Chip, Dialog, HelperText, Portal, Searchbar, Text, TextInput } from 'react-native-paper';
import { AppHeader } from '../../components/AppHeader';
import { EmptyState } from '../../components/EmptyState';
import { OptionSelector } from '../../components/OptionSelector';
import { ResponsiveContainer, SwitchRow, useScrollBottomPadding } from '../../components/ResponsiveLayout';
import { StatusBadge } from '../../components/StatusBadge';
import { helpdeskApi } from '../../services/api';
import { normalizeApiError } from '../../services/apiClient';
import { CARD_SHADOW, RADII, useAppColors } from '../../theme/theme';
import type { SupportTicketItem } from '../../types';

export const StaffHelpdeskScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const colors = useAppColors();
  const bottomPadding = useScrollBottomPadding();
  const [tickets, setTickets] = useState<SupportTicketItem[]>([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  const [reviewing, setReviewing] = useState<SupportTicketItem | null>(null);
  const [newStatus, setNewStatus] = useState('Approved');
  const [responseText, setResponseText] = useState('');
  const [applyChange, setApplyChange] = useState(false);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');

  const load = useCallback(async () => {
    setErr('');
    try {
      const res = await helpdeskApi.listStaffTickets({
        status: statusFilter || undefined,
        search: search.trim() || undefined,
      });
      setTickets(res.items || []);
    } catch (e) {
      setErr(normalizeApiError(e).message);
    }
  }, [statusFilter, search]);

  useEffect(() => {
    load();
  }, [load]);

  const submitReview = async () => {
    if (!reviewing) return;
    setErr('');
    setMsg('');
    if (responseText.trim().length < 2) {
      setErr('Please provide a review response.');
      return;
    }
    setSaving(true);
    try {
      await helpdeskApi.reviewTicket(reviewing.id, {
        status: newStatus,
        response_text: responseText.trim(),
        apply_requested_change: applyChange,
      });
      setMsg(`Updated ticket ${reviewing.ticket_id} to ${newStatus}.`);
      setReviewing(null);
      await load();
    } catch (e) {
      setErr(normalizeApiError(e).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <AppHeader
        title="Student Helpdesk Queue"
        onBack={navigation.canGoBack() ? () => navigation.goBack() : undefined}
      />
      <ScrollView contentContainerStyle={{ paddingBottom: bottomPadding }}>
        <ResponsiveContainer size="wide">
          <Searchbar
            placeholder="Search Ticket ID, enrollment, student name..."
            value={search}
            onChangeText={setSearch}
            onSubmitEditing={load}
            style={styles.searchBar}
          />
          <View style={styles.chipRow}>
            {['', 'Pending', 'Under Review', 'Approved', 'Rejected', 'Resolved'].map(st => (
              <Chip key={st || 'ALL'} selected={statusFilter === st} onPress={() => setStatusFilter(st)}>
                {st || 'All Tickets'}
              </Chip>
            ))}
          </View>
          {err ? <HelperText type="error">{err}</HelperText> : null}
          {msg ? <Text style={[styles.successMsg, { color: colors.success }]}>{msg}</Text> : null}

          {tickets.length === 0 ? (
            <EmptyState icon="lifebuoy" title="No Support Tickets Found" description="Student requests within your scope will appear here." />
          ) : (
            tickets.map(t => (
              <Card key={t.id} style={[styles.card, CARD_SHADOW, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <Card.Content style={styles.cardBody}>
                  <View style={styles.row}>
                    <View style={styles.titleWrap}>
                      <Text variant="titleSmall" style={[styles.ticketTitle, { color: colors.primary }]}>
                        {t.ticket_id} • {t.category}
                      </Text>
                      <Text variant="bodySmall" style={{ color: colors.textSecondary }}>
                        {t.student_name} ({t.enrollment_number}) • {t.department_code} • Authority: {t.assigned_authority.toUpperCase()}
                      </Text>
                    </View>
                    <StatusBadge status={t.status.toLowerCase().replace(/\s+/g, '_')} />
                  </View>
                  <Text variant="bodyMedium" style={[styles.subject, { color: colors.textMain }]}>{t.subject}</Text>
                  <Text variant="bodySmall" style={{ color: colors.textMain }}>{t.description}</Text>
                  {t.requested_value ? (
                    <Text variant="labelSmall" style={{ color: colors.accent }}>
                      Requested Change Value: {t.requested_value}
                    </Text>
                  ) : null}
                  {t.response_text ? (
                    <Text variant="labelSmall" style={{ color: colors.success }}>
                      Latest Response: {t.response_text}
                    </Text>
                  ) : null}
                  <Button
                    mode="contained-tonal"
                    compact
                    style={styles.reviewBtn}
                    onPress={() => {
                      setReviewing(t);
                      setNewStatus('Approved');
                      setResponseText('');
                      setApplyChange(Boolean(t.requested_value));
                    }}>
                    Review &amp; Respond
                  </Button>
                </Card.Content>
              </Card>
            ))
          )}
        </ResponsiveContainer>
      </ScrollView>

      <Portal>
        <Dialog visible={Boolean(reviewing)} onDismiss={() => setReviewing(null)} style={styles.dialog}>
          <Dialog.Title style={{ color: colors.primary, fontWeight: '700' }}>Review Ticket {reviewing?.ticket_id}</Dialog.Title>
          <Dialog.Content style={styles.dialogBody}>
            <OptionSelector
              label="Decision Status"
              value={newStatus}
              options={[
                { label: 'Under Review', value: 'Under Review' },
                { label: 'Approved', value: 'Approved' },
                { label: 'Resolved', value: 'Resolved' },
                { label: 'Rejected', value: 'Rejected' },
              ]}
              onSelect={setNewStatus}
            />
            {reviewing?.requested_value ? (
              <SwitchRow
                label={`Apply change "${reviewing.requested_value}" to verified record?`}
                value={applyChange}
                onValueChange={setApplyChange}
              />
            ) : null}
            <TextInput
              mode="outlined"
              label="Official Response Remarks *"
              multiline
              value={responseText}
              onChangeText={setResponseText}
            />
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setReviewing(null)}>Cancel</Button>
            <Button mode="contained" buttonColor={colors.primary} textColor="#FFFFFF" loading={saving} onPress={submitReview}>
              Submit Decision
            </Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  searchBar: { marginBottom: 8 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 12 },
  successMsg: { fontWeight: '600', marginBottom: 8 },
  card: { borderRadius: RADII.md, borderWidth: 1, marginBottom: 10 },
  cardBody: { gap: 6 },
  row: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 },
  titleWrap: { flex: 1, minWidth: 180 },
  ticketTitle: { fontWeight: '700' },
  subject: { fontWeight: '600' },
  reviewBtn: { alignSelf: 'flex-start', marginTop: 4 },
  dialog: { maxWidth: 500, alignSelf: 'center', width: '92%' },
  dialogBody: { gap: 10 },
});
