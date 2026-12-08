import React, { useCallback, useEffect, useState } from 'react';
import { Linking, ScrollView, StyleSheet, View } from 'react-native';
import { Button, Card, Divider, HelperText, Text, TextInput, useTheme } from 'react-native-paper';
import { AppHeader } from '../../components/AppHeader';
import { FormSectionCard, ResponsiveContainer } from '../../components/ResponsiveLayout';
import { SkeletonCard } from '../../components/SkeletonCard';
import { StatusBadge } from '../../components/StatusBadge';
import { documentApi, professorApi } from '../../services/api';
import { normalizeApiError } from '../../services/apiClient';
import { PALETTE } from '../../theme/theme';
import type { StudentFullBundle } from '../../types';

export const ProfessorStudentDetailScreen: React.FC<{ navigation: any; route: any }> = ({
  navigation,
  route,
}) => {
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
      const data = await professorApi.getStudentDetail(studentId);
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

  const decide = async (
    decision: 'approved' | 'rejected' | 'correction_required',
    targetType: string = 'application',
    targetId?: string,
  ) => {
    setActing(true);
    setErr('');
    setMsg('');
    try {
      const updated = await professorApi.verifyStudent(studentId, {
        decision,
        remarks: remarks.trim() || (decision === 'approved' ? 'Verified by faculty' : ''),
        target_type: targetType,
        target_id: targetId,
      });
      setBundle(updated);
      setRemarks('');
      setMsg(`Updated ${targetType} decision: ${decision}`);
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
      await professorApi.decideStudentRegistration(studentId, decision, regRemarks.trim());
      setRegRemarks('');
      await load();
      setMsg(`Student registration ${decision}.`);
    } catch (e) {
      setErr(normalizeApiError(e).message);
    } finally {
      setActing(false);
    }
  };

  const previewDoc = async (docId: string) => {
    try {
      const res = await documentApi.getAccessUrl(docId);
      await Linking.openURL(res.access_url);
    } catch (e) {
      setErr(normalizeApiError(e).message);
    }
  };

  const s = bundle?.student;

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <AppHeader title="Student Verification Review" onBack={() => navigation.goBack()} />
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
                      <Text variant="bodySmall">Enrollment: {s.enrollment_number} • {s.email}</Text>
                    </View>
                    <View style={{ alignItems: 'flex-end', gap: 4 }}>
                      <StatusBadge status={s.application_status} />
                      {s.approval_status ? <StatusBadge status={s.approval_status} /> : null}
                    </View>
                  </View>
                  <Text variant="bodySmall">
                    {s.department_code} • {s.programme_code} • Year {s.current_academic_year} • Sem {s.current_semester} • Sec {s.section_name}
                  </Text>
                  <Divider style={{ marginVertical: 6 }} />
                  <Text variant="labelLarge">Personal Details</Text>
                  <Text variant="bodySmall">Father: {s.personal_info?.father_name || '-'} | Mother: {s.personal_info?.mother_name || '-'}</Text>
                  <Text variant="bodySmall">DOB: {s.personal_info?.date_of_birth || '-'} | Mobile: {s.personal_info?.mobile_number || '-'}</Text>
                  <Text variant="bodySmall">Address: {s.personal_info?.permanent_address || '-'}</Text>
                </Card.Content>
              </Card>

              {s.approval_status && s.approval_status !== 'APPROVED' && (
                <FormSectionCard
                  title="Portal Account Registration Approval"
                  subtitle={`Current account approval state: ${s.approval_status}. Approve to allow portal login.`}>
                  <TextInput
                    mode="outlined"
                    label="Registration Approval / Rejection Remarks"
                    value={regRemarks}
                    onChangeText={setRegRemarks}
                    style={{ marginBottom: 10 }}
                  />
                  <View style={styles.btnRow}>
                    <Button
                      mode="contained"
                      buttonColor={PALETTE.success}
                      loading={acting}
                      disabled={acting}
                      onPress={() => decideRegistration('approved')}
                      style={{ flex: 1 }}>
                      Approve Registration
                    </Button>
                    <Button
                      mode="contained"
                      buttonColor={PALETTE.error}
                      loading={acting}
                      disabled={acting}
                      onPress={() => decideRegistration('rejected')}
                      style={{ flex: 1 }}>
                      Reject Registration
                    </Button>
                  </View>
                </FormSectionCard>
              )}

              <FormSectionCard title="10th & 12th Academic Details">
                <View style={{ gap: 6 }}>
                  <Text variant="bodySmall">
                    10th: {s.tenth_info ? `${s.tenth_info.board_name} (${s.tenth_info.passing_year}) • ${s.tenth_info.percentage}%` : 'Not provided'}
                  </Text>
                  <Text variant="bodySmall">
                    12th: {s.twelfth_info ? `${s.twelfth_info.board_name} (${s.twelfth_info.stream}, ${s.twelfth_info.passing_year}) • ${s.twelfth_info.percentage}%` : 'Not provided'}
                  </Text>
                  {s.programme_level === 'PHD' && s.phd_profile && (
                    <>
                      <Divider style={{ marginVertical: 6 }} />
                      <Text variant="labelLarge">PhD Research Profile</Text>
                      <Text variant="bodySmall">Topic: {s.phd_profile.research_topic || '-'}</Text>
                      <Text variant="bodySmall">Thesis: {s.phd_profile.thesis_submission_status || '-'}</Text>
                    </>
                  )}
                </View>
              </FormSectionCard>

              {bundle?.semester_results?.map(sem => (
                <Card key={sem.id} style={[styles.card, { backgroundColor: theme.colors.surface }]}>
                  <Card.Content style={{ gap: 6 }}>
                    <View style={styles.row}>
                      <Text variant="titleSmall" style={{ fontWeight: '700' }}>
                        Semester {sem.semester_number} ({sem.academic_session})
                      </Text>
                      <StatusBadge status={sem.verification_status} />
                    </View>
                    <Text variant="bodySmall">SGPA: {sem.sgpa} • CGPA: {sem.cgpa} • {sem.result_status}</Text>
                    <View style={styles.btnRow}>
                      {sem.marksheet_doc_id ? (
                        <Button compact mode="outlined" icon="file-pdf-box" onPress={() => previewDoc(sem.marksheet_doc_id!)}>
                          Marksheet
                        </Button>
                      ) : null}
                      <Button compact mode="contained-tonal" onPress={() => decide('approved', 'semester', sem.id)}>
                        Verify Sem
                      </Button>
                      <Button compact mode="outlined" onPress={() => decide('correction_required', 'semester', sem.id)}>
                        Request Edit
                      </Button>
                    </View>
                  </Card.Content>
                </Card>
              ))}

              <FormSectionCard title={`Uploaded Documents (${bundle?.documents?.length || 0})`}>
                {(bundle?.documents || []).map(doc => (
                  <View key={doc.id} style={styles.docRow}>
                    <View style={{ flex: 1 }}>
                      <Text variant="bodyMedium" style={{ fontWeight: '600' }}>
                        {doc.document_title || doc.document_type.replace(/_/g, ' ').toUpperCase()}
                      </Text>
                      <Text variant="labelSmall">
                        {doc.original_filename} {doc.document_category ? `• ${doc.document_category}` : ''}
                      </Text>
                    </View>
                    <Button compact mode="outlined" onPress={() => previewDoc(doc.id)}>
                      View
                    </Button>
                    <Button compact mode="text" onPress={() => decide('approved', 'document', doc.id)}>
                      Verify
                    </Button>
                  </View>
                ))}
              </FormSectionCard>

              <FormSectionCard title="Final Professor Verification Decision">
                <View style={{ gap: 10 }}>
                  <TextInput
                    mode="outlined"
                    label="Verification Remarks (Required for Rejection / Correction)"
                    value={remarks}
                    onChangeText={setRemarks}
                    multiline
                  />
                  {err ? <HelperText type="error">{err}</HelperText> : null}
                  {msg ? <Text style={{ color: PALETTE.success, fontWeight: '600' }}>{msg}</Text> : null}
                  <View style={styles.btnRow}>
                    <Button
                      mode="contained"
                      buttonColor={PALETTE.success}
                      loading={acting}
                      disabled={acting}
                      onPress={() => decide('approved', 'application')}
                      style={{ flex: 1 }}>
                      Approve
                    </Button>
                    <Button
                      mode="contained"
                      buttonColor={PALETTE.warning}
                      loading={acting}
                      disabled={acting}
                      onPress={() => decide('correction_required', 'application')}
                      style={{ flex: 1 }}>
                      Correction
                    </Button>
                    <Button
                      mode="contained"
                      buttonColor={PALETTE.error}
                      loading={acting}
                      disabled={acting}
                      onPress={() => decide('rejected', 'application')}
                      style={{ flex: 1 }}>
                      Reject
                    </Button>
                  </View>
                </View>
              </FormSectionCard>
            </>
          ) : (
            <HelperText type="error">{err || 'Unable to load student record'}</HelperText>
          )}
        </ResponsiveContainer>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { paddingBottom: 32 },
  card: { borderRadius: 14, marginBottom: 12, borderWidth: 1, borderColor: PALETTE.border },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  docRow: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 6 },
  btnRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 6 },
});
