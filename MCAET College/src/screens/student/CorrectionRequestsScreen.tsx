import React, { useCallback, useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, Card, HelperText, Text, TextInput, useTheme } from 'react-native-paper';
import { AppHeader } from '../../components/AppHeader';
import { OptionSelector } from '../../components/OptionSelector';
import { StatusBadge } from '../../components/StatusBadge';
import { studentApi } from '../../services/api';
import { normalizeApiError } from '../../services/apiClient';
import { PALETTE } from '../../theme/theme';

export const CorrectionRequestsScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const theme = useTheme();
  const [targetType, setTargetType] = useState('semester');
  const [reason, setReason] = useState('');
  const [changes, setChanges] = useState('');
  const [requests, setRequests] = useState<Array<Record<string, any>>>([]);
  const [submitting, setSubmitting] = useState(false);
  const [err, setErr] = useState('');

  const load = useCallback(async () => {
    try {
      const bundle = await studentApi.getMyRecord();
      setRequests(bundle.correction_requests || []);
    } catch (e) {
      setErr(normalizeApiError(e).message);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const submit = async () => {
    setErr('');
    setSubmitting(true);
    try {
      await studentApi.createCorrectionRequest({
        target_type: targetType,
        reason: reason.trim(),
        requested_changes: changes.trim(),
      });
      setReason('');
      setChanges('');
      await load();
    } catch (e) {
      setErr(normalizeApiError(e).message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <AppHeader title="Correction Requests" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={styles.content}>
        <Card style={[styles.card, { backgroundColor: theme.colors.surface }]}>
          <Card.Content style={{ gap: 10 }}>
            <Text variant="titleMedium" style={{ fontWeight: '700', color: PALETTE.primary }}>
              Request Correction on Verified Record
            </Text>
            <OptionSelector
              label="Record Section"
              value={targetType}
              options={[
                { label: 'Semester Result', value: 'semester' },
                { label: 'Personal Information', value: 'personal' },
                { label: 'Admission Information', value: 'admission' },
                { label: 'Class 10th Record', value: 'tenth' },
                { label: 'Class 12th Record', value: 'twelfth' },
                { label: 'Document', value: 'document' },
              ]}
              onSelect={setTargetType}
            />
            <TextInput mode="outlined" label="Reason for Correction" value={reason} onChangeText={setReason} />
            <TextInput mode="outlined" label="Requested Changes" value={changes} onChangeText={setChanges} multiline />
            {err ? <HelperText type="error">{err}</HelperText> : null}
            <Button mode="contained" buttonColor={PALETTE.primary} loading={submitting} onPress={submit}>
              Submit Correction Request
            </Button>
          </Card.Content>
        </Card>

        {requests.map(r => (
          <Card key={r.id} style={[styles.card, { backgroundColor: theme.colors.surface }]}>
            <Card.Content>
              <View style={styles.row}>
                <Text variant="titleSmall" style={{ fontWeight: '700' }}>
                  {String(r.target_type).toUpperCase()}
                </Text>
                <StatusBadge status={r.status} />
              </View>
              <Text variant="bodySmall" style={{ marginTop: 4 }}>{r.reason}</Text>
              <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>{r.requested_changes}</Text>
              {r.review_remarks ? <Text variant="bodySmall">Admin Note: {r.review_remarks}</Text> : null}
            </Card.Content>
          </Card>
        ))}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: 16 },
  card: { borderRadius: 14, marginBottom: 12 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
});
