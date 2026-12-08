import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { Button, Chip, HelperText, Switch, Text, TextInput, useTheme } from 'react-native-paper';
import { AppHeader } from '../../components/AppHeader';
import { OptionSelector } from '../../components/OptionSelector';
import { FormSectionCard, ResponsiveContainer } from '../../components/ResponsiveLayout';
import { StatusBadge } from '../../components/StatusBadge';
import { examinationApi } from '../../services/api';
import { normalizeApiError } from '../../services/apiClient';
import { useAuthStore } from '../../store/authStore';
import { useT } from '../../store/i18nStore';
import { PALETTE } from '../../theme/theme';
import type { ExamApplicationItem, ExaminationItem } from '../../types';

const EXAM_TYPES = [
  { label: 'Regular', value: 'Regular' },
  { label: 'Back', value: 'Back' },
  { label: 'Special', value: 'Special' },
  { label: 'Improvement', value: 'Improvement' },
];

export const AdminExaminationsScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const theme = useTheme();
  const user = useAuthStore(s => s.user);
  const isAdmin = user?.role === 'admin';
  const { t, tErr } = useT();

  const [exams, setExams] = useState<ExaminationItem[]>([]);
  const [selectedExamId, setSelectedExamId] = useState('');
  const [applications, setApplications] = useState<ExamApplicationItem[]>([]);

  // Create form
  const [session, setSession] = useState('2026-27');
  const [examName, setExamName] = useState('');
  const [dept, setDept] = useState('CSE');
  const [prog, setProg] = useState('BTECH_CSE');
  const [sem, setSem] = useState('1');
  const [examType, setExamType] = useState('Regular');
  const [centre, setCentre] = useState('MCAET Academic Block');
  const [deadline, setDeadline] = useState('2026-12-31');
  const [minAtt, setMinAtt] = useState('75');
  const [publishForm, setPublishForm] = useState(true);
  const [subjCode, setSubjCode] = useState('CS101');
  const [subjName, setSubjName] = useState('Core Subject');
  const [examDate, setExamDate] = useState('2027-01-10');

  // Verify inputs per app
  const [rollMap, setRollMap] = useState<Record<string, string>>({});
  const [remarksMap, setRemarksMap] = useState<Record<string, string>>({});
  const [sgpaMap, setSgpaMap] = useState<Record<string, string>>({});

  const [refreshing, setRefreshing] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const loadExams = useCallback(async () => {
    setErr('');
    try {
      const list = await examinationApi.listStaffExams();
      setExams(list || []);
    } catch (e) {
      setErr(tErr(normalizeApiError(e).message));
    } finally {
      setRefreshing(false);
    }
  }, [tErr]);

  useEffect(() => {
    loadExams();
  }, [loadExams]);

  const loadApplications = async (examId: string) => {
    setSelectedExamId(examId);
    setErr('');
    try {
      const apps = await examinationApi.listApplications(examId);
      setApplications(apps || []);
    } catch (e) {
      setErr(tErr(normalizeApiError(e).message));
    }
  };

  const createExam = async () => {
    if (!examName.trim()) {
      setErr('Examination session name is required.');
      return;
    }
    setErr('');
    setMsg('');
    try {
      await examinationApi.createExam({
        academic_session: session.trim(),
        exam_session_name: examName.trim(),
        programme_code: prog.trim().toUpperCase(),
        department_code: dept.trim().toUpperCase(),
        semester_number: Number(sem) || 1,
        exam_type: examType,
        exam_centre: centre.trim(),
        application_deadline: deadline.trim(),
        form_published: publishForm,
        eligibility_rules: {
          min_attendance_pct: Number(minAtt) || 0,
          require_profile_approved: false,
          require_minimum_marked_classes: 0,
          max_allowed_backlogs: 10,
        },
        schedules: [
          {
            subject_code: subjCode.trim().toUpperCase(),
            subject_name: subjName.trim(),
            exam_date: examDate.trim(),
            start_time: '10:00',
            end_time: '13:00',
            exam_centre: centre.trim(),
          },
        ],
      });
      setMsg('Examination session created.');
      setExamName('');
      await loadExams();
    } catch (e) {
      setErr(tErr(normalizeApiError(e).message));
    }
  };

  const toggleAdmitCards = async (exam: ExaminationItem) => {
    setErr('');
    try {
      await examinationApi.updateExam(exam.id, { admit_cards_published: !exam.admit_cards_published });
      setMsg(`Admit cards ${!exam.admit_cards_published ? 'published' : 'hidden'} for ${exam.exam_session_name}.`);
      await loadExams();
    } catch (e) {
      setErr(tErr(normalizeApiError(e).message));
    }
  };

  const verifyApp = async (appId: string, decision: 'Approved' | 'Rejected') => {
    setErr('');
    setMsg('');
    try {
      await examinationApi.verifyApplication(appId, {
        decision,
        roll_number: rollMap[appId] || undefined,
        remarks: remarksMap[appId] || '',
      });
      setMsg(`Application marked ${decision}.`);
      if (selectedExamId) await loadApplications(selectedExamId);
    } catch (e) {
      setErr(tErr(normalizeApiError(e).message));
    }
  };

  const publishSingleResult = async (examId: string, app: ExamApplicationItem) => {
    const sgpa = Number(sgpaMap[app.id] || '0');
    setErr('');
    try {
      await examinationApi.publishResults(examId, [
        { application_id: app.id, student_id: app.student_id, sgpa, result_status: 'Pass', remarks: 'Declared' },
      ]);
      setMsg(`Result published for ${app.student_name || app.enrollment_number}.`);
      await loadApplications(examId);
    } catch (e) {
      setErr(tErr(normalizeApiError(e).message));
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <AppHeader title={isAdmin ? t('exam.title') : t('nav.facultyExaminations')} onBack={navigation.canGoBack() ? () => navigation.goBack() : undefined} rightActionIcon="refresh" onRightAction={loadExams} />
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadExams(); }} />}
      >
        <ResponsiveContainer size="medium">
          {err ? <HelperText type="error" visible>{err}</HelperText> : null}
          {msg ? <HelperText type="info" visible style={{ color: PALETTE.success }}>{msg}</HelperText> : null}

          {isAdmin ? (
            <FormSectionCard title={t('exam.publishSession')}>
              <TextInput mode="outlined" label="Exam Session Name" value={examName} onChangeText={setExamName} placeholder="End Semester Odd 2026" style={styles.input} />
              <TextInput mode="outlined" label="Academic Session" value={session} onChangeText={setSession} style={styles.input} />
              <TextInput mode="outlined" label="Department Code" value={dept} onChangeText={setDept} style={styles.input} />
              <TextInput mode="outlined" label="Programme Code" value={prog} onChangeText={setProg} style={styles.input} />
              <TextInput mode="outlined" label="Semester (1-8)" keyboardType="numeric" value={sem} onChangeText={setSem} style={styles.input} />
              <OptionSelector label="Exam Type" value={examType} options={EXAM_TYPES} onSelect={setExamType} />
              <TextInput mode="outlined" label="Exam Centre" value={centre} onChangeText={setCentre} style={styles.input} />
              <TextInput mode="outlined" label="Deadline (YYYY-MM-DD)" value={deadline} onChangeText={setDeadline} style={styles.input} />
              <TextInput mode="outlined" label="Min Attendance % Rule" keyboardType="numeric" value={minAtt} onChangeText={setMinAtt} style={styles.input} />
              <TextInput mode="outlined" label="Schedule Subject Code" value={subjCode} onChangeText={setSubjCode} style={styles.input} />
              <TextInput mode="outlined" label="Schedule Subject Name" value={subjName} onChangeText={setSubjName} style={styles.input} />
              <TextInput mode="outlined" label="Exam Date (YYYY-MM-DD)" value={examDate} onChangeText={setExamDate} style={styles.input} />
              <View style={styles.switchRow}>
                <Text>Publish Form Immediately</Text>
                <Switch value={publishForm} onValueChange={setPublishForm} />
              </View>
              <Button mode="contained" onPress={createExam}>{t('exam.publishSession')}</Button>
            </FormSectionCard>
          ) : null}

          <FormSectionCard title="Examination Sessions">
            {exams.length === 0 ? (
              <Text style={styles.muted}>{t('common.noData')}</Text>
            ) : (
              exams.map(ex => (
                <View key={ex.id} style={styles.itemCard}>
                  <Text style={styles.bold}>{ex.exam_session_name} ({ex.academic_session})</Text>
                  <Text style={styles.meta}>{ex.department_code} • {ex.programme_code} • Sem {ex.semester_number} • Min Att: {ex.eligibility_rules?.min_attendance_pct ?? 0}%</Text>
                  <View style={styles.chipRow}>
                    <Chip compact>Form: {ex.form_published ? 'Open' : 'Draft'}</Chip>
                    <Chip compact>Admit Cards: {ex.admit_cards_published ? 'Published' : 'Hidden'}</Chip>
                  </View>
                  <View style={styles.rowGap}>
                    <Button mode="outlined" onPress={() => loadApplications(ex.id)}>View Applications</Button>
                    {isAdmin ? (
                      <Button mode="contained-tonal" onPress={() => toggleAdmitCards(ex)}>
                        {ex.admit_cards_published ? 'Hide Admit Cards' : 'Publish Admit Cards'}
                      </Button>
                    ) : null}
                  </View>
                </View>
              ))
            )}
          </FormSectionCard>

          {selectedExamId ? (
            <FormSectionCard title="Applications & Roll Allocation">
              {applications.length === 0 ? (
                <Text style={styles.muted}>{t('common.noData')}</Text>
              ) : (
                applications.map(app => (
                  <View key={app.id} style={styles.itemCard}>
                    <View style={styles.rowBetween}>
                      <Text style={styles.bold}>{app.student_name || app.enrollment_number}</Text>
                      <StatusBadge status={app.status} />
                    </View>
                    <Text style={styles.meta}>Subjects: {(app.subjects_applied || []).join(', ')} • Roll: {app.roll_number || 'Unassigned'}</Text>
                    <TextInput mode="outlined" label="Exam Roll Number" value={rollMap[app.id] ?? app.roll_number ?? ''} onChangeText={v => setRollMap(p => ({ ...p, [app.id]: v }))} style={styles.input} />
                    <TextInput mode="outlined" label={t('common.remarks')} value={remarksMap[app.id] ?? ''} onChangeText={v => setRemarksMap(p => ({ ...p, [app.id]: v }))} style={styles.input} />
                    <View style={styles.rowGap}>
                      <Button mode="contained" onPress={() => verifyApp(app.id, 'Approved')}>{t('common.approve')}</Button>
                      <Button mode="outlined" textColor={PALETTE.error} onPress={() => verifyApp(app.id, 'Rejected')}>{t('common.reject')}</Button>
                    </View>
                    {isAdmin ? (
                      <View style={[styles.rowGap, { marginTop: 8 }]}>
                        <TextInput mode="outlined" label="SGPA" keyboardType="numeric" value={sgpaMap[app.id] || ''} onChangeText={v => setSgpaMap(p => ({ ...p, [app.id]: v }))} style={{ flex: 1 }} />
                        <Button mode="contained-tonal" onPress={() => publishSingleResult(selectedExamId, app)}>Publish Result</Button>
                      </View>
                    ) : null}
                  </View>
                ))
              )}
            </FormSectionCard>
          ) : null}
        </ResponsiveContainer>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { padding: 16, paddingBottom: 32 },
  input: { marginBottom: 8 },
  switchRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginVertical: 6 },
  muted: { color: PALETTE.textSecondary, textAlign: 'center', marginVertical: 10 },
  itemCard: { backgroundColor: '#F8FAFC', borderRadius: 10, padding: 12, marginBottom: 10, borderWidth: 1, borderColor: '#E2E8F0' },
  bold: { fontWeight: '700', flex: 1 },
  meta: { color: PALETTE.textSecondary, fontSize: 12.5, marginTop: 3 },
  chipRow: { flexDirection: 'row', gap: 6, flexWrap: 'wrap', marginVertical: 6 },
  rowGap: { flexDirection: 'row', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginTop: 6 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
});
