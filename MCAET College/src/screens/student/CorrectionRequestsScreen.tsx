import React, { useCallback, useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, Card, HelperText, Text, TextInput } from 'react-native-paper';
import { AppHeader } from '../../components/AppHeader';
import { OptionSelector } from '../../components/OptionSelector';
import { FormSectionCard, ResponsiveContainer, useScrollBottomPadding } from '../../components/ResponsiveLayout';
import { StatusBadge } from '../../components/StatusBadge';
import { studentApi } from '../../services/api';
import { normalizeApiError } from '../../services/apiClient';
import { CARD_SHADOW, RADII, useAppColors } from '../../theme/theme';

export const CorrectionRequestsScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const colors = useAppColors();
  const bottomPadding = useScrollBottomPadding();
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
    if (reason.trim().length < 3 || changes.trim().length < 2) {
      setErr('Please provide both the correction reason and requested changes.');
      return;
    }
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
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <AppHeader title="Correction Requests" onBack={navigation.canGoBack() ? () => navigation.goBack() : undefined} />
      <ScrollView contentContainerStyle={{ paddingBottom: bottomPadding }} keyboardShouldPersistTaps="handled">
        <ResponsiveContainer size="medium">
          <FormSectionCard title="Request Correction on Verified Record">
            <View style={styles.formGap}>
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
              <Button mode="contained" buttonColor={colors.primary} textColor="#FFFFFF" loading={submitting} disabled={submitting} onPress={submit}>
                Submit Correction Request
              </Button>
            </View>
          </FormSectionCard>

          {requests.map(r => (
            <Card key={r.id} style={[styles.card, CARD_SHADOW, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <Card.Content style={styles.cardBody}>
                <View style={styles.row}>
                  <Text variant="titleSmall" style={[styles.typeTitle, { color: colors.textMain }]}>
                    {String(r.target_type).toUpperCase()}
                  </Text>
                  <StatusBadge status={r.status} />
                </View>
                <Text variant="bodySmall" style={{ color: colors.textMain }}>{r.reason}</Text>
                <Text variant="bodySmall" style={{ color: colors.textSecondary }}>{r.requested_changes}</Text>
                {r.review_remarks ? <Text variant="bodySmall" style={{ color: colors.accent }}>Admin Note: {r.review_remarks}</Text> : null}
              </Card.Content>
            </Card>
          ))}
        </ResponsiveContainer>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  formGap: { gap: 10 },
  card: { borderRadius: RADII.lg, marginBottom: 12, borderWidth: 1 },
  cardBody: { gap: 4 },
  row: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  typeTitle: { fontWeight: '700', flex: 1, minWidth: 140 },
});
