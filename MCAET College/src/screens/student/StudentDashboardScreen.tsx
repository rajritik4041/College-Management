import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { Button, Card, Chip, Divider, ProgressBar, Text, useTheme } from 'react-native-paper';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { AppHeader } from '../../components/AppHeader';
import { EmptyState } from '../../components/EmptyState';
import { FormSectionCard, ResponsiveContainer, ResponsiveGrid } from '../../components/ResponsiveLayout';
import { SkeletonCard } from '../../components/SkeletonCard';
import { StatusBadge } from '../../components/StatusBadge';
import { studentApi } from '../../services/api';
import { normalizeApiError } from '../../services/apiClient';
import { PALETTE } from '../../theme/theme';
import type { StudentFullBundle } from '../../types';

export const StudentDashboardScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const theme = useTheme();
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

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <AppHeader
        title="Student Portal"
        subtitle="MCAET Academic Record System"
        rightActionIcon="bell-outline"
        onRightAction={() => navigation.navigate('Notifications')}
      />

      <ScrollView
        contentContainerStyle={styles.content}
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
              <Card style={[styles.heroCard, { backgroundColor: PALETTE.primary }]}>
                <Card.Content style={{ gap: 6 }}>
                  <View style={styles.heroTop}>
                    <View style={{ flex: 1 }}>
                      <Text variant="titleLarge" style={styles.heroName}>
                        {student.full_name}
                      </Text>
                      <Text variant="bodySmall" style={styles.heroMeta}>
                        Enrollment: {student.enrollment_number}
                      </Text>
                      <Text variant="bodySmall" style={styles.heroMeta}>
                        {student.department_code} • {student.programme_code} • Year {student.current_academic_year} • Semester {student.current_semester} (Sec {student.section_name})
                      </Text>
                    </View>
                    <StatusBadge status={student.application_status} />
                  </View>
                </Card.Content>
              </Card>

            {(student.application_status === 'correction_required' || student.application_status === 'rejected') && (
              <Card style={[styles.alertCard, { backgroundColor: PALETTE.warningSoft }]}>
                <Card.Content>
                  <Text variant="titleSmall" style={{ color: '#92400E', fontWeight: '700' }}>
                    {student.application_status === 'correction_required' ? 'Action Required: Corrections Requested' : 'Application Rejected'}
                  </Text>
                  <Text variant="bodySmall" style={{ color: '#78350F', marginTop: 4 }}>
                    {student.professor_remarks || student.admin_remarks || 'Review flagged sections and resubmit.'}
                  </Text>
                </Card.Content>
              </Card>
            )}

            {error ? (
              <Card style={[styles.alertCard, { backgroundColor: PALETTE.errorSoft }]}>
                <Card.Content>
                  <Text style={{ color: PALETTE.error }}>{error}</Text>
                </Card.Content>
              </Card>
            ) : null}

            <Card style={[styles.card, { backgroundColor: theme.colors.surface }]}>
              <Card.Content>
                <Text variant="titleMedium" style={styles.sectionTitle}>
                  Registration & Profile Wizard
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

                <Divider style={{ marginVertical: 12 }} />
                <View style={styles.btnRow}>
                  <Button
                    mode="outlined"
                    icon="file-edit-outline"
                    onPress={() => navigation.navigate('StudentWizard', { initialStep: 0 })}
                    style={{ flex: 1 }}>
                    Open Wizard
                  </Button>
                  {canSubmit && (
                    <Button
                      mode="contained"
                      buttonColor={PALETTE.success}
                      icon="send-check"
                      loading={submitting}
                      disabled={submitting}
                      onPress={handleSubmitApplication}
                      style={{ flex: 1 }}>
                      Submit Application
                    </Button>
                  )}
                </View>
              </Card.Content>
            </Card>

            <ResponsiveGrid columns={3} style={{ marginBottom: 14 }}>
              <Card style={[styles.gridCard, { backgroundColor: theme.colors.surface }]} onPress={() => navigation.navigate('Semesters')}>
                <Card.Content style={styles.gridContent}>
                  <Icon name="school-outline" size={28} color={PALETTE.primary} />
                  <Text variant="titleSmall" style={styles.gridTitle}>
                    {student.programme_level === 'PHD' ? 'PhD Research' : 'Semester Academics'}
                  </Text>
                  <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
                    {student.programme_level === 'PHD'
                      ? 'Coursework & Thesis'
                      : `Sem ${student.current_semester} • ${bundle?.semester_results?.length || 0} submitted`}
                  </Text>
                </Card.Content>
              </Card>

              <Card style={[styles.gridCard, { backgroundColor: theme.colors.surface }]} onPress={() => navigation.navigate('Documents')}>
                <Card.Content style={styles.gridContent}>
                  <Icon name="folder-lock-outline" size={28} color={PALETTE.secondary} />
                  <Text variant="titleSmall" style={styles.gridTitle}>
                    Document Vault
                  </Text>
                  <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
                    {bundle?.documents?.length || 0} uploaded files
                  </Text>
                </Card.Content>
              </Card>

              <Card style={[styles.gridCard, { backgroundColor: theme.colors.surface }]} onPress={() => navigation.navigate('StudentAttendance')}>
                <Card.Content style={styles.gridContent}>
                  <Icon name="calendar-check-outline" size={28} color={PALETTE.success} />
                  <Text variant="titleSmall" style={styles.gridTitle}>
                    Attendance
                  </Text>
                  <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
                    Subject-wise log &amp; %
                  </Text>
                </Card.Content>
              </Card>

              <Card style={[styles.gridCard, { backgroundColor: theme.colors.surface }]} onPress={() => navigation.navigate('CalendarTimetable')}>
                <Card.Content style={styles.gridContent}>
                  <Icon name="calendar-clock" size={28} color={PALETTE.accent} />
                  <Text variant="titleSmall" style={styles.gridTitle}>
                    Timetable &amp; Calendar
                  </Text>
                  <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
                    Schedule &amp; exam dates
                  </Text>
                </Card.Content>
              </Card>

              <Card style={[styles.gridCard, { backgroundColor: theme.colors.surface }]} onPress={() => navigation.navigate('StudentNotices')}>
                <Card.Content style={styles.gridContent}>
                  <Icon name="bullhorn-outline" size={28} color={PALETTE.warning} />
                  <Text variant="titleSmall" style={styles.gridTitle}>
                    Notices
                  </Text>
                  <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
                    Latest &amp; Exam alerts
                  </Text>
                </Card.Content>
              </Card>

              <Card style={[styles.gridCard, { backgroundColor: theme.colors.surface }]} onPress={() => navigation.navigate('DigitalIdCard')}>
                <Card.Content style={styles.gridContent}>
                  <Icon name="card-account-details-outline" size={28} color={PALETTE.primary} />
                  <Text variant="titleSmall" style={styles.gridTitle}>
                    Digital ID Card
                  </Text>
                  <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
                    QR Card &amp; PDF export
                  </Text>
                </Card.Content>
              </Card>

              <Card style={[styles.gridCard, { backgroundColor: theme.colors.surface }]} onPress={() => navigation.navigate('StudentHelpdesk')}>
                <Card.Content style={styles.gridContent}>
                  <Icon name="lifebuoy" size={28} color={PALETTE.secondary} />
                  <Text variant="titleSmall" style={styles.gridTitle}>
                    Student Helpdesk
                  </Text>
                  <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
                    Support &amp; corrections
                  </Text>
                </Card.Content>
              </Card>

              <Card style={[styles.gridCard, { backgroundColor: theme.colors.surface }]} onPress={() => navigation.navigate('VerificationStatus')}>
                <Card.Content style={styles.gridContent}>
                  <Icon name="check-decagram-outline" size={28} color={PALETTE.success} />
                  <Text variant="titleSmall" style={styles.gridTitle}>
                    Verification Status
                  </Text>
                  <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
                    Track approvals
                  </Text>
                </Card.Content>
              </Card>
            </ResponsiveGrid>

            {bundle?.profile_completion ? (
              <FormSectionCard
                title={`Profile Completion & Verification (${bundle.profile_completion.completion_percentage}%)`}
                subtitle={`Verified: ${bundle.profile_completion.verification_percentage}% • Track required sections & documents.`}>
                <ProgressBar
                  progress={bundle.profile_completion.completion_percentage / 100}
                  color={bundle.profile_completion.completion_percentage === 100 ? PALETTE.success : PALETTE.primary}
                  style={{ height: 8, borderRadius: 4, marginBottom: 12 }}
                />
                <ResponsiveGrid columns={2}>
                  {bundle.profile_completion.items.map(it => (
                    <View key={it.key} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 4 }}>
                      <Text variant="bodySmall" style={{ flex: 1, fontWeight: '600' }}>
                        {it.label}
                      </Text>
                      <StatusBadge status={it.status.toLowerCase().replace(/\s+/g, '_')} />
                    </View>
                  ))}
                </ResponsiveGrid>
                {bundle.profile_completion.action_required.length > 0 && (
                  <View style={{ marginTop: 10, padding: 10, borderRadius: 8, backgroundColor: PALETTE.warningSoft }}>
                    <Text variant="labelMedium" style={{ fontWeight: '700', color: '#92400E', marginBottom: 4 }}>
                      Action Required:
                    </Text>
                    {bundle.profile_completion.action_required.map((msg, i) => (
                      <Text key={i} variant="bodySmall" style={{ color: '#78350F' }}>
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
  content: { paddingBottom: 32 },
  heroCard: { borderRadius: 16, marginBottom: 14 },
  heroTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 },
  heroName: { color: '#FFFFFF', fontWeight: '700' },
  heroMeta: { color: 'rgba(255,255,255,0.86)', marginTop: 2 },
  alertCard: { borderRadius: 12, marginBottom: 14 },
  card: { borderRadius: 14, marginBottom: 14, borderWidth: 1, borderColor: PALETTE.border },
  sectionTitle: { fontWeight: '700', color: PALETTE.primary, marginBottom: 10 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  btnRow: { flexDirection: 'row', gap: 10 },
  gridCard: { borderRadius: 14, borderWidth: 1, borderColor: PALETTE.border },
  gridContent: { alignItems: 'flex-start', gap: 4 },
  gridTitle: { fontWeight: '700', marginTop: 4 },
});
