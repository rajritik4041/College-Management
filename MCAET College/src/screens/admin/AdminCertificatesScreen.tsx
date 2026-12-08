import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { Button, HelperText, Text, TextInput, useTheme } from 'react-native-paper';
import { AppHeader } from '../../components/AppHeader';
import { FormSectionCard, ResponsiveContainer } from '../../components/ResponsiveLayout';
import { StatusBadge } from '../../components/StatusBadge';
import { certificateApi, documentApi } from '../../services/api';
import { normalizeApiError } from '../../services/apiClient';
import { useT } from '../../store/i18nStore';
import { PALETTE } from '../../theme/theme';
import type { CertificateRequestItem } from '../../types';
import { pickDocumentFile } from '../../utils/filePicker';

export const AdminCertificatesScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const theme = useTheme();
  const { t, tErr } = useT();
  const [requests, setRequests] = useState<CertificateRequestItem[]>([]);
  const [refMap, setRefMap] = useState<Record<string, string>>({});
  const [remarksMap, setRemarksMap] = useState<Record<string, string>>({});
  const [docIdMap, setDocIdMap] = useState<Record<string, string>>({});
  const [docNameMap, setDocNameMap] = useState<Record<string, string>>({});
  const [refreshing, setRefreshing] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const loadData = useCallback(async () => {
    setErr('');
    try {
      const list = await certificateApi.listAdminRequests();
      setRequests(list || []);
    } catch (e) {
      setErr(tErr(normalizeApiError(e).message));
    } finally {
      setRefreshing(false);
    }
  }, [tErr]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const uploadSignedCertificatePdf = async (req: CertificateRequestItem) => {
    setErr('');
    try {
      const picked = await pickDocumentFile();
      if (!picked) return;
      const uploaded = await documentApi.uploadDocument('issued_certificate', picked, undefined, undefined, {
        document_title: `Signed ${req.certificate_type} (${req.application_number})`,
      });
      setDocIdMap(p => ({ ...p, [req.id]: uploaded.id }));
      setDocNameMap(p => ({ ...p, [req.id]: picked.name }));
      setMsg(`Official signed PDF uploaded (${picked.name}). Now click Issue Certificate.`);
    } catch (e) {
      setErr(tErr(normalizeApiError(e).message));
    }
  };

  const reviewCertificate = async (req: CertificateRequestItem, decision: 'Approved' | 'Issued' | 'Rejected') => {
    setErr('');
    setMsg('');
    try {
      await certificateApi.reviewOrIssue(req.id, {
        decision,
        remarks: remarksMap[req.id] || '',
        official_ref_no: refMap[req.id] || undefined,
        issued_certificate_doc_id: decision === 'Issued' ? docIdMap[req.id] : undefined,
      });
      setMsg(`${req.application_number} updated to ${decision}.`);
      await loadData();
    } catch (e) {
      setErr(tErr(normalizeApiError(e).message));
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <AppHeader title={t('cert.title')} onBack={navigation.canGoBack() ? () => navigation.goBack() : undefined} rightActionIcon="refresh" onRightAction={loadData} />
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadData(); }} />}
      >
        <ResponsiveContainer size="medium">
          {err ? <HelperText type="error" visible>{err}</HelperText> : null}
          {msg ? <HelperText type="info" visible style={{ color: PALETTE.success }}>{msg}</HelperText> : null}

          <FormSectionCard
            title="Certificate Verification & Issuance Queue"
            subtitle="Official signed PDF must be uploaded by authorized staff before issuing a certificate."
          >
            {requests.length === 0 ? (
              <Text style={styles.muted}>{t('common.noData')}</Text>
            ) : (
              requests.map(r => (
                <View key={r.id} style={styles.itemCard}>
                  <View style={styles.rowBetween}>
                    <Text style={styles.bold}>{r.certificate_type} — {r.application_number}</Text>
                    <StatusBadge status={r.status} />
                  </View>
                  <Text style={styles.meta}>Student: {r.student_name || 'Student'} ({r.enrollment_number || ''})</Text>
                  <Text style={styles.meta}>Purpose: {r.purpose}</Text>
                  <TextInput mode="outlined" label="Official Reference No." value={refMap[r.id] || ''} onChangeText={v => setRefMap(p => ({ ...p, [r.id]: v }))} style={styles.input} />
                  <TextInput mode="outlined" label={t('common.remarks')} value={remarksMap[r.id] || ''} onChangeText={v => setRemarksMap(p => ({ ...p, [r.id]: v }))} style={styles.input} />

                  <View style={styles.rowGap}>
                    <Button mode="outlined" icon="file-upload" onPress={() => uploadSignedCertificatePdf(r)}>
                      {docNameMap[r.id] ? `Signed PDF: ${docNameMap[r.id]}` : 'Upload Official Signed PDF'}
                    </Button>
                    <Button mode="contained-tonal" onPress={() => reviewCertificate(r, 'Approved')}>{t('common.approve')}</Button>
                    <Button mode="contained" onPress={() => reviewCertificate(r, 'Issued')}>{t('common.issue')}</Button>
                    <Button mode="outlined" textColor={PALETTE.error} onPress={() => reviewCertificate(r, 'Rejected')}>{t('common.reject')}</Button>
                  </View>
                </View>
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
  scroll: { padding: 16, paddingBottom: 32 },
  muted: { color: PALETTE.textSecondary, textAlign: 'center', marginVertical: 12 },
  itemCard: { backgroundColor: '#F8FAFC', borderRadius: 10, padding: 12, marginBottom: 12, borderWidth: 1, borderColor: '#E2E8F0' },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  bold: { fontWeight: '700', flex: 1 },
  meta: { color: PALETTE.textSecondary, fontSize: 12.5, marginTop: 3 },
  input: { marginTop: 6 },
  rowGap: { flexDirection: 'row', gap: 8, flexWrap: 'wrap', marginTop: 10 },
});
