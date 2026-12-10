import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { Button, Chip, HelperText, Text, TextInput } from 'react-native-paper';
import { AppHeader } from '../../components/AppHeader';
import {
  FormSectionCard,
  ResponsiveContainer,
  SubItemCard,
  useScrollBottomPadding,
} from '../../components/ResponsiveLayout';
import { StatusBadge } from '../../components/StatusBadge';
import { documentApi, scholarshipApi } from '../../services/api';
import { normalizeApiError } from '../../services/apiClient';
import { useT } from '../../store/i18nStore';
import { useAppColors } from '../../theme/theme';
import type { ScholarshipItem } from '../../types';
import { pickDocumentFile } from '../../utils/filePicker';

export const ScholarshipsScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const colors = useAppColors();
  const bottomPadding = useScrollBottomPadding();
  const { t, tErr } = useT();
  const [items, setItems] = useState<ScholarshipItem[]>([]);
  const [statementMap, setStatementMap] = useState<Record<string, string>>({});
  const [incomeMap, setIncomeMap] = useState<Record<string, string>>({});
  const [docIdMap, setDocIdMap] = useState<Record<string, string>>({});
  const [docNameMap, setDocNameMap] = useState<Record<string, string>>({});
  const [applyingId, setApplyingId] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const loadData = useCallback(async () => {
    setErr('');
    try {
      const data = await scholarshipApi.listScholarships();
      setItems(data || []);
    } catch (e) {
      setErr(tErr(normalizeApiError(e).message));
    } finally {
      setRefreshing(false);
    }
  }, [tErr]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const attachSupportingDoc = async (scholarshipId: string) => {
    setErr('');
    try {
      const picked = await pickDocumentFile();
      if (!picked) return;
      const uploaded = await documentApi.uploadDocument('scholarship_doc', picked, undefined, undefined, {
        document_title: `Scholarship Document (${picked.name})`,
      });
      setDocIdMap(prev => ({ ...prev, [scholarshipId]: uploaded.id }));
      setDocNameMap(prev => ({ ...prev, [scholarshipId]: picked.name }));
      setMsg(`Uploaded supporting document: ${picked.name}`);
    } catch (e) {
      setErr(tErr(normalizeApiError(e).message));
    }
  };

  const applyNow = async (scholarshipId: string) => {
    const docId = docIdMap[scholarshipId];
    if (!docId) {
      setErr('Please upload a supporting scholarship PDF/image first.');
      return;
    }
    setErr('');
    setMsg('');
    setApplyingId(scholarshipId);
    try {
      await scholarshipApi.apply(scholarshipId, {
        supporting_doc_ids: [docId],
        statement: statementMap[scholarshipId] || '',
        declared_family_income: incomeMap[scholarshipId] ? Number(incomeMap[scholarshipId]) : undefined,
      });
      setMsg('Scholarship application submitted for verification.');
      await loadData();
    } catch (e) {
      setErr(tErr(normalizeApiError(e).message));
    } finally {
      setApplyingId('');
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <AppHeader
        title={t('sch.title')}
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

          {items.length === 0 ? (
            <FormSectionCard title={t('sch.title')}>
              <Text style={[styles.muted, { color: colors.textSecondary }]}>{t('common.noData')}</Text>
            </FormSectionCard>
          ) : (
            items.map(sch => {
              const adv = sch.eligibility_advisory;
              const app = sch.my_application;
              return (
                <FormSectionCard key={sch.id} title={sch.title} subtitle={`${sch.provider} • Window: ${sch.opening_date} to ${sch.closing_date}`}>
                  <View style={styles.chipRow}>
                    <Chip compact>Min CGPA: {sch.min_cgpa}</Chip>
                    <Chip compact>{sch.status}</Chip>
                  </View>
                  <Text style={[styles.desc, { color: colors.textMain }]}>{sch.description}</Text>
                  <Text style={[styles.meta, { color: colors.textSecondary }]}>Criteria: {sch.eligibility_criteria}</Text>
                  {sch.required_documents?.length ? (
                    <Text style={[styles.meta, { color: colors.textSecondary }]}>Required Docs: {sch.required_documents.join(', ')}</Text>
                  ) : null}

                  {adv ? (
                    <View style={[styles.advBox, { backgroundColor: colors.warningSoft, borderColor: colors.warningBorder }]}>
                      <Text style={[styles.advTitle, { color: colors.warning }]}>{t('sch.advisoryNote')}</Text>
                      <Text style={[styles.meta, { color: colors.textMain }]}>
                        Profile Complete: {adv.profile_verified_complete ? 'Yes' : 'Incomplete (Manual verification required)'}
                        {adv.current_cgpa != null ? ` • CGPA: ${adv.current_cgpa}` : ''}
                      </Text>
                      {adv.advisory_notes?.map((note, idx) => (
                        <Text key={idx} style={[styles.advWarn, { color: colors.warning }]}>• {note}</Text>
                      ))}
                    </View>
                  ) : null}

                  {app ? (
                    <SubItemCard style={styles.appBox}>
                      <View style={styles.rowBetween}>
                        <Text style={[styles.bold, { color: colors.textMain }]}>Application Submitted</Text>
                        <StatusBadge status={app.status} />
                      </View>
                      {app.rejection_reason ? <Text style={[styles.rejText, { color: colors.error }]}>Reason: {app.rejection_reason}</Text> : null}
                      {app.remarks ? <Text style={[styles.meta, { color: colors.textSecondary }]}>Remarks: {app.remarks}</Text> : null}
                    </SubItemCard>
                  ) : (
                    <View style={styles.applyForm}>
                      <TextInput
                        mode="outlined"
                        label="Annual Family Income (INR, optional)"
                        keyboardType="numeric"
                        value={incomeMap[sch.id] || ''}
                        onChangeText={v => setIncomeMap(p => ({ ...p, [sch.id]: v }))}
                      />
                      <TextInput
                        mode="outlined"
                        label="Applicant Statement"
                        value={statementMap[sch.id] || ''}
                        onChangeText={v => setStatementMap(p => ({ ...p, [sch.id]: v }))}
                      />
                      <View style={styles.rowBetween}>
                        <Button mode="outlined" icon="paperclip" onPress={() => attachSupportingDoc(sch.id)}>
                          {docNameMap[sch.id] ? `Attached: ${docNameMap[sch.id]}` : 'Attach Supporting PDF'}
                        </Button>
                        <Button
                          mode="contained"
                          buttonColor={colors.primary}
                          textColor="#FFFFFF"
                          loading={applyingId === sch.id}
                          disabled={applyingId === sch.id}
                          onPress={() => applyNow(sch.id)}>
                          {t('sch.applyNow')}
                        </Button>
                      </View>
                    </View>
                  )}
                </FormSectionCard>
              );
            })
          )}
        </ResponsiveContainer>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  muted: { textAlign: 'center', marginVertical: 12 },
  chipRow: { flexDirection: 'row', gap: 6, flexWrap: 'wrap', marginBottom: 6 },
  desc: { fontSize: 13.5, marginBottom: 4 },
  meta: { fontSize: 12.5, marginTop: 2 },
  advBox: { borderRadius: 8, padding: 10, marginTop: 8, borderWidth: 1, gap: 2 },
  advTitle: { fontWeight: '700', fontSize: 12.5 },
  advWarn: { fontSize: 12, marginTop: 2 },
  appBox: { marginTop: 10, marginBottom: 0 },
  applyForm: { marginTop: 10, gap: 8 },
  bold: { fontWeight: '700', flex: 1, minWidth: 150 },
  rejText: { marginTop: 4 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
});
