import React, { useCallback, useEffect, useState } from 'react';
import { Linking, ScrollView, StyleSheet, View } from 'react-native';
import { Button, Card, HelperText, Text, TextInput, useTheme } from 'react-native-paper';
import { AppHeader } from '../../components/AppHeader';
import { FormSectionCard, ResponsiveContainer } from '../../components/ResponsiveLayout';
import { SkeletonCard } from '../../components/SkeletonCard';
import { StatusBadge } from '../../components/StatusBadge';
import { adminApi, documentApi } from '../../services/api';
import { normalizeApiError } from '../../services/apiClient';
import { PALETTE } from '../../theme/theme';
import type { StudentFullBundle } from '../../types';

export const AdminStudentDetailScreen: React.FC<{ navigation: any; route: any }> = ({ navigation, route }) => {
  const theme = useTheme();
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
    const r = await documentApi.getAccessUrl(docId);
    Linking.openURL(r.access_url);
  };

  const s = bundle?.student;

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <AppHeader title="Admin Student Review" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={styles.content}>
        <ResponsiveContainer size="medium">
          {loading ? (
            <SkeletonCard lines={5} />
          ) : s ? (
            <>
              <Card style={[styles.card, { backgroundColor: theme.colors.surface }]}>
                <Card.Content style={{ gap: 6 }}>
                  <View style={styles.row}>
                    <View style={{ flex: 1 }}>
                      <Text variant="titleLarge" style={{ fontWeight: '700' }}>{s.full_name}</Text>
                      <Text variant="bodySmall">{s.enrollment_number} • {s.email}</Text>
                    </View>
                    <View style={{ alignItems: 'flex-end', gap: 4 }}>
                      <StatusBadge status={s.application_status} />
                      {s.approval_status ? <StatusBadge status={s.approval_status} /> : null}
                    </View>
                  </View>
                  <Text variant="bodySmall">
                    {s.department_code} • {s.programme_code} • Year {s.current_academic_year} • Sem {s.current_semester} • Sec {s.section_name}
                  </Text>
                  {s.professor_remarks ? <Text variant="bodySmall">Professor Remarks: {s.professor_remarks}</Text> : null}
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
                  style={{ marginBottom: 10 }}
                />
                <View style={styles.btnRow}>
                  <Button
                    mode="contained"
                    buttonColor={PALETTE.success}
                    loading={acting}
                    onPress={() => decideRegistration('approved')}
                    style={{ flex: 1 }}>
                    Approve Registration
                  </Button>
                  <Button
                    mode="outlined"
                    textColor={PALETTE.error}
                    loading={acting}
                    onPress={() => decideRegistration('rejected')}
                    style={{ flex: 1 }}>
                    Reject Registration
                  </Button>
                </View>
                <View style={[styles.btnRow, { marginTop: 8 }]}>
                  <Button mode="outlined" onPress={() => toggleAccountStatus('active')} style={{ flex: 1 }}>
                    Activate Account
                  </Button>
                  <Button mode="outlined" textColor={PALETTE.error} onPress={() => toggleAccountStatus('suspended')} style={{ flex: 1 }}>
                    Suspend Account
                  </Button>
                </View>
              </FormSectionCard>

              {(bundle?.semester_results?.length || 0) > 0 && (
                <FormSectionCard title={`Semester Academic Records (${bundle?.semester_results?.length})`}>
                  {(bundle?.semester_results || []).map(sem => (
                    <View key={sem.id} style={[styles.row, { paddingVertical: 6 }]}>
                      <View style={{ flex: 1 }}>
                        <Text variant="bodyMedium" style={{ fontWeight: '600' }}>
                          Sem {sem.semester_number} ({sem.academic_session}) — {sem.result_status}
                        </Text>
                        <Text variant="labelSmall">SGPA: {sem.sgpa} • CGPA: {sem.cgpa}</Text>
                      </View>
                      {sem.marksheet_doc_id ? (
                        <Button compact mode="outlined" onPress={() => openDoc(sem.marksheet_doc_id!)}>
                          Marksheet
                        </Button>
                      ) : null}
                    </View>
                  ))}
                </FormSectionCard>
              )}

              <FormSectionCard title={`Documents (${bundle?.documents?.length || 0})`}>
                {(bundle?.documents || []).map(doc => (
                  <View key={doc.id} style={[styles.row, { paddingVertical: 6 }]}>
                    <View style={{ flex: 1 }}>
                      <Text variant="bodySmall" style={{ fontWeight: '600' }}>
                        {doc.document_title || doc.document_type.replace(/_/g, ' ').toUpperCase()}: {doc.original_filename}
                      </Text>
                      <Text variant="labelSmall" style={{ color: theme.colors.onSurfaceVariant }}>
                        Status: {doc.verification_status}
                      </Text>
                    </View>
                    <Button compact mode="outlined" onPress={() => openDoc(doc.id)}>
                      View
                    </Button>
                  </View>
                ))}
              </FormSectionCard>

              <FormSectionCard title="Final Administrative Decision">
                <TextInput mode="outlined" label="Administrative Remarks" value={remarks} onChangeText={setRemarks} multiline style={{ marginBottom: 10 }} />
                {err ? <HelperText type="error">{err}</HelperText> : null}
                {msg ? <Text style={{ color: PALETTE.success, fontWeight: '600', marginBottom: 8 }}>{msg}</Text> : null}
                <View style={styles.btnRow}>
                  <Button mode="contained" buttonColor={PALETTE.success} loading={acting} onPress={() => decide('approved')} style={{ flex: 1 }}>
                    Final Approve
                  </Button>
                  <Button mode="contained" buttonColor={PALETTE.warning} loading={acting} onPress={() => decide('correction_required')} style={{ flex: 1 }}>
                    Correction
                  </Button>
                </View>
                <View style={[styles.btnRow, { marginTop: 8 }]}>
                  <Button mode="outlined" textColor={PALETTE.error} loading={acting} onPress={() => decide('rejected')} style={{ flex: 1 }}>
                    Reject
                  </Button>
                  <Button mode="outlined" textColor={PALETTE.error} loading={acting} onPress={() => decide('suspended')} style={{ flex: 1 }}>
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
  content: { paddingBottom: 32 },
  card: { borderRadius: 14, marginBottom: 12, borderWidth: 1, borderColor: PALETTE.border },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  btnRow: { flexDirection: 'row', gap: 10 },
});
