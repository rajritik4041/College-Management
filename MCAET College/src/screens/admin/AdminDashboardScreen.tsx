import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { ProgressBar, Text } from 'react-native-paper';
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
import { adminApi } from '../../services/api';
import { normalizeApiError } from '../../services/apiClient';
import { useAppColors } from '../../theme/theme';

export const AdminDashboardScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const colors = useAppColors();
  const bottomPadding = useScrollBottomPadding();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      const res = await adminApi.getDashboard();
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

  const c = data?.counts;

  const kpis = [
    { label: 'Total Students', value: c?.total_students ?? 0, icon: 'account-group-outline', color: colors.primary },
    { label: 'Approved Students', value: c?.approved_students ?? 0, icon: 'check-circle-outline', color: colors.success },
    { label: 'Pending Regs', value: c?.pending_student_registrations ?? 0, icon: 'clock-alert-outline', color: colors.warning },
    { label: 'Total Faculty', value: c?.total_faculty ?? c?.total_professors ?? 0, icon: 'account-tie-outline', color: colors.accent },
    { label: 'Pending Faculty', value: c?.pending_professor_approvals ?? 0, icon: 'account-clock-outline', color: colors.error },
    { label: 'Departments', value: c?.total_departments ?? 0, icon: 'domain', color: colors.primary },
    { label: 'Academic Records', value: c?.total_academic_records ?? 0, icon: 'school-outline', color: colors.secondary },
    { label: 'Uploaded Docs', value: c?.total_uploaded_documents ?? 0, icon: 'folder-multiple-outline', color: colors.success },
  ];

  const menuItems = [
    { icon: 'account-group-outline', title: 'Students & Registrations', subtitle: 'Approvals, cohorts & profiles', route: 'AdminStudents' },
    { icon: 'account-tie-outline', title: 'Faculty, Scopes & Admins', subtitle: 'Verify faculty & assign scopes', route: 'AdminProfessors' },
    { icon: 'chart-box-outline', title: 'Institutional Analytics', subtitle: 'Live SGPA, CGPA & cohort metrics', route: 'AdminAnalytics' },
    { icon: 'database-import-outline', title: 'Bulk Student Import', subtitle: 'Upload Excel / CSV student sheets', route: 'AdminBulkImport' },
    { icon: 'calendar-check-outline', title: 'Attendance Reports', subtitle: 'Department & subject logs', route: 'AdminAttendanceReports' },
    { icon: 'bullhorn-outline', title: 'Notice Management', subtitle: 'Circulars, alerts & attachments', route: 'AdminNotices' },
    { icon: 'calendar-clock', title: 'Calendar & Timetable', subtitle: 'Schedule classes & exam dates', route: 'AdminCalendarTimetable' },
    { icon: 'lifebuoy', title: 'Student Helpdesk', subtitle: 'Support & record correction queue', route: 'AdminHelpdesk' },
    { icon: 'folder-multiple-outline', title: 'Student Document Vault', subtitle: 'Verify marksheets & certificates', route: 'AdminDocuments' },
    { icon: 'file-export-outline', title: 'Custom Reports & Export', subtitle: 'Filter & export Excel, CSV, PDF', route: 'AdminReports' },
    { icon: 'domain', title: 'Depts, Programmes & Sessions', subtitle: 'Academic structure configuration', route: 'AdminAcademicConfig' },
    { icon: 'comment-check-outline', title: 'Correction Requests', subtitle: 'Review locked record unlock requests', route: 'AdminCorrections' },
    { icon: 'shield-search', title: 'Audit Logs', subtitle: 'Security & activity trail', route: 'AdminAuditLogs' },
    { icon: 'file-document-edit-outline', title: 'Examinations', subtitle: 'Exam forms, roll nos & admit cards', route: 'AdminExaminations' },
    { icon: 'certificate-outline', title: 'Certificates', subtitle: 'Bonafide, TC & transcript issuance', route: 'AdminCertificates' },
    { icon: 'book-open-page-variant', title: 'Subjects & Curriculum', subtitle: 'Subjects & faculty teaching load', route: 'AdminCurriculum' },
    { icon: 'cash-multiple', title: 'Scholarships', subtitle: 'Schemes & application review', route: 'AdminScholarships' },
    { icon: 'briefcase-outline', title: 'Placements Cell', subtitle: 'Drives, resumes & shortlisting', route: 'AdminPlacements' },
    { icon: 'account-group-outline', title: 'Alumni & Grievances', subtitle: 'Alumni verification & feedback', route: 'AdminAlumniGrievance' },
    { icon: 'account-search', title: 'Global Search', subtitle: 'Unified search & saved presets', route: 'AdminGlobalSearch' },
    { icon: 'database-lock', title: 'Backups & System Health', subtitle: 'MongoDB metrics & SHA-256 backups', route: 'AdminSystemBackup' },
  ];

  const totalStudentsCount = Math.max(1, c?.total_students ?? 1);

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <AppHeader
        title="Admin Control Center"
        subtitle="MCAET Institutional Oversight"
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
              <SkeletonCard lines={4} />
            </>
          ) : error && !data ? (
            <EmptyState icon="alert-circle-outline" title="Failed to Load Dashboard" description={error} actionLabel="Retry" onAction={load} />
          ) : data ? (
            <>
              <ResponsiveGrid columns={4} minItemWidth={150} style={styles.sectionGap}>
                {kpis.map(k => (
                  <StatKpiCard
                    key={k.label}
                    label={k.label}
                    value={k.value}
                    icon={k.icon}
                    accentColor={k.color}
                  />
                ))}
              </ResponsiveGrid>

              <ResponsiveGrid columns={2} minItemWidth={260}>
                <FormSectionCard title="Department-Wise Student Distribution">
                  {data.department_statistics?.length ? (
                    <View style={styles.distList}>
                      {data.department_statistics.map((d: any) => (
                        <View key={d.department_code} style={styles.distItem}>
                          <View style={styles.statRow}>
                            <Text variant="bodyMedium" style={[styles.statLabel, { color: colors.textMain }]}>
                              {d.department_code}
                            </Text>
                            <View style={[styles.countPill, { backgroundColor: colors.surfaceTint }]}>
                              <Text variant="labelMedium" style={[styles.countText, { color: colors.primary }]}>
                                {d.count}
                              </Text>
                            </View>
                          </View>
                          <ProgressBar
                            progress={Math.min(1, (d.count || 0) / totalStudentsCount)}
                            color={colors.primary}
                            style={styles.distBar}
                          />
                        </View>
                      ))}
                    </View>
                  ) : (
                    <Text variant="bodySmall" style={{ color: colors.textSecondary }}>No student records yet</Text>
                  )}
                </FormSectionCard>

                <FormSectionCard title="Programme Distribution">
                  {data.programme_statistics?.length ? (
                    <View style={styles.distList}>
                      {data.programme_statistics.map((p: any) => (
                        <View key={p.programme_code} style={styles.distItem}>
                          <View style={styles.statRow}>
                            <Text variant="bodyMedium" style={[styles.statLabel, { color: colors.textMain }]}>
                              {p.programme_code}
                            </Text>
                            <View style={[styles.countPill, { backgroundColor: colors.surfaceTint }]}>
                              <Text variant="labelMedium" style={[styles.countText, { color: colors.secondary }]}>
                                {p.count}
                              </Text>
                            </View>
                          </View>
                          <ProgressBar
                            progress={Math.min(1, (p.count || 0) / totalStudentsCount)}
                            color={colors.secondary}
                            style={styles.distBar}
                          />
                        </View>
                      ))}
                    </View>
                  ) : (
                    <Text variant="bodySmall" style={{ color: colors.textSecondary }}>No programmes populated yet</Text>
                  )}
                </FormSectionCard>
              </ResponsiveGrid>

              <FormSectionCard
                title="Administration Modules"
                subtitle="Manage approvals, academic structures, documents, and custom exports.">
                <ResponsiveGrid columns={3} minItemWidth={240}>
                  {menuItems.map(item => (
                    <ModuleActionCard
                      key={item.route}
                      icon={item.icon}
                      title={item.title}
                      subtitle={item.subtitle}
                      onPress={() => navigation.navigate(item.route)}
                    />
                  ))}
                </ResponsiveGrid>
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
  sectionGap: { marginBottom: 14 },
  distList: { gap: 10 },
  distItem: { gap: 4 },
  statRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  statLabel: { fontWeight: '600', flex: 1, minWidth: 0 },
  countPill: { paddingHorizontal: 10, paddingVertical: 2, borderRadius: 999 },
  countText: { fontWeight: '700' },
  distBar: { height: 6, borderRadius: 4 },
});
