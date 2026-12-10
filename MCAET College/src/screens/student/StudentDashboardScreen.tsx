import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { Button, Card, Chip, Divider, ProgressBar, Text } from 'react-native-paper';
import { AppHeader } from '../../components/AppHeader';
import { EmptyState } from '../../components/EmptyState';
import {
  FormSectionCard,
  ModuleActionCard,
  ResponsiveContainer,
  ResponsiveGrid,
  useScrollBottomPadding,
} from '../../components/ResponsiveLayout';
import { SkeletonCard } from '../../components/SkeletonCard';
import { StatusBadge } from '../../components/StatusBadge';
import { studentApi } from '../../services/api';
import { normalizeApiError } from '../../services/apiClient';
import { CARD_SHADOW, RADII, useAppColors } from '../../theme/theme';
import type { StudentFullBundle } from '../../types';

export const StudentDashboardScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const colors = useAppColors();
  const bottomPadding = useScrollBottomPadding();
  const [bundle, setBundle] = useState<StudentFullBundle | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      const data = await studentApi.getMyRecord();
      setBundle(data);
    } catch (e) {
      setError(normalizeApiError(e).message);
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

  const handleSubmitApplication = async () => {
    setSubmitting(true);
    setError('');
    try {
      await studentApi.submitApplication();
      await load();
    } catch (e) {
      setError(normalizeApiError(e).message);
    } finally {
      setSubmitting(false);
    }
  };

  const student = bundle?.student;
  const canSubmit =
    student?.application_status === 'profile_incomplete' ||
    student?.application_status === 'correction_required';

  const moduleCards = student
    ? [
        {
          route: 'Semesters',
          icon: 'school-outline',
          color: colors.primary,
          title: student.programme_level === 'PHD' ? 'PhD Research' : 'Semester Academics',
          subtitle:
            student.programme_level === 'PHD'
              ? 'Coursework & Thesis'
              : `Sem ${student.current_semester} • ${bundle?.semester_results?.length || 0} submitted`,
        },
        {
          route: 'Documents',
          icon: 'folder-lock',
          color: colors.secondary,
          title: 'Document Vault',
          subtitle: `${bundle?.documents?.length || 0} uploaded files`,
        },
        {
          route: 'StudentAttendance',
          icon: 'calendar-check-outline',
          color: colors.success,
          title: 'Attendance',
          subtitle: 'Subject-wise log & %',
        },
        {
          route: 'CalendarTimetable',
          icon: 'calendar-clock',
          color: colors.accent,
          title: 'Timetable & Calendar',
          subtitle: 'Schedule & exam dates',
        },
        {
          route: 'StudentNotices',
          icon: 'bullhorn-outline',
          color: colors.warning,
          title: 'Notices',
          subtitle: 'Latest & Exam alerts',
        },
        {
          route: 'DigitalIdCard',
          icon: 'card-account-details-outline',
          color: colors.primary,
          title: 'Digital ID Card',
          subtitle: 'QR Card & PDF export',
        },
        {
          route: 'StudentHelpdesk',
          icon: 'lifebuoy',
          color: colors.secondary,
          title: 'Student Helpdesk',
          subtitle: 'Support & corrections',
        },
        {
          route: 'VerificationStatus',
          icon: 'check-decagram-outline',
          color: colors.success,
          title: 'Verification Status',
          subtitle: 'Track approvals',
        },
        {
          route: 'Examinations',
          icon: 'file-document-edit-outline',
          color: colors.primary,
          title: 'Examinations',
          subtitle: 'Forms, Admit Cards & Results',
        },
        {
          route: 'Certificates',
          icon: 'certificate-outline',
          color: colors.accent,
          title: 'Certificates',
          subtitle: 'Bonafide, TC & Transcripts',
        },
        {
          route: 'Curriculum',
          icon: 'book-open-page-variant',
          color: colors.secondary,
          title: 'Subjects & Curriculum',
          subtitle: 'Semester syllabus & credits',
        },
        {
          route: 'Scholarships',
          icon: 'cash-multiple',
          color: colors.success,
          title: 'Scholarships',
          subtitle: 'Apply & track verification',
        },
        {
          route: 'Placements',
          icon: 'briefcase-outline',
          color: colors.primary,
          title: 'Placements',
          subtitle: 'Drives, Internships & Resume',
        },
        {
          route: 'Alumni',
          icon: 'account-tie-outline',
          color: colors.secondary,
          title: 'Alumni Network',
          subtitle: 'Directory & Events',
        },
        {
          route: 'FeedbackGrievance',
          icon: 'comment-alert-outline',
          color: colors.warning,
          title: 'Feedback & Grievance',
          subtitle: 'Anonymous or tracked tickets',
        },
      ]
    : [];

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <AppHeader
        title="Student Portal"
        subtitle="MCAET Academic Record System"
        rightActionIcon="bell-outline"
        onRightAction={() => navigation.navigate('Notifications')}
      />

      <ScrollView
        contentContainerStyle={{ paddingBottom: bottomPadding }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}>
        <ResponsiveContainer size="wide">
          {loading ? (
            <>
              <SkeletonCard lines={4} />
              <SkeletonCard lines={3} />
            </>
          ) : error && !student ? (
            <EmptyState icon="wifi-off" title="Unable to Load Profile" description={error} actionLabel="Retry" onAction={load} />
          ) : student ? (
            <>
              <Card style={[styles.heroCard, { backgroundColor: colors.brandBannerBg }]}>
                <Card.Content style={styles.heroBody}>
                  <View style={styles.heroTop}>
                    <View style={styles.heroTextWrap}>
                      <Text variant="titleLarge" style={styles.heroName}>
                        {student.full_name}
                      </Text>
                      <Text variant="bodySmall" style={styles.heroMeta}>
                        Enrollment: {student.enrollment_number}
                      </Text>
                      <Text variant="bodySmall" style={styles.heroMeta}>
                        {[
                          student.department_code,
                          student.programme_code,
                          student.current_academic_year ? `Year ${student.current_academic_year}` : null,
                          student.current_semester
                            ? `Semester ${student.current_semester}${student.section_name ? ` (Sec ${student.section_name})` : ''}`
                            : null,
                        ]
                          .filter(Boolean)
                          .join(' • ')}
                      </Text>
                    </View>
                    <StatusBadge status={student.application_status} />
                  </View>
                </Card.Content>
              </Card>

              {(student.application_status === 'correction_required' || student.application_status === 'rejected') && (
                <Card style={[styles.alertCard, { backgroundColor: colors.warningSoft, borderColor: colors.warningBorder }]}>
                  <Card.Content>
                    <Text variant="titleSmall" style={[styles.alertTitle, { color: colors.warning }]}>
                      {student.application_status === 'correction_required' ? 'Action Required: Corrections Requested' : 'Application Rejected'}
                    </Text>
                    <Text variant="bodySmall" style={[styles.alertDesc, { color: colors.textMain }]}>
                      {student.professor_remarks || student.admin_remarks || 'Review flagged sections and resubmit.'}
                    </Text>
                  </Card.Content>
                </Card>
              )}

              {error ? (
                <Card style={[styles.alertCard, { backgroundColor: colors.errorSoft, borderColor: colors.error }]}>
                  <Card.Content>
                    <Text style={{ color: colors.error }}>{error}</Text>
                  </Card.Content>
                </Card>
              ) : null}

              <Card style={[styles.card, CARD_SHADOW, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <Card.Content>
                  <Text variant="titleMedium" style={[styles.sectionTitle, { color: colors.primary }]}>
                    Registration &amp; Profile Wizard
                  </Text>
                  <View style={styles.chipRow}>
                    <Chip icon={student.personal_info?.father_name ? 'check' : 'clock-outline'} onPress={() => navigation.navigate('StudentWizard', { initialStep: 0 })}>
                      1. Personal
                    </Chip>
                    <Chip icon="check" onPress={() => navigation.navigate('StudentWizard', { initialStep: 1 })}>
                      2. Admission
                    </Chip>
                    <Chip icon={student.tenth_info ? 'check' : 'clock-outline'} onPress={() => navigation.navigate('StudentWizard', { initialStep: 2 })}>
                      3. Class 10th
                    </Chip>
                    <Chip icon={student.twelfth_info ? 'check' : 'clock-outline'} onPress={() => navigation.navigate('StudentWizard', { initialStep: 3 })}>
                      4. Class 12th
                    </Chip>
                    <Chip
                      icon={(bundle?.previous_qualifications?.length || student.phd_profile?.research_topic) ? 'check' : 'plus'}
                      onPress={() => navigation.navigate('StudentWizard', { initialStep: 4 })}>
                      {student.programme_level === 'PHD' ? '5. PhD Research' : '5. Prev Quals'}
                    </Chip>
                  </View>

                  <Divider style={styles.divider} />
                  <View style={styles.btnRow}>
                    <Button
                      mode="outlined"
                      icon="file-edit-outline"
                      onPress={() => navigation.navigate('StudentWizard', { initialStep: 0 })}
                      style={styles.flexBtn}>
                      Open Wizard
                    </Button>
                    {canSubmit && (
                      <Button
                        mode="contained"
                        buttonColor={colors.success}
                        textColor="#FFFFFF"
                        icon="send-check"
                        loading={submitting}
                        disabled={submitting}
                        onPress={handleSubmitApplication}
                        style={styles.flexBtn}>
                        Submit Application
                      </Button>
                    )}
                  </View>
                </Card.Content>
              </Card>

              <FormSectionCard
                title="Student Portal Modules"
                subtitle="Access academics, documents, attendance, exams, certificates, and support.">
                <ResponsiveGrid columns={3} minItemWidth={240}>
                  {moduleCards.map(m => (
                    <ModuleActionCard
                      key={m.route}
                      icon={m.icon}
                      iconColor={m.color}
                      title={m.title}
                      subtitle={m.subtitle}
                      onPress={() => navigation.navigate(m.route)}
                    />
                  ))}
                </ResponsiveGrid>
              </FormSectionCard>

              {bundle?.profile_completion ? (
                <FormSectionCard
                  title={`Profile Completion & Verification (${bundle.profile_completion.completion_percentage}%)`}
                  subtitle={`Verified: ${bundle.profile_completion.verification_percentage}% • Track required sections & documents.`}>
                  <ProgressBar
                    progress={bundle.profile_completion.completion_percentage / 100}
                    color={bundle.profile_completion.completion_percentage === 100 ? colors.success : colors.primary}
                    style={styles.progressBar}
                  />
                  <ResponsiveGrid columns={2} minItemWidth={250}>
                    {bundle.profile_completion.items.map(it => (
                      <View key={it.key} style={[styles.completionRow, { borderColor: colors.border }]}>
                        <Text variant="bodySmall" style={[styles.completionLabel, { color: colors.textMain }]}>
                          {it.label}
                        </Text>
                        <StatusBadge status={it.status.toLowerCase().replace(/\s+/g, '_')} />
                      </View>
                    ))}
                  </ResponsiveGrid>
                  {bundle.profile_completion.action_required.length > 0 && (
                    <View style={[styles.actionReqBox, { backgroundColor: colors.warningSoft, borderColor: colors.warningBorder }]}>
                      <Text variant="labelMedium" style={[styles.actionReqTitle, { color: colors.warning }]}>
                        Action Required:
                      </Text>
                      {bundle.profile_completion.action_required.map((msg, i) => (
                        <Text key={i} variant="bodySmall" style={{ color: colors.textMain }}>
                          • {msg}
                        </Text>
                      ))}
                    </View>
                  )}
                </FormSectionCard>
              ) : null}
            </>
          ) : null}
        </ResponsiveContainer>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  heroCard: { borderRadius: RADII.xl, marginBottom: 14 },
  heroBody: { gap: 6 },
  heroTop: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 },
  heroTextWrap: { flex: 1, minWidth: 180 },
  heroName: { color: '#FFFFFF', fontWeight: '700' },
  heroMeta: { color: 'rgba(255,255,255,0.88)', marginTop: 2 },
  alertCard: { borderRadius: RADII.md, marginBottom: 14, borderWidth: 1 },
  alertTitle: { fontWeight: '700' },
  alertDesc: { marginTop: 4 },
  card: { borderRadius: RADII.lg, marginBottom: 14, borderWidth: 1 },
  sectionTitle: { fontWeight: '700', marginBottom: 10 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  divider: { marginVertical: 12 },
  btnRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  flexBtn: { flex: 1, minWidth: 140 },
  progressBar: { height: 8, borderRadius: 4, marginBottom: 12 },
  completionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 6,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  completionLabel: { flex: 1, minWidth: 130, fontWeight: '600' },
  actionReqBox: { marginTop: 12, padding: 10, borderRadius: 8, borderWidth: 1, gap: 3 },
  actionReqTitle: { fontWeight: '700', marginBottom: 2 },
});
