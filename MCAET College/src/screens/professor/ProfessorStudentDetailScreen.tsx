import React, { useCallback, useEffect, useState } from 'react';
import { Linking, ScrollView, StyleSheet, View } from 'react-native';
import { Button, Card, Divider, HelperText, Text, TextInput } from 'react-native-paper';
import { AppHeader } from '../../components/AppHeader';
import { FormSectionCard, ResponsiveContainer, SubItemCard, useScrollBottomPadding } from '../../components/ResponsiveLayout';
import { SkeletonCard } from '../../components/SkeletonCard';
import { StatusBadge } from '../../components/StatusBadge';
import { documentApi, professorApi } from '../../services/api';
import { normalizeApiError } from '../../services/apiClient';
import { CARD_SHADOW, RADII, useAppColors } from '../../theme/theme';
import type { StudentFullBundle } from '../../types';

export const ProfessorStudentDetailScreen: React.FC<{ navigation: any; route: any }> = ({
  navigation,
  route,
}) => {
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
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <AppHeader title="Student Verification Review" onBack={() => navigation.goBack()} />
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
                        Enrollment: {s.enrollment_number} • {s.email}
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
                  <Divider style={styles.divider} />
                  <Text variant="labelLarge" style={{ color: colors.primary }}>Personal Details</Text>
                  <Text variant="bodySmall" style={{ color: colors.textMain }}>Father: {s.personal_info?.father_name || '-'} | Mother: {s.personal_info?.mother_name || '-'}</Text>
                  <Text variant="bodySmall" style={{ color: colors.textMain }}>DOB: {s.personal_info?.date_of_birth || '-'} | Mobile: {s.personal_info?.mobile_number || '-'}</Text>
                  <Text variant="bodySmall" style={{ color: colors.textMain }}>Address: {s.personal_info?.permanent_address || '-'}</Text>
                </Card.Content>
              </Card>

              {s.approval_status && s.approval_status !== 'APPROVED' ? (
                <FormSectionCard
                  title="Portal Account Registration Approval"
                  subtitle={`Current account approval state: ${s.approval_status}. Approve to allow portal login.`}>
                  <TextInput
                    mode="outlined"
                    label="Registration Approval / Rejection Remarks"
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
                      disabled={acting}
                      onPress={() => decideRegistration('approved')}
                      style={styles.flexBtn}>
                      Approve Registration
                    </Button>
                    <Button
                      mode="contained"
                      buttonColor={colors.error}
                      textColor="#FFFFFF"
                      loading={acting}
                      disabled={acting}
                      onPress={() => decideRegistration('rejected')}
                      style={styles.flexBtn}>
                      Reject Registration
                    </Button>
                  </View>
                </FormSectionCard>
              ) : null}

              <FormSectionCard title="10th & 12th Academic Details">
                <View style={styles.cardBody}>
                  <Text variant="bodySmall" style={{ color: colors.textMain }}>
                    10th: {s.tenth_info ? `${s.tenth_info.board_name} (${s.tenth_info.passing_year}) • ${s.tenth_info.percentage}%` : 'Not provided'}
                  </Text>
                  <Text variant="bodySmall" style={{ color: colors.textMain }}>
                    12th: {s.twelfth_info ? `${s.twelfth_info.board_name} (${s.twelfth_info.stream}, ${s.twelfth_info.passing_year}) • ${s.twelfth_info.percentage}%` : 'Not provided'}
                  </Text>
                  {s.programme_level === 'PHD' && s.phd_profile ? (
                    <>
                      <Divider style={styles.divider} />
                      <Text variant="labelLarge" style={{ color: colors.primary }}>PhD Research Profile</Text>
                      <Text variant="bodySmall" style={{ color: colors.textMain }}>Topic: {s.phd_profile.research_topic || '-'}</Text>
                      <Text variant="bodySmall" style={{ color: colors.textMain }}>Thesis: {s.phd_profile.thesis_submission_status || '-'}</Text>
                    </>
                  ) : null}
                </View>
              </FormSectionCard>

              {bundle?.semester_results?.map(sem => (
                <Card key={sem.id} style={[styles.card, CARD_SHADOW, { backgroundColor: colors.card, borderColor: colors.border }]}>
                  <Card.Content style={styles.cardBody}>
                    <View style={styles.row}>
                      <Text variant="titleSmall" style={[styles.semTitle, { color: colors.textMain }]}>
                        Semester {sem.semester_number} ({sem.academic_session})
                      </Text>
                      <StatusBadge status={sem.verification_status} />
                    </View>
                    <Text variant="bodySmall" style={{ color: colors.textSecondary }}>
                      SGPA: {sem.sgpa} • CGPA: {sem.cgpa} • {sem.result_status}
                    </Text>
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
                {(bundle?.documents || []).length === 0 ? (
                  <Text variant="bodySmall" style={{ color: colors.textSecondary }}>No documents uploaded yet.</Text>
                ) : (
                  (bundle?.documents || []).map(doc => (
                    <SubItemCard key={doc.id}>
                      <View style={styles.docRow}>
                        <View style={styles.nameWrap}>
                          <Text variant="bodyMedium" style={[styles.docTitle, { color: colors.textMain }]}>
                            {doc.document_title || doc.document_type.replace(/_/g, ' ').toUpperCase()}
                          </Text>
                          <Text variant="labelSmall" style={{ color: colors.textSecondary }}>
                            {doc.original_filename} {doc.document_category ? `• ${doc.document_category}` : ''}
                          </Text>
                        </View>
                        <View style={styles.docBtns}>
                          <Button compact mode="outlined" onPress={() => previewDoc(doc.id)}>
                            View
                          </Button>
                          <Button compact mode="text" onPress={() => decide('approved', 'document', doc.id)}>
                            Verify
                          </Button>
                        </View>
                      </View>
                    </SubItemCard>
                  ))
                )}
              </FormSectionCard>

              <FormSectionCard title="Final Professor Verification Decision">
                <View style={styles.decisionWrap}>
                  <TextInput
                    mode="outlined"
                    label="Verification Remarks (Required for Rejection / Correction)"
                    value={remarks}
                    onChangeText={setRemarks}
                    multiline
                  />
                  {err ? <HelperText type="error">{err}</HelperText> : null}
                  {msg ? <Text style={[styles.successMsg, { color: colors.success }]}>{msg}</Text> : null}
                  <View style={styles.btnRow}>
                    <Button
                      mode="contained"
                      buttonColor={colors.success}
                      textColor="#FFFFFF"
                      loading={acting}
                      disabled={acting}
                      onPress={() => decide('approved', 'application')}
                      style={styles.flexBtn}>
                      Approve
                    </Button>
                    <Button
                      mode="contained"
                      buttonColor={colors.warning}
                      textColor="#FFFFFF"
                      loading={acting}
                      disabled={acting}
                      onPress={() => decide('correction_required', 'application')}
                      style={styles.flexBtn}>
                      Correction
                    </Button>
                    <Button
                      mode="contained"
                      buttonColor={colors.error}
                      textColor="#FFFFFF"
                      loading={acting}
                      disabled={acting}
                      onPress={() => decide('rejected', 'application')}
                      style={styles.flexBtn}>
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
  card: { borderRadius: RADII.lg, marginBottom: 12, borderWidth: 1 },
  cardBody: { gap: 6 },
  row: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 },
  nameWrap: { flex: 1, minWidth: 180 },
  name: { fontWeight: '700' },
  semTitle: { fontWeight: '700', flex: 1, minWidth: 150 },
  badgeWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  divider: { marginVertical: 6 },
  input: { marginBottom: 10 },
  docRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  docTitle: { fontWeight: '600' },
  docBtns: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  btnRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 6 },
  flexBtn: { flex: 1, minWidth: 110 },
  decisionWrap: { gap: 10 },
  successMsg: { fontWeight: '600' },
});
