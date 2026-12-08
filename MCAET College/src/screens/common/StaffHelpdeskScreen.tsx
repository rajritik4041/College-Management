import React, { useCallback, useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, Card, Chip, Dialog, HelperText, Portal, Searchbar, Switch, Text, TextInput, useTheme } from 'react-native-paper';
import { AppHeader } from '../../components/AppHeader';
import { EmptyState } from '../../components/EmptyState';
import { OptionSelector } from '../../components/OptionSelector';
import { ResponsiveContainer } from '../../components/ResponsiveLayout';
import { StatusBadge } from '../../components/StatusBadge';
import { helpdeskApi } from '../../services/api';
import { normalizeApiError } from '../../services/apiClient';
import { PALETTE } from '../../theme/theme';
import type { SupportTicketItem } from '../../types';

export const StaffHelpdeskScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const theme = useTheme();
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
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <AppHeader
        title="Student Helpdesk Queue"
        onBack={navigation.canGoBack() ? () => navigation.goBack() : undefined}
      />
      <ScrollView contentContainerStyle={{ paddingBottom: 32 }}>
        <ResponsiveContainer size="wide">
          <Searchbar
            placeholder="Search Ticket ID, enrollment, student name..."
            value={search}
            onChangeText={setSearch}
            onSubmitEditing={load}
            style={{ marginBottom: 8 }}
          />
          <View style={styles.chipRow}>
            {['', 'Pending', 'Under Review', 'Approved', 'Rejected', 'Resolved'].map(st => (
              <Chip key={st || 'ALL'} selected={statusFilter === st} onPress={() => setStatusFilter(st)}>
                {st || 'All Tickets'}
              </Chip>
            ))}
          </View>
          {err ? <HelperText type="error">{err}</HelperText> : null}
          {msg ? <Text style={{ color: PALETTE.success, fontWeight: '600', marginBottom: 8 }}>{msg}</Text> : null}

          {tickets.length === 0 ? (
            <EmptyState icon="lifebuoy" title="No Support Tickets Found" description="Student requests within your scope will appear here." />
          ) : (
            tickets.map(t => (
              <Card key={t.id} style={[styles.card, { backgroundColor: theme.colors.surface }]}>
                <Card.Content style={{ gap: 6 }}>
                  <View style={styles.row}>
                    <View style={{ flex: 1 }}>
                      <Text variant="titleSmall" style={{ fontWeight: '700', color: PALETTE.primary }}>
                        {t.ticket_id} • {t.category}
                      </Text>
                      <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
                        {t.student_name} ({t.enrollment_number}) • {t.department_code} • Authority: {t.assigned_authority.toUpperCase()}
                      </Text>
                    </View>
                    <StatusBadge status={t.status.toLowerCase().replace(/\s+/g, '_')} />
                  </View>
                  <Text variant="bodyMedium" style={{ fontWeight: '600' }}>{t.subject}</Text>
                  <Text variant="bodySmall">{t.description}</Text>
                  {t.requested_value ? (
                    <Text variant="labelSmall" style={{ color: PALETTE.accent }}>
                      Requested Change Value: {t.requested_value}
                    </Text>
                  ) : null}
                  {t.response_text ? (
                    <Text variant="labelSmall" style={{ color: PALETTE.success }}>
                      Latest Response: {t.response_text}
                    </Text>
                  ) : null}
                  <Button
                    mode="contained-tonal"
                    compact
                    style={{ alignSelf: 'flex-start', marginTop: 4 }}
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
        <Dialog visible={Boolean(reviewing)} onDismiss={() => setReviewing(null)} style={{ maxWidth: 500, alignSelf: 'center', width: '92%' }}>
          <Dialog.Title>Review Ticket {reviewing?.ticket_id}</Dialog.Title>
          <Dialog.Content style={{ gap: 10 }}>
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
              <View style={styles.applyRow}>
                <Text variant="bodySmall" style={{ flex: 1 }}>
                  Apply change &quot;{reviewing.requested_value}&quot; to verified record?
                </Text>
                <Switch value={applyChange} onValueChange={setApplyChange} />
              </View>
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
            <Button mode="contained" buttonColor={PALETTE.primary} loading={saving} onPress={submitReview}>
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
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 12 },
  card: { borderRadius: 12, borderWidth: 1, borderColor: PALETTE.border, marginBottom: 10 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 },
  applyRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
});
