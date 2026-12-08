import React, { useCallback, useEffect, useState } from 'react';
import { FlatList, Linking, RefreshControl, StyleSheet, View } from 'react-native';
import { Button, Card, Chip, Dialog, Divider, HelperText, Portal, Text, TextInput, useTheme } from 'react-native-paper';
import { AppHeader } from '../../components/AppHeader';
import { EmptyState } from '../../components/EmptyState';
import { ConfirmDialog, FormSectionCard, ResponsiveContainer, ResponsiveGrid } from '../../components/ResponsiveLayout';
import { SkeletonCard } from '../../components/SkeletonCard';
import { StatusBadge } from '../../components/StatusBadge';
import { academicApi, documentApi, erpReportsApi, studentApi } from '../../services/api';
import { normalizeApiError } from '../../services/apiClient';
import { PALETTE } from '../../theme/theme';
import type { SemesterHistoryItem, SemesterResult, StudentRecord } from '../../types';
import { triggerBinaryFileDownload } from '../../utils/downloadHelper';

export const SemesterResultsScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const theme = useTheme();
  const [student, setStudent] = useState<StudentRecord | null>(null);
  const [semesters, setSemesters] = useState<SemesterResult[]>([]);
  const [history, setHistory] = useState<SemesterHistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [err, setErr] = useState('');
  const [actionMsg, setActionMsg] = useState('');

  // Advance / Edit semester state
  const [confirmAdvanceOpen, setConfirmAdvanceOpen] = useState(false);
  const [advancing, setAdvancing] = useState(false);

  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editSemValue, setEditSemValue] = useState('');
  const [editSessionValue, setEditSessionValue] = useState('');
  const [editReason, setEditReason] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  const load = useCallback(async () => {
    setErr('');
    try {
      const [bundle, sems] = await Promise.all([studentApi.getMyRecord(), academicApi.listMySemesters()]);
      setStudent(bundle.student);
      setSemesters(sems);
      setHistory(bundle.semester_history || []);
    } catch (e) {
      setErr(normalizeApiError(e).message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    const unsub = navigation.addListener('focus', load);
    load();
    return unsub;
  }, [navigation, load]);

  const handleConfirmAdvance = async () => {
    setAdvancing(true);
    setErr('');
    setActionMsg('');
    try {
      const updated = await studentApi.advanceSemester('Student requested next semester progression');
      setStudent(updated.student);
      setHistory(updated.semester_history || []);
      setActionMsg(`Advanced to Semester ${updated.student.current_semester}. Previous semester records preserved.`);
      setConfirmAdvanceOpen(false);
    } catch (e) {
      setErr(normalizeApiError(e).message);
      setConfirmAdvanceOpen(false);
    } finally {
      setAdvancing(false);
    }
  };

  const handleSaveEditSemester = async () => {
    setSavingEdit(true);
    setErr('');
    setActionMsg('');
    try {
      const updated = await studentApi.updateSemester({
        new_semester: Number(editSemValue),
        academic_session: editSessionValue.trim() || undefined,
        reason: editReason.trim(),
      });
      setStudent(updated.student);
      setHistory(updated.semester_history || []);
      setActionMsg(`Current semester updated to Semester ${updated.student.current_semester}.`);
      setEditModalOpen(false);
    } catch (e) {
      setErr(normalizeApiError(e).message);
    } finally {
      setSavingEdit(false);
    }
  };

  const openMarksheet = async (docId?: string | null) => {
    if (!docId) return;
    try {
      const res = await documentApi.getAccessUrl(docId);
      await Linking.openURL(res.access_url);
    } catch (e) {
      setErr(normalizeApiError(e).message);
    }
  };

  const isPhd = student?.programme_level === 'PHD';

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <AppHeader
        title={isPhd ? 'PhD Research Profile' : 'Semester Academics'}
        onBack={navigation.canGoBack() ? () => navigation.goBack() : undefined}
        rightActionIcon={isPhd ? undefined : 'plus'}
        onRightAction={isPhd ? undefined : () => navigation.navigate('AddSemesterResult', { defaultSemester: student?.current_semester || 1 })}
      />
      {loading ? (
        <ResponsiveContainer size="medium">
          <SkeletonCard lines={4} />
        </ResponsiveContainer>
      ) : isPhd ? (
        <ResponsiveContainer size="medium">
          <FormSectionCard
            title="Doctoral Research Academic Record"
            subtitle="PhD scholars follow research milestones rather than semester grade cards.">
            <View style={{ gap: 8 }}>
              <Text variant="bodyMedium">Topic: {student?.phd_profile?.research_topic || 'Not set'}</Text>
              <Text variant="bodyMedium">Registration No: {student?.phd_profile?.research_registration_number || 'Pending'}</Text>
              <Text variant="bodyMedium">Supervisor: {student?.phd_profile?.supervisor_name || 'Pending'}</Text>
              <Text variant="bodyMedium">Comprehensive Exam: {student?.phd_profile?.comprehensive_exam_status || 'Pending'}</Text>
              <Text variant="bodyMedium">Thesis Status: {student?.phd_profile?.thesis_submission_status || 'Not Submitted'}</Text>
              <Button mode="contained" buttonColor={PALETTE.primary} onPress={() => navigation.navigate('StudentWizard', { initialStep: 4 })}>
                Update PhD Research Profile
              </Button>
            </View>
          </FormSectionCard>
        </ResponsiveContainer>
      ) : (
        <FlatList
          data={semesters}
          keyExtractor={s => s.id}
          contentContainerStyle={{ paddingBottom: 32 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}
          ListHeaderComponent={
            <ResponsiveContainer size="medium" style={{ paddingBottom: 4 }}>
              <FormSectionCard
                title={`Current Academic Status: Semester ${student?.current_semester ?? '-'}`}
                subtitle={`${student?.programme_code || ''} • Academic Year ${student?.current_academic_year || '-'} • Session ${student?.academic_session || '-'}`}
                rightElement={
                  <Chip icon="school" selected>
                    Sem {student?.current_semester ?? '-'}
                  </Chip>
                }>
                <ResponsiveGrid columns={3}>
                  <Button
                    mode="contained"
                    icon="plus"
                    buttonColor={PALETTE.primary}
                    onPress={() =>
                      navigation.navigate('AddSemesterResult', {
                        defaultSemester: student?.current_semester || 1,
                      })
                    }>
                    Add Semester Result
                  </Button>
                  <Button
                    mode="outlined"
                    icon="arrow-right-circle-outline"
                    onPress={() => setConfirmAdvanceOpen(true)}>
                    Move to Next Semester
                  </Button>
                  <Button
                    mode="outlined"
                    icon="pencil-outline"
                    onPress={() => {
                      setEditSemValue(String(student?.current_semester || 1));
                      setEditSessionValue(student?.academic_session || '2026-27');
                      setEditReason('');
                      setEditModalOpen(true);
                    }}>
                    Edit Semester
                  </Button>
                </ResponsiveGrid>
                <Button
                  mode="outlined"
                  icon="file-pdf-box"
                  style={{ marginTop: 10 }}
                  onPress={async () => {
                    setErr('');
                    setActionMsg('');
                    try {
                      const pdfRes = await erpReportsApi.downloadMyAcademicSummaryPdf();
                      const ok = triggerBinaryFileDownload(pdfRes.buffer, pdfRes.contentType, pdfRes.filename);
                      if (ok) {
                        setActionMsg('Downloaded Consolidated Academic Summary PDF (portal summary, not an official marksheet).');
                      }
                    } catch (e) {
                      setErr(normalizeApiError(e).message);
                    }
                  }}>
                  Download Consolidated Academic Report (PDF)
                </Button>
                {err ? <HelperText type="error">{err}</HelperText> : null}
                {actionMsg ? <Text style={{ color: PALETTE.success, marginTop: 8, fontWeight: '600' }}>{actionMsg}</Text> : null}
              </FormSectionCard>
            </ResponsiveContainer>
          }
          ListEmptyComponent={
            <ResponsiveContainer size="medium">
              <EmptyState
                icon="book-open-page-variant"
                title="No Semester Results Submitted"
                description="Submit your semester-wise SGPA, CGPA, subjects, and mandatory original marksheet for verification."
                actionLabel="Add Semester Result"
                onAction={() =>
                  navigation.navigate('AddSemesterResult', {
                    defaultSemester: student?.current_semester || 1,
                  })
                }
              />
            </ResponsiveContainer>
          }
          renderItem={({ item }) => (
            <ResponsiveContainer size="medium" style={{ paddingVertical: 4 }}>
              <Card style={[styles.card, { backgroundColor: theme.colors.surface }]}>
                <Card.Content>
                  <View style={styles.row}>
                    <Text variant="titleMedium" style={{ fontWeight: '700' }}>
                      Semester {item.semester_number} ({item.examination_type})
                    </Text>
                    <StatusBadge status={item.verification_status} />
                  </View>
                  <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant, marginTop: 4 }}>
                    Session: {item.academic_session} • SGPA: {item.sgpa} • CGPA: {item.cgpa} • Result: {item.result_status}
                  </Text>
                  {item.is_locked && (
                    <Text variant="labelSmall" style={{ color: PALETTE.success, marginTop: 4 }}>
                      Verified &amp; Locked (Use Correction Request to modify)
                    </Text>
                  )}
                  <Divider style={{ marginVertical: 8 }} />
                  {item.subjects.map((sub, i) => (
                    <Text key={i} variant="bodySmall">
                      • {sub.subject_code}: {sub.subject_name} — {sub.obtained_marks}/{sub.max_marks} ({sub.grade})
                    </Text>
                  ))}
                  {item.marksheet_doc_id ? (
                    <Button
                      compact
                      mode="outlined"
                      icon="file-pdf-box"
                      style={{ marginTop: 10, alignSelf: 'flex-start' }}
                      onPress={() => openMarksheet(item.marksheet_doc_id)}>
                      View Semester {item.semester_number} Marksheet
                    </Button>
                  ) : null}
                  {item.remarks ? (
                    <Text variant="bodySmall" style={{ color: PALETTE.warning, marginTop: 6 }}>
                      Remarks: {item.remarks}
                    </Text>
                  ) : null}
                </Card.Content>
              </Card>
            </ResponsiveContainer>
          )}
          ListFooterComponent={
            history.length > 0 ? (
              <ResponsiveContainer size="medium">
                <FormSectionCard
                  title="Semester Progression History"
                  subtitle="Audit trail of semester transitions (previous semester records remain intact).">
                  {history.map((h, i) => (
                    <View key={h.id || i} style={{ marginBottom: 8 }}>
                      <Text variant="bodySmall" style={{ fontWeight: '700', color: PALETTE.primary }}>
                        Sem {h.from_semester} → Sem {h.to_semester} ({h.action.replace(/_/g, ' ')})
                      </Text>
                      <Text variant="labelSmall" style={{ color: theme.colors.onSurfaceVariant }}>
                        Session: {h.academic_session || '-'} {h.remarks ? `• ${h.remarks}` : ''}
                      </Text>
                    </View>
                  ))}
                </FormSectionCard>
              </ResponsiveContainer>
            ) : undefined
          }
        />
      )}

      <ConfirmDialog
        visible={confirmAdvanceOpen}
        title="Move to Next Semester?"
        message={`Advance from Semester ${student?.current_semester ?? 1} to Semester ${(student?.current_semester ?? 1) + 1}? All existing semester records and marksheets will be safely preserved.`}
        confirmLabel="Confirm Progression"
        loading={advancing}
        onConfirm={handleConfirmAdvance}
        onDismiss={() => setConfirmAdvanceOpen(false)}
      />

      <Portal>
        <Dialog visible={editModalOpen} onDismiss={() => setEditModalOpen(false)} style={{ maxWidth: 480, alignSelf: 'center', width: '92%' }}>
          <Dialog.Title>Edit Current Semester</Dialog.Title>
          <Dialog.Content style={{ gap: 10 }}>
            <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
              Adjust your semester (±1 from current semester; arbitrary jumps are blocked for academic integrity).
            </Text>
            <TextInput
              mode="outlined"
              label="New Semester Number"
              value={editSemValue}
              onChangeText={setEditSemValue}
              keyboardType="numeric"
            />
            <TextInput
              mode="outlined"
              label="Academic Session"
              value={editSessionValue}
              onChangeText={setEditSessionValue}
            />
            <TextInput
              mode="outlined"
              label="Reason"
              value={editReason}
              onChangeText={setEditReason}
            />
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setEditModalOpen(false)}>Cancel</Button>
            <Button mode="contained" buttonColor={PALETTE.primary} loading={savingEdit} onPress={handleSaveEditSemester}>
              Save Semester
            </Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  card: { borderRadius: 14, borderWidth: 1, borderColor: PALETTE.border },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
});
