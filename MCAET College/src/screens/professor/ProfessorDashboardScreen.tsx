import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { Button, Card, Chip, Text } from 'react-native-paper';
import { AppHeader } from '../../components/AppHeader';
import { EmptyState } from '../../components/EmptyState';
import {
  FormSectionCard,
  ModuleActionCard,
  ResponsiveContainer,
  ResponsiveGrid,
  StatKpiCard,
  useScrollBottomPadding,
} from '../../components/ResponsiveLayout';
import { SkeletonCard } from '../../components/SkeletonCard';
import { StatusBadge } from '../../components/StatusBadge';
import { professorApi } from '../../services/api';
import { normalizeApiError } from '../../services/apiClient';
import { CARD_SHADOW, RADII, useAppColors } from '../../theme/theme';

export const ProfessorDashboardScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const colors = useAppColors();
  const bottomPadding = useScrollBottomPadding();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      const res = await professorApi.getDashboard();
      setData(res);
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

  const stats = data?.statistics;

  const moduleActions = [
    { icon: 'calendar-check', title: 'Attendance', subtitle: 'Mark class register', route: 'FacultyAttendance', color: colors.success },
    { icon: 'bullhorn', title: 'Notices', subtitle: 'Publish scoped circulars', route: 'FacultyNotices', color: colors.warning },
    { icon: 'calendar-clock', title: 'Timetable', subtitle: 'Teaching schedule', route: 'CalendarTimetable', color: colors.accent },
    { icon: 'lifebuoy', title: 'Helpdesk', subtitle: 'Student requests', route: 'FacultyHelpdesk', color: colors.secondary },
    { icon: 'file-document-edit-outline', title: 'Exams', subtitle: 'Verify exam forms', route: 'FacultyExaminations', color: colors.primary },
    { icon: 'book-open-page-variant', title: 'Curriculum', subtitle: 'Subjects & teaching load', route: 'FacultyCurriculum', color: colors.secondary },
    { icon: 'comment-alert-outline', title: 'Grievances', subtitle: 'Department tickets', route: 'FacultyGrievances', color: colors.warning },
    { icon: 'message-draw', title: 'Feedback', subtitle: 'Submit portal feedback', route: 'FeedbackGrievance', color: colors.accent },
  ];

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <AppHeader
        title="Faculty Verification Portal"
        rightActionIcon="bell-outline"
        onRightAction={() => navigation.navigate('Notifications')}
      />
      <ScrollView
        contentContainerStyle={{ paddingBottom: bottomPadding }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}>
        <ResponsiveContainer size="wide">
          {loading ? (
            <>
              <SkeletonCard lines={3} />
              <SkeletonCard lines={4} />
            </>
          ) : error && !data ? (
            <EmptyState icon="shield-alert-outline" title="Faculty Access Unavailable" description={error} actionLabel="Retry" onAction={load} />
          ) : data ? (
            <>
              <Card style={[styles.hero, { backgroundColor: colors.brandBannerBg }]}>
                <Card.Content style={styles.heroBody}>
                  <Text variant="titleLarge" style={styles.heroName}>
                    {data.professor?.full_name || 'Faculty Member'}
                  </Text>
                  <Text variant="bodySmall" style={styles.heroMeta}>
                    {data.professor?.designation || 'Faculty'} • {data.professor?.department_code || 'MCAET'} • ID: {data.professor?.employee_id || '—'}
                  </Text>
                </Card.Content>
              </Card>

              <ResponsiveGrid columns={4} minItemWidth={150} style={styles.gridGap}>
                <StatKpiCard
                  label="Assigned Students"
                  value={stats?.total_assigned_students ?? 0}
                  icon="account-group-outline"
                  accentColor={colors.primary}
                />
                <StatKpiCard
                  label="Pending Review"
                  value={stats?.pending_verification ?? 0}
                  icon="clock-alert-outline"
                  accentColor={colors.warning}
                />
                <StatKpiCard
                  label="Approved"
                  value={stats?.professor_approved ?? 0}
                  icon="check-circle-outline"
                  accentColor={colors.success}
                />
                <StatKpiCard
                  label="Corrections / Rejected"
                  value={(stats?.correction_required ?? 0) + (stats?.rejected ?? 0)}
                  icon="alert-circle-outline"
                  accentColor={colors.error}
                />
              </ResponsiveGrid>

              <Card style={[styles.card, CARD_SHADOW, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <Card.Content style={styles.cardBody}>
                  <Text variant="titleMedium" style={[styles.sectionTitle, { color: colors.primary }]}>
                    Authorized Assignments
                  </Text>
                  {!(data.assignments?.length) ? (
                    <Text variant="bodySmall" style={{ color: colors.textSecondary }}>
                      No department/section assignments active yet. Contact Administrator.
                    </Text>
                  ) : (
                    <View style={styles.chipWrap}>
                      {(data.assignments || []).map((a: any) => (
                        <Chip key={a.id} icon="domain">
                          {a.department_code} • {a.programme_code || 'All'} • Y{a.academic_year || '*'} • Sec {a.section_name || '*'}
                          {a.designation ? ` (${a.designation})` : ''}
                        </Chip>
                      ))}
                    </View>
                  )}
                  <View style={styles.btnRow}>
                    <Button
                      mode="contained"
                      buttonColor={colors.primary}
                      textColor="#FFFFFF"
                      onPress={() => navigation.navigate('AssignedStudents')}
                      style={styles.flexBtn}>
                      Review Students &amp; Approvals
                    </Button>
                    <Button mode="outlined" onPress={() => navigation.navigate('VerificationHistory')} style={styles.flexBtn}>
                      History
                    </Button>
                  </View>
                </Card.Content>
              </Card>

              <FormSectionCard title="Faculty Modules" subtitle="Manage attendance, circulars, exams, curriculum, and student requests.">
                <ResponsiveGrid columns={3} minItemWidth={225}>
                  {moduleActions.map(item => (
                    <ModuleActionCard
                      key={item.route}
                      icon={item.icon}
                      iconColor={item.color}
                      title={item.title}
                      subtitle={item.subtitle}
                      onPress={() => navigation.navigate(item.route)}
                    />
                  ))}
                </ResponsiveGrid>
              </FormSectionCard>

              <Card style={[styles.card, CARD_SHADOW, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <Card.Content style={styles.cardBody}>
                  <Text variant="titleMedium" style={[styles.sectionTitle, { color: colors.primary }]}>
                    Recent Verification Decisions
                  </Text>
                  {(data.recent_verifications || []).length === 0 ? (
                    <Text variant="bodySmall" style={{ color: colors.textSecondary }}>
                      No recent verification decisions recorded yet.
                    </Text>
                  ) : (
                    (data.recent_verifications || []).slice(0, 5).map((v: any) => (
                      <View key={v.id} style={[styles.histRow, { borderBottomColor: colors.border }]}>
                        <View style={styles.histTextWrap}>
                          <Text variant="bodyMedium" style={[styles.histType, { color: colors.textMain }]}>
                            {v.target_type.toUpperCase()}
                          </Text>
                          <Text variant="bodySmall" style={{ color: colors.textSecondary }}>
                            {v.remarks || 'No remarks'}
                          </Text>
                        </View>
                        <StatusBadge status={v.decision} />
                      </View>
                    ))
                  )}
                </Card.Content>
              </Card>
            </>
          ) : null}
        </ResponsiveContainer>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  hero: { borderRadius: RADII.xl, marginBottom: 14 },
  heroBody: { gap: 4 },
  heroName: { color: '#FFFFFF', fontWeight: '700' },
  heroMeta: { color: 'rgba(255,255,255,0.88)' },
  gridGap: { marginBottom: 14 },
  card: { borderRadius: RADII.lg, marginBottom: 14, borderWidth: 1 },
  cardBody: { gap: 10 },
  sectionTitle: { fontWeight: '700' },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  btnRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 4 },
  flexBtn: { flex: 1, minWidth: 185 },
  histRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  histTextWrap: { flex: 1, minWidth: 160 },
  histType: { fontWeight: '600' },
});
