import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { Card, Text, useTheme } from 'react-native-paper';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { AppHeader } from '../../components/AppHeader';
import { EmptyState } from '../../components/EmptyState';
import { FormSectionCard, ResponsiveContainer, ResponsiveGrid } from '../../components/ResponsiveLayout';
import { SkeletonCard } from '../../components/SkeletonCard';
import { adminApi } from '../../services/api';
import { normalizeApiError } from '../../services/apiClient';
import { PALETTE } from '../../theme/theme';

export const AdminDashboardScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const theme = useTheme();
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
    { label: 'Total Students', value: c?.total_students ?? 0, color: PALETTE.primary },
    { label: 'Approved Students', value: c?.approved_students ?? 0, color: PALETTE.success },
    { label: 'Pending Student Regs', value: c?.pending_student_registrations ?? 0, color: PALETTE.warning },
    { label: 'Total Faculty', value: c?.total_faculty ?? c?.total_professors ?? 0, color: PALETTE.accent },
    { label: 'Pending Faculty', value: c?.pending_professor_approvals ?? 0, color: PALETTE.error },
    { label: 'Departments', value: c?.total_departments ?? 0, color: PALETTE.primary },
    { label: 'Academic Records', value: c?.total_academic_records ?? 0, color: PALETTE.secondary },
    { label: 'Uploaded Documents', value: c?.total_uploaded_documents ?? 0, color: PALETTE.success },
  ];

  const menuItems = [
    { icon: 'account-group-outline', title: 'Students & Registrations', route: 'AdminStudents' },
    { icon: 'account-tie-outline', title: 'Faculty, Scopes & Admins', route: 'AdminProfessors' },
    { icon: 'chart-box-outline', title: 'Institutional Analytics', route: 'AdminAnalytics' },
    { icon: 'database-import-outline', title: 'Bulk Student Import', route: 'AdminBulkImport' },
    { icon: 'calendar-check-outline', title: 'Attendance Reports', route: 'AdminAttendanceReports' },
    { icon: 'bullhorn-outline', title: 'Notice Management', route: 'AdminNotices' },
    { icon: 'calendar-clock', title: 'Calendar & Timetable', route: 'AdminCalendarTimetable' },
    { icon: 'lifebuoy', title: 'Student Helpdesk', route: 'AdminHelpdesk' },
    { icon: 'folder-multiple-outline', title: 'Student Document Vault', route: 'AdminDocuments' },
    { icon: 'file-export-outline', title: 'Custom Student Report & Export', route: 'AdminReports' },
    { icon: 'domain', title: 'Depts, Programmes & Sessions', route: 'AdminAcademicConfig' },
    { icon: 'comment-check-outline', title: 'Correction Requests', route: 'AdminCorrections' },
    { icon: 'shield-search', title: 'Audit Logs', route: 'AdminAuditLogs' },
  ];

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <AppHeader
        title="Admin Control Center"
        subtitle="MCAET Institutional Oversight"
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
              <SkeletonCard lines={4} />
            </>
          ) : error && !data ? (
            <EmptyState icon="alert-circle-outline" title="Failed to Load Dashboard" description={error} actionLabel="Retry" onAction={load} />
          ) : data ? (
            <>
              <ResponsiveGrid columns={4} style={{ marginBottom: 14 }}>
                {kpis.map(k => (
                  <Card key={k.label} style={[styles.kpiCard, { backgroundColor: theme.colors.surface }]}>
                    <Card.Content>
                      <Text variant="headlineSmall" style={{ fontWeight: '700', color: k.color }}>
                        {k.value}
                      </Text>
                      <Text variant="labelSmall" style={{ color: theme.colors.onSurfaceVariant }}>
                        {k.label}
                      </Text>
                    </Card.Content>
                  </Card>
                ))}
              </ResponsiveGrid>

              <ResponsiveGrid columns={2}>
                <FormSectionCard title="Department-Wise Students">
                  {data.department_statistics?.length ? (
                    data.department_statistics.map((d: any) => (
                      <View key={d.department_code} style={styles.statRow}>
                        <Text variant="bodyMedium">{d.department_code}</Text>
                        <Text variant="bodyMedium" style={{ fontWeight: '700' }}>{d.count}</Text>
                      </View>
                    ))
                  ) : (
                    <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>No student records yet</Text>
                  )}
                </FormSectionCard>

                <FormSectionCard title="Programme Distribution">
                  {data.programme_statistics?.length ? (
                    data.programme_statistics.map((p: any) => (
                      <View key={p.programme_code} style={styles.statRow}>
                        <Text variant="bodyMedium">{p.programme_code}</Text>
                        <Text variant="bodyMedium" style={{ fontWeight: '700' }}>{p.count}</Text>
                      </View>
                    ))
                  ) : (
                    <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>No programmes populated yet</Text>
                  )}
                </FormSectionCard>
              </ResponsiveGrid>

              <FormSectionCard title="Administration Modules" subtitle="Manage approvals, academic structures, documents, and custom exports.">
                <ResponsiveGrid columns={3}>
                  {menuItems.map(item => (
                    <Card
                      key={item.route}
                      style={[styles.menuCard, { backgroundColor: theme.colors.surface }]}
                      onPress={() => navigation.navigate(item.route)}>
                      <Card.Content style={{ gap: 6 }}>
                        <Icon name={item.icon} size={26} color={PALETTE.primary} />
                        <Text variant="titleSmall" style={{ fontWeight: '700' }}>
                          {item.title}
                        </Text>
                      </Card.Content>
                    </Card>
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
  content: { paddingBottom: 32 },
  kpiCard: { borderRadius: 12, borderWidth: 1, borderColor: PALETTE.border },
  statRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 3 },
  menuCard: { borderRadius: 12, borderWidth: 1, borderColor: PALETTE.border },
});
