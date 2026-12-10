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
import { examinationApi } from '../../services/api';
import { normalizeApiError } from '../../services/apiClient';
import { useT } from '../../store/i18nStore';
import { useAppColors } from '../../theme/theme';
import type { ExaminationItem } from '../../types';
import { triggerBinaryFileDownload } from '../../utils/downloadHelper';

export const ExaminationsScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const colors = useAppColors();
  const bottomPadding = useScrollBottomPadding();
  const { t, tErr } = useT();
  const [exams, setExams] = useState<ExaminationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [remarksMap, setRemarksMap] = useState<Record<string, string>>({});
  const [subjectsInputMap, setSubjectsInputMap] = useState<Record<string, string>>({});
  const [submittingId, setSubmittingId] = useState('');
  const [downloadingId, setDownloadingId] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const loadExams = useCallback(async () => {
    setErr('');
    try {
      const list = await examinationApi.listMyExams();
      setExams(list || []);
    } catch (e) {
      setErr(tErr(normalizeApiError(e).message));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [tErr]);

  useEffect(() => {
    loadExams();
  }, [loadExams]);

  const submitForm = async (exam: ExaminationItem) => {
    setErr('');
    setMsg('');
    const scheduleCodes = (exam.schedules || []).map(s => s.subject_code);
    const custom = (subjectsInputMap[exam.id] || '')
      .split(',')
      .map(s => s.trim().toUpperCase())
      .filter(Boolean);
    const subjects = custom.length > 0 ? custom : scheduleCodes.length > 0 ? scheduleCodes : ['ALL_CORE'];

    setSubmittingId(exam.id);
    try {
      await examinationApi.applyExamForm(exam.id, {
        subjects_applied: subjects,
        remarks: remarksMap[exam.id] || '',
      });
      setMsg(`Examination form submitted for ${exam.exam_session_name}.`);
      await loadExams();
    } catch (e) {
      setErr(tErr(normalizeApiError(e).message));
    } finally {
      setSubmittingId('');
    }
  };

  const downloadAdmitCard = async (appId: string) => {
    setErr('');
    setMsg('');
    setDownloadingId(appId);
    try {
      const file = await examinationApi.downloadAdmitCardPdf(appId);
      const ok = triggerBinaryFileDownload(file.buffer, file.contentType, file.filename);
      setMsg(ok ? `Downloaded ${file.filename}` : 'Admit card ready (mobile download via browser/PDF viewer).');
    } catch (e) {
      setErr(tErr(normalizeApiError(e).message));
    } finally {
      setDownloadingId('');
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <AppHeader
        title={t('exam.title')}
        onBack={navigation.canGoBack() ? () => navigation.goBack() : undefined}
        rightActionIcon="refresh"
        onRightAction={loadExams}
      />
      <ScrollView
        contentContainerStyle={{ paddingBottom: bottomPadding }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadExams(); }} />}>
        <ResponsiveContainer size="medium">
          {err ? <HelperText type="error" visible>{err}</HelperText> : null}
          {msg ? <HelperText type="info" visible style={{ color: colors.success }}>{msg}</HelperText> : null}

          {loading ? (
            <Text style={[styles.muted, { color: colors.textSecondary }]}>{t('common.loading')}</Text>
          ) : exams.length === 0 ? (
            <FormSectionCard title={t('exam.title')}>
              <Text style={[styles.muted, { color: colors.textSecondary }]}>{t('common.noData')}</Text>
            </FormSectionCard>
          ) : (
            exams.map(exam => {
              const app = exam.my_application;
              const elig = exam.eligibility;
              return (
                <FormSectionCard
                  key={exam.id}
                  title={`${exam.exam_session_name} (${exam.academic_session})`}
                  subtitle={`${exam.department_code} • ${exam.programme_code} • Sem ${exam.semester_number} • ${exam.exam_type}`}>
                  <View style={styles.rowBetween}>
                    <Chip icon="calendar-clock">Deadline: {exam.application_deadline}</Chip>
                    <Chip icon={elig?.eligible ? 'check-circle' : 'alert-circle'}>
                      {elig?.eligible ? t('exam.eligible') : t('exam.notEligible')}
                    </Chip>
                  </View>
                  <Text style={[styles.meta, { color: colors.textSecondary }]}>Centre: {exam.exam_centre}</Text>
                  {elig?.attendance_pct !== undefined ? (
                    <Text style={[styles.meta, { color: colors.textSecondary }]}>
                      Recorded Attendance: {elig.attendance_pct}% ({elig.marked_classes || 0} classes marked)
                    </Text>
                  ) : null}

                  {elig && !elig.eligible && elig.reasons.length > 0 ? (
                    <View style={[styles.warnBox, { backgroundColor: colors.errorSoft }]}>
                      {elig.reasons.map((r, idx) => (
                        <Text key={idx} style={[styles.warnText, { color: colors.error }]}>• {r}</Text>
                      ))}
                    </View>
                  ) : null}

                  {exam.schedules && exam.schedules.length > 0 ? (
                    <View style={styles.block}>
                      <Text variant="labelLarge" style={[styles.subhead, { color: colors.primary }]}>{t('exam.schedules')}</Text>
                      {exam.schedules.map((slot, idx) => (
                        <Text key={idx} style={[styles.slotText, { color: colors.textMain }]}>
                          {slot.subject_code} ({slot.subject_name}) — {slot.exam_date} | {slot.start_time}–{slot.end_time} | {slot.exam_centre}
                        </Text>
                      ))}
                    </View>
                  ) : null}

                  {app ? (
                    <SubItemCard style={styles.appBox}>
                      <View style={styles.rowBetween}>
                        <Text variant="titleSmall" style={{ color: colors.textMain, fontWeight: '700' }}>Application Status</Text>
                        <StatusBadge status={app.status} />
                      </View>
                      {app.roll_number ? <Text style={[styles.boldText, { color: colors.primary }]}>Exam Roll No: {app.roll_number}</Text> : null}
                      <Text style={[styles.meta, { color: colors.textSecondary }]}>Subjects: {(app.subjects_applied || []).join(', ')}</Text>
                      {app.remarks ? <Text style={[styles.meta, { color: colors.textSecondary }]}>Remarks: {app.remarks}</Text> : null}
                      {app.results ? (
                        <View style={[styles.resultBox, { backgroundColor: colors.successSoft }]}>
                          <Text style={[styles.boldText, { color: colors.success }]}>
                            Published Result: {app.results.result_status || 'Declared'}
                            {app.results.sgpa != null ? ` • SGPA: ${app.results.sgpa}` : ''}
                            {app.results.cgpa != null ? ` • CGPA: ${app.results.cgpa}` : ''}
                          </Text>
                        </View>
                      ) : null}
                      {app.status === 'Approved' && exam.admit_cards_published ? (
                        <Button
                          mode="contained"
                          icon="file-pdf-box"
                          buttonColor={colors.primary}
                          textColor="#FFFFFF"
                          loading={downloadingId === app.id}
                          onPress={() => downloadAdmitCard(app.id)}
                          style={styles.btn}>
                          {t('exam.downloadAdmit')}
                        </Button>
                      ) : null}
                    </SubItemCard>
                  ) : (
                    <View style={styles.block}>
                      <TextInput
                        mode="outlined"
                        label="Subject Codes (comma-separated, optional override)"
                        value={subjectsInputMap[exam.id] || ''}
                        onChangeText={v => setSubjectsInputMap(prev => ({ ...prev, [exam.id]: v }))}
                        style={styles.input}
                      />
                      <TextInput
                        mode="outlined"
                        label={t('common.remarks')}
                        value={remarksMap[exam.id] || ''}
                        onChangeText={v => setRemarksMap(prev => ({ ...prev, [exam.id]: v }))}
                        style={styles.input}
                      />
                      <Button
                        mode="contained"
                        buttonColor={colors.primary}
                        textColor="#FFFFFF"
                        disabled={!elig?.eligible || submittingId === exam.id}
                        loading={submittingId === exam.id}
                        onPress={() => submitForm(exam)}>
                        {t('exam.applyForm')}
                      </Button>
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
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 6 },
  meta: { fontSize: 13, marginTop: 3 },
  muted: { textAlign: 'center', marginTop: 16 },
  warnBox: { borderRadius: 8, padding: 10, marginTop: 8, gap: 3 },
  warnText: { fontSize: 12 },
  block: { marginTop: 10, gap: 6 },
  subhead: { fontWeight: '700', marginBottom: 2 },
  slotText: { fontSize: 12.5 },
  appBox: { marginTop: 10, marginBottom: 0 },
  boldText: { fontWeight: '700', marginTop: 4 },
  resultBox: { marginTop: 8, padding: 8, borderRadius: 8 },
  input: { marginBottom: 6 },
  btn: { marginTop: 10 },
});
