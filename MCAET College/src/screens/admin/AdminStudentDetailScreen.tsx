import React, { useCallback, useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, Card, HelperText, Text, TextInput } from 'react-native-paper';
import { AppHeader } from '../../components/AppHeader';
import { FormSectionCard, ResponsiveContainer, SubItemCard, useScrollBottomPadding } from '../../components/ResponsiveLayout';
import { SkeletonCard } from '../../components/SkeletonCard';
import { StatusBadge } from '../../components/StatusBadge';
import { adminApi, documentApi } from '../../services/api';
import { normalizeApiError } from '../../services/apiClient';
import { CARD_SHADOW, RADII, useAppColors } from '../../theme/theme';
import type { StudentFullBundle } from '../../types';
import { openExternalUrl } from '../../utils/downloadHelper';

export const AdminStudentDetailScreen: React.FC<{ navigation: any; route: any }> = ({ navigation, route }) => {
  const colors = useAppColors();
  const bottomPadding = useScrollBottomPadding();
  const { studentId } = route.params;
  const [bundle, setBundle] = useState<StudentFullBundle | null>(null);
  const [loading, setLoading] = useState(true);
  const [remarks, setRemarks] = useState('');
  const [regRemarks, setRegRemarks] = useState('');
  const [acting, setActing] = useState(false);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');

  const load = useCallback(async () => {
    setErr('');
    try {
      const data = await adminApi.getStudentDetail(studentId);
      setBundle(data);
    } catch (e) {
      setErr(normalizeApiError(e).message);
    } finally {
      setLoading(false);
    }
  }, [studentId]);

  useEffect(() => {
    load();
  }, [load]);

  const decide = async (decision: 'approved' | 'rejected' | 'correction_required' | 'suspended') => {
    setActing(true);
    setErr('');
    setMsg('');
    try {
      await adminApi.decideStudent(studentId, decision, remarks.trim() || `Admin ${decision}`);
      await load();
      setRemarks('');
      setMsg(`Final application decision set to ${decision}.`);
    } catch (e) {
      setErr(normalizeApiError(e).message);
    } finally {
      setActing(false);
    }
  };

  const decideRegistration = async (decision: 'approved' | 'rejected') => {
    setActing(true);
    setErr('');
    setMsg('');
    try {
      await adminApi.decideStudentRegistration(studentId, decision, regRemarks.trim());
      await load();
      setRegRemarks('');
      setMsg(`Student registration ${decision}.`);
    } catch (e) {
      setErr(normalizeApiError(e).message);
    } finally {
      setActing(false);
    }
  };

  const toggleAccountStatus = async (status: 'active' | 'suspended') => {
    setActing(true);
    setErr('');
    setMsg('');
    try {
      await adminApi.updateUserStatus(bundle!.student.user_id, status, remarks.trim() || `Admin set ${status}`);
      await load();
      setMsg(`Account ${status}.`);
    } catch (e) {
      setErr(normalizeApiError(e).message);
    } finally {
      setActing(false);
    }
  };

  const openDoc = async (docId: string) => {
    setErr('');
    try {
      const r = await documentApi.getAccessUrl(docId);
      await openExternalUrl(r.access_url);
    } catch (e) {
      setErr(normalizeApiError(e).message);
    }
  };

  const s = bundle?.student;

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <AppHeader title="Admin Student Review" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={{ paddingBottom: bottomPadding }}>
        <ResponsiveContainer size="medium">
          {loading ? (
            <SkeletonCard lines={5} />
          ) : s ? (
            <>
              <Card style={[styles.card, CARD_SHADOW, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <Card.Content style={styles.cardBody}>
                  <View style={styles.row}>
                    <View style={styles.nameWrap}>
                      <Text variant="titleLarge" style={[styles.name, { color: colors.textMain }]}>{s.full_name}</Text>
                      <Text variant="bodySmall" style={{ color: colors.textSecondary }}>
                        {s.enrollment_number} • {s.email}
                      </Text>
                    </View>
                    <View style={styles.badgeWrap}>
                      <StatusBadge status={s.application_status} />
                      {s.approval_status ? <StatusBadge status={s.approval_status} /> : null}
                    </View>
                  </View>
                  <Text variant="bodySmall" style={{ color: colors.textMain }}>
                    {s.department_code} • {s.programme_code} • Year {s.current_academic_year} • Sem {s.current_semester} • Sec {s.section_name}
                  </Text>
                  {s.professor_remarks ? (
                    <Text variant="bodySmall" style={{ color: colors.textSecondary }}>
                      Professor Remarks: {s.professor_remarks}
                    </Text>
                  ) : null}
                </Card.Content>
              </Card>

              <FormSectionCard
                title="Portal Account Approval & Activation"
                subtitle={`Registration Approval Status: ${s.approval_status || 'APPROVED'}`}>
                <TextInput
                  mode="outlined"
                  label="Registration / Account Action Remarks"
                  value={regRemarks}
                  onChangeText={setRegRemarks}
                  style={styles.input}
                />
                <View style={styles.btnRow}>
                  <Button
                    mode="contained"
                    buttonColor={colors.success}
                    textColor="#FFFFFF"
                    loading={acting}
                    onPress={() => decideRegistration('approved')}
                    style={styles.flexBtn}>
                    Approve Registration
                  </Button>
                  <Button
                    mode="outlined"
                    textColor={colors.error}
                    loading={acting}
                    onPress={() => decideRegistration('rejected')}
                    style={styles.flexBtn}>
                    Reject Registration
                  </Button>
                </View>
                <View style={[styles.btnRow, styles.btnRowSpacer]}>
                  <Button mode="outlined" onPress={() => toggleAccountStatus('active')} style={styles.flexBtn}>
                    Activate Account
                  </Button>
                  <Button mode="outlined" textColor={colors.error} onPress={() => toggleAccountStatus('suspended')} style={styles.flexBtn}>
                    Suspend Account
                  </Button>
                </View>
              </FormSectionCard>

              {(bundle?.semester_results?.length || 0) > 0 && (
                <FormSectionCard title={`Semester Academic Records (${bundle?.semester_results?.length})`}>
                  {(bundle?.semester_results || []).map(sem => (
                    <SubItemCard key={sem.id}>
                      <View style={styles.row}>
                        <View style={styles.nameWrap}>
                          <Text variant="bodyMedium" style={[styles.bold, { color: colors.textMain }]}>
                            Sem {sem.semester_number} ({sem.academic_session}) — {sem.result_status}
                          </Text>
                          <Text variant="labelSmall" style={{ color: colors.textSecondary }}>
                            SGPA: {sem.sgpa} • CGPA: {sem.cgpa}
                          </Text>
                        </View>
                        {sem.marksheet_doc_id ? (
                          <Button compact mode="outlined" onPress={() => openDoc(sem.marksheet_doc_id!)}>
                            Marksheet
                          </Button>
                        ) : null}
                      </View>
                    </SubItemCard>
                  ))}
                </FormSectionCard>
              )}

              <FormSectionCard title={`Documents (${bundle?.documents?.length || 0})`}>
                {(bundle?.documents || []).length === 0 ? (
                  <Text variant="bodySmall" style={{ color: colors.textSecondary }}>No uploaded documents yet.</Text>
                ) : (
                  (bundle?.documents || []).map(doc => (
                    <SubItemCard key={doc.id}>
                      <View style={styles.row}>
                        <View style={styles.nameWrap}>
                          <Text variant="bodySmall" style={[styles.bold, { color: colors.textMain }]}>
                            {doc.document_title || doc.document_type.replace(/_/g, ' ').toUpperCase()}: {doc.original_filename}
                          </Text>
                          <Text variant="labelSmall" style={{ color: colors.textSecondary }}>
                            Status: {doc.verification_status}
                          </Text>
                        </View>
                        <Button compact mode="outlined" onPress={() => openDoc(doc.id)}>
                          View
                        </Button>
                      </View>
                    </SubItemCard>
                  ))
                )}
              </FormSectionCard>

              <FormSectionCard title="Final Administrative Decision">
                <TextInput mode="outlined" label="Administrative Remarks" value={remarks} onChangeText={setRemarks} multiline style={styles.input} />
                {err ? <HelperText type="error">{err}</HelperText> : null}
                {msg ? <Text style={[styles.msg, { color: colors.success }]}>{msg}</Text> : null}
                <View style={styles.btnRow}>
                  <Button mode="contained" buttonColor={colors.success} textColor="#FFFFFF" loading={acting} onPress={() => decide('approved')} style={styles.flexBtn}>
                    Final Approve
                  </Button>
                  <Button mode="contained" buttonColor={colors.warning} textColor="#FFFFFF" loading={acting} onPress={() => decide('correction_required')} style={styles.flexBtn}>
                    Correction
                  </Button>
                </View>
                <View style={[styles.btnRow, styles.btnRowSpacer]}>
                  <Button mode="outlined" textColor={colors.error} loading={acting} onPress={() => decide('rejected')} style={styles.flexBtn}>
                    Reject
                  </Button>
                  <Button mode="outlined" textColor={colors.error} loading={acting} onPress={() => decide('suspended')} style={styles.flexBtn}>
                    Suspend
                  </Button>
                </View>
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
  card: { borderRadius: RADII.lg, marginBottom: 12, borderWidth: 1 },
  cardBody: { gap: 6 },
  row: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  nameWrap: { flex: 1, minWidth: 180 },
  name: { fontWeight: '700' },
  bold: { fontWeight: '600' },
  badgeWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  input: { marginBottom: 10 },
  btnRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  btnRowSpacer: { marginTop: 8 },
  flexBtn: { flex: 1, minWidth: 140 },
  msg: { fontWeight: '600', marginBottom: 8 },
});
