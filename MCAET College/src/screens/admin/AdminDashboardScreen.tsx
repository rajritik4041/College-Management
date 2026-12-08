import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { Card, Text, useTheme } from 'react-native-paper';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { AppHeader } from '../../components/AppHeader';
import { EmptyState } from '../../components/EmptyState';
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

  const menuItems = [
    { icon: 'account-group-outline', title: 'Student Management', route: 'AdminStudents' },
    { icon: 'account-tie-outline', title: 'Professor Approvals & Assignments', route: 'AdminProfessors' },
    { icon: 'domain', title: 'Depts, Programmes & Sessions', route: 'AdminAcademicConfig' },
    { icon: 'comment-check-outline', title: 'Correction Requests', route: 'AdminCorrections' },
    { icon: 'file-chart-outline', title: 'Authorized Reports', route: 'AdminReports' },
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
        {loading ? (
          <>
            <SkeletonCard lines={4} />
            <SkeletonCard lines={4} />
          </>
        ) : error && !data ? (
          <EmptyState icon="alert-circle-outline" title="Failed to Load Dashboard" description={error} actionLabel="Retry" onAction={load} />
        ) : data ? (
          <>
            <View style={styles.kpiGrid}>
              <Card style={[styles.kpiCard, { backgroundColor: theme.colors.surface }]}>
                <Card.Content>
                  <Text variant="headlineSmall" style={{ fontWeight: '700', color: PALETTE.primary }}>{c?.total_students ?? 0}</Text>
                  <Text variant="labelSmall">Total Students</Text>
                </Card.Content>
              </Card>
              <Card style={[styles.kpiCard, { backgroundColor: theme.colors.surface }]}>
                <Card.Content>
                  <Text variant="headlineSmall" style={{ fontWeight: '700', color: PALETTE.success }}>{c?.approved_students ?? 0}</Text>
                  <Text variant="labelSmall">Approved Students</Text>
                </Card.Content>
              </Card>
              <Card style={[styles.kpiCard, { backgroundColor: theme.colors.surface }]}>
                <Card.Content>
                  <Text variant="headlineSmall" style={{ fontWeight: '700', color: PALETTE.warning }}>{c?.pending_registrations ?? 0}</Text>
                  <Text variant="labelSmall">Pending Verifications</Text>
                </Card.Content>
              </Card>
              <Card style={[styles.kpiCard, { backgroundColor: theme.colors.surface }]}>
                <Card.Content>
                  <Text variant="headlineSmall" style={{ fontWeight: '700', color: PALETTE.error }}>{c?.pending_professor_approvals ?? 0}</Text>
                  <Text variant="labelSmall">Pending Professors</Text>
                </Card.Content>
              </Card>
            </View>

            <Card style={[styles.card, { backgroundColor: theme.colors.surface }]}>
              <Card.Content style={{ gap: 6 }}>
                <Text variant="titleMedium" style={{ fontWeight: '700', color: PALETTE.primary }}>
                  Department-Wise Students
                </Text>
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
              </Card.Content>
            </Card>

            <View style={styles.menuGrid}>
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
            </View>
          </>
        ) : null}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: 16, paddingBottom: 32 },
  kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 14 },
  kpiCard: { width: '48%', borderRadius: 12 },
  card: { borderRadius: 14, marginBottom: 14 },
  statRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 3 },
  menuGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  menuCard: { width: '48%', borderRadius: 14 },
});
