import React, { useCallback, useEffect, useState } from 'react';
import { Linking, Platform, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { Button, HelperText, Text, TextInput } from 'react-native-paper';
import { AppHeader } from '../../components/AppHeader';
import { OptionSelector } from '../../components/OptionSelector';
import {
  FormSectionCard,
  ResponsiveContainer,
  SubItemCard,
  useScrollBottomPadding,
} from '../../components/ResponsiveLayout';
import { StatusBadge } from '../../components/StatusBadge';
import { certificateApi } from '../../services/api';
import { normalizeApiError } from '../../services/apiClient';
import { useT } from '../../store/i18nStore';
import { useAppColors } from '../../theme/theme';
import type { CertificateRequestItem } from '../../types';

const CERT_TYPES = [
  { label: 'Bonafide Certificate', value: 'Bonafide Certificate' },
  { label: 'Character Certificate', value: 'Character Certificate' },
  { label: 'Migration Certificate', value: 'Migration Certificate' },
  { label: 'Transfer Certificate', value: 'Transfer Certificate' },
  { label: 'Study Certificate', value: 'Study Certificate' },
  { label: 'Academic Transcript', value: 'Academic Transcript' },
  { label: 'Other Institutional Certificate', value: 'Other Institutional Certificate' },
];

export const CertificatesScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const colors = useAppColors();
  const bottomPadding = useScrollBottomPadding();
  const { t, tErr } = useT();
  const [certType, setCertType] = useState('Bonafide Certificate');
  const [purpose, setPurpose] = useState('');
  const [description, setDescription] = useState('');
  const [requests, setRequests] = useState<CertificateRequestItem[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const loadRequests = useCallback(async () => {
    setErr('');
    try {
      const data = await certificateApi.listMyRequests();
      setRequests(data || []);
    } catch (e) {
      setErr(tErr(normalizeApiError(e).message));
    } finally {
      setRefreshing(false);
    }
  }, [tErr]);

  useEffect(() => {
    loadRequests();
  }, [loadRequests]);

  const submitRequest = async () => {
    if (purpose.trim().length < 4) {
      setErr('Please enter a valid purpose (minimum 4 characters).');
      return;
    }
    setErr('');
    setMsg('');
    setSubmitting(true);
    try {
      const created = await certificateApi.requestCertificate({
        certificate_type: certType,
        purpose: purpose.trim(),
        additional_description: description.trim(),
      });
      setMsg(`Submitted request ${created.application_number}.`);
      setPurpose('');
      setDescription('');
      await loadRequests();
    } catch (e) {
      setErr(tErr(normalizeApiError(e).message));
    } finally {
      setSubmitting(false);
    }
  };

  const openIssuedCertificate = async (requestId: string) => {
    setErr('');
    try {
      const res = await certificateApi.getDownloadUrl(requestId);
      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        window.open(res.access_url, '_blank', 'noopener,noreferrer');
      } else {
        await Linking.openURL(res.access_url);
      }
    } catch (e) {
      setErr(tErr(normalizeApiError(e).message));
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <AppHeader
        title={t('cert.title')}
        onBack={navigation.canGoBack() ? () => navigation.goBack() : undefined}
        rightActionIcon="refresh"
        onRightAction={loadRequests}
      />
      <ScrollView
        contentContainerStyle={{ paddingBottom: bottomPadding }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadRequests(); }} />}>
        <ResponsiveContainer size="medium">
          {err ? <HelperText type="error" visible>{err}</HelperText> : null}
          {msg ? <HelperText type="info" visible style={{ color: colors.success }}>{msg}</HelperText> : null}

          <FormSectionCard title={t('cert.requestNew')}>
            <OptionSelector label={t('cert.type')} value={certType} options={CERT_TYPES} onSelect={setCertType} />
            <TextInput
              mode="outlined"
              label={t('cert.purpose')}
              value={purpose}
              onChangeText={setPurpose}
              placeholder="e.g., Bank Education Loan Verification / Scholarship Submission"
              style={styles.input}
            />
            <TextInput
              mode="outlined"
              label="Additional Description (Optional)"
              value={description}
              onChangeText={setDescription}
              multiline
              numberOfLines={3}
              style={styles.input}
            />
            <Button mode="contained" buttonColor={colors.primary} textColor="#FFFFFF" loading={submitting} disabled={submitting} onPress={submitRequest}>
              {t('common.submit')}
            </Button>
          </FormSectionCard>

          <FormSectionCard title="My Certificate Applications">
            {requests.length === 0 ? (
              <Text style={[styles.muted, { color: colors.textSecondary }]}>{t('common.noData')}</Text>
            ) : (
              requests.map(r => (
                <SubItemCard key={r.id}>
                  <View style={styles.rowBetween}>
                    <Text variant="titleSmall" style={[styles.bold, { color: colors.textMain }]}>{r.certificate_type}</Text>
                    <StatusBadge status={r.status} />
                  </View>
                  <Text style={[styles.appNo, { color: colors.primary }]}>{t('cert.appNo')}: {r.application_number}</Text>
                  <Text style={[styles.meta, { color: colors.textSecondary }]}>Purpose: {r.purpose}</Text>
                  {r.official_ref_no ? <Text style={[styles.meta, { color: colors.textSecondary }]}>Official Ref: {r.official_ref_no}</Text> : null}
                  {r.rejection_reason ? <Text style={[styles.rejText, { color: colors.error }]}>Reason: {r.rejection_reason}</Text> : null}
                  {r.remarks ? <Text style={[styles.meta, { color: colors.textSecondary }]}>Remarks: {r.remarks}</Text> : null}
                  {r.status === 'Issued' ? (
                    <Button
                      mode="outlined"
                      icon="download"
                      style={styles.dlBtn}
                      onPress={() => openIssuedCertificate(r.id)}>
                      {t('cert.downloadIssued')}
                    </Button>
                  ) : null}
                </SubItemCard>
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
  input: { marginBottom: 10 },
  muted: { textAlign: 'center', marginVertical: 12 },
  rowBetween: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  bold: { fontWeight: '700', flex: 1, minWidth: 160 },
  appNo: { fontWeight: '600', marginTop: 2, fontSize: 13 },
  meta: { fontSize: 13, marginTop: 3 },
  rejText: { marginTop: 4 },
  dlBtn: { marginTop: 8, alignSelf: 'flex-start' },
});
