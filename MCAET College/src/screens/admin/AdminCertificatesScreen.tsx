import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { Button, HelperText, Text, TextInput } from 'react-native-paper';
import { AppHeader } from '../../components/AppHeader';
import {
  FormSectionCard,
  ResponsiveContainer,
  ResponsiveGrid,
  SubItemCard,
  useScrollBottomPadding,
} from '../../components/ResponsiveLayout';
import { StatusBadge } from '../../components/StatusBadge';
import { certificateApi, documentApi } from '../../services/api';
import { normalizeApiError } from '../../services/apiClient';
import { useT } from '../../store/i18nStore';
import { useAppColors } from '../../theme/theme';
import type { CertificateRequestItem } from '../../types';
import { pickDocumentFile } from '../../utils/filePicker';

export const AdminCertificatesScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const colors = useAppColors();
  const bottomPadding = useScrollBottomPadding();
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
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <AppHeader
        title={t('cert.title')}
        onBack={navigation.canGoBack() ? () => navigation.goBack() : undefined}
        rightActionIcon="refresh"
        onRightAction={loadData}
      />
      <ScrollView
        contentContainerStyle={{ paddingBottom: bottomPadding }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadData(); }} />}>
        <ResponsiveContainer size="medium">
          {err ? <HelperText type="error" visible>{err}</HelperText> : null}
          {msg ? <HelperText type="info" visible style={{ color: colors.success }}>{msg}</HelperText> : null}

          <FormSectionCard
            title="Certificate Verification & Issuance Queue"
            subtitle="Official signed PDF must be uploaded by authorized staff before issuing a certificate.">
            {requests.length === 0 ? (
              <Text style={[styles.muted, { color: colors.textSecondary }]}>{t('common.noData')}</Text>
            ) : (
              requests.map(r => (
                <SubItemCard key={r.id}>
                  <View style={styles.rowBetween}>
                    <Text style={[styles.bold, { color: colors.textMain }]}>{r.certificate_type} — {r.application_number}</Text>
                    <StatusBadge status={r.status} />
                  </View>
                  <Text style={[styles.meta, { color: colors.textSecondary }]}>
                    Student: {r.student_name || 'Student'} ({r.enrollment_number || ''})
                  </Text>
                  <Text style={[styles.meta, { color: colors.textSecondary }]}>Purpose: {r.purpose}</Text>
                  <ResponsiveGrid columns={2} minItemWidth={210} style={styles.inputGrid}>
                    <TextInput mode="outlined" label="Official Reference No." value={refMap[r.id] || ''} onChangeText={v => setRefMap(p => ({ ...p, [r.id]: v }))} />
                    <TextInput mode="outlined" label={t('common.remarks')} value={remarksMap[r.id] || ''} onChangeText={v => setRemarksMap(p => ({ ...p, [r.id]: v }))} />
                  </ResponsiveGrid>

                  <View style={styles.rowGap}>
                    <Button mode="outlined" icon="file-upload" onPress={() => uploadSignedCertificatePdf(r)}>
                      {docNameMap[r.id] ? `Signed PDF: ${docNameMap[r.id]}` : 'Upload Official Signed PDF'}
                    </Button>
                    <Button mode="contained-tonal" onPress={() => reviewCertificate(r, 'Approved')}>{t('common.approve')}</Button>
                    <Button mode="contained" buttonColor={colors.primary} textColor="#FFFFFF" onPress={() => reviewCertificate(r, 'Issued')}>{t('common.issue')}</Button>
                    <Button mode="outlined" textColor={colors.error} onPress={() => reviewCertificate(r, 'Rejected')}>{t('common.reject')}</Button>
                  </View>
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
  muted: { textAlign: 'center', marginVertical: 12 },
  rowBetween: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  bold: { fontWeight: '700', flex: 1, minWidth: 160 },
  meta: { fontSize: 12.5, marginTop: 3 },
  inputGrid: { marginTop: 8 },
  rowGap: { flexDirection: 'row', gap: 8, flexWrap: 'wrap', marginTop: 10 },
});
