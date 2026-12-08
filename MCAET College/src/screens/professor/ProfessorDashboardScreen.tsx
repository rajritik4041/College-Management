import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { Button, Card, Chip, Text, useTheme } from 'react-native-paper';
import { AppHeader } from '../../components/AppHeader';
import { EmptyState } from '../../components/EmptyState';
import { ResponsiveContainer, ResponsiveGrid } from '../../components/ResponsiveLayout';
import { SkeletonCard } from '../../components/SkeletonCard';
import { StatusBadge } from '../../components/StatusBadge';
import { professorApi } from '../../services/api';
import { normalizeApiError } from '../../services/apiClient';
import { PALETTE } from '../../theme/theme';

export const ProfessorDashboardScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const theme = useTheme();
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

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <AppHeader
        title="Faculty Verification Portal"
        rightActionIcon="bell-outline"
        onRightAction={() => navigation.navigate('Notifications')}
      />
      <ScrollView
        contentContainerStyle={styles.content}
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
              <Card style={[styles.hero, { backgroundColor: PALETTE.primary }]}>
                <Card.Content style={{ gap: 4 }}>
                  <Text variant="titleLarge" style={{ color: '#FFFFFF', fontWeight: '700' }}>
                    {data.professor.full_name}
                  </Text>
                  <Text variant="bodySmall" style={{ color: 'rgba(255,255,255,0.88)' }}>
                    {data.professor.designation} • {data.professor.department_code} • ID: {data.professor.employee_id}
                  </Text>
                </Card.Content>
              </Card>

              <ResponsiveGrid columns={4} style={{ marginBottom: 14 }}>
                <Card style={[styles.statCard, { backgroundColor: theme.colors.surface }]}>
                  <Card.Content>
                    <Text variant="headlineSmall" style={{ fontWeight: '700', color: PALETTE.primary }}>
                      {stats?.total_assigned_students ?? 0}
                    </Text>
                    <Text variant="labelSmall">Assigned Students</Text>
                  </Card.Content>
                </Card>
                <Card style={[styles.statCard, { backgroundColor: theme.colors.surface }]}>
                  <Card.Content>
                    <Text variant="headlineSmall" style={{ fontWeight: '700', color: PALETTE.warning }}>
                      {stats?.pending_verification ?? 0}
                    </Text>
                    <Text variant="labelSmall">Pending Review</Text>
                  </Card.Content>
                </Card>
                <Card style={[styles.statCard, { backgroundColor: theme.colors.surface }]}>
                  <Card.Content>
                    <Text variant="headlineSmall" style={{ fontWeight: '700', color: PALETTE.success }}>
                      {stats?.professor_approved ?? 0}
                    </Text>
                    <Text variant="labelSmall">Approved</Text>
                  </Card.Content>
                </Card>
                <Card style={[styles.statCard, { backgroundColor: theme.colors.surface }]}>
                  <Card.Content>
                    <Text variant="headlineSmall" style={{ fontWeight: '700', color: PALETTE.error }}>
                      {(stats?.correction_required ?? 0) + (stats?.rejected ?? 0)}
                    </Text>
                    <Text variant="labelSmall">Corrections / Rejected</Text>
                  </Card.Content>
                </Card>
              </ResponsiveGrid>

              <Card style={[styles.card, { backgroundColor: theme.colors.surface }]}>
                <Card.Content style={{ gap: 8 }}>
                  <Text variant="titleMedium" style={{ fontWeight: '700', color: PALETTE.primary }}>
                    Authorized Assignments
                  </Text>
                  {data.assignments.length === 0 ? (
                    <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
                      No department/section assignments active yet. Contact Administrator.
                    </Text>
                  ) : (
                    <View style={styles.chipWrap}>
                      {data.assignments.map((a: any) => (
                        <Chip key={a.id} icon="domain">
                          {a.department_code} • {a.programme_code || 'All'} • Y{a.academic_year || '*'} • Sec {a.section_name || '*'}
                          {a.designation ? ` (${a.designation})` : ''}
                        </Chip>
                      ))}
                    </View>
                  )}
                  <View style={styles.btnRow}>
                    <Button mode="contained" buttonColor={PALETTE.primary} onPress={() => navigation.navigate('AssignedStudents')} style={{ flex: 1 }}>
                      Review Students &amp; Approvals
                    </Button>
                    <Button mode="outlined" onPress={() => navigation.navigate('VerificationHistory')} style={{ flex: 1 }}>
                      History
                    </Button>
                  </View>
                  <ResponsiveGrid columns={4} style={{ marginTop: 6 }}>
                    <Button mode="outlined" icon="calendar-check" onPress={() => navigation.navigate('FacultyAttendance')}>
                      Attendance
                    </Button>
                    <Button mode="outlined" icon="bullhorn" onPress={() => navigation.navigate('FacultyNotices')}>
                      Notices
                    </Button>
                    <Button mode="outlined" icon="calendar-clock" onPress={() => navigation.navigate('CalendarTimetable')}>
                      Timetable
                    </Button>
                    <Button mode="outlined" icon="lifebuoy" onPress={() => navigation.navigate('FacultyHelpdesk')}>
                      Helpdesk
                    </Button>
                  </ResponsiveGrid>
                </Card.Content>
              </Card>

              <Card style={[styles.card, { backgroundColor: theme.colors.surface }]}>
                <Card.Content style={{ gap: 8 }}>
                  <Text variant="titleMedium" style={{ fontWeight: '700', color: PALETTE.primary }}>
                    Recent Verification Decisions
                  </Text>
                  {(data.recent_verifications || []).slice(0, 5).map((v: any) => (
                    <View key={v.id} style={styles.histRow}>
                      <View style={{ flex: 1 }}>
                        <Text variant="bodyMedium" style={{ fontWeight: '600' }}>
                          {v.target_type.toUpperCase()}
                        </Text>
                        <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
                          {v.remarks || 'No remarks'}
                        </Text>
                      </View>
                      <StatusBadge status={v.decision} />
                    </View>
                  ))}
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
  content: { paddingBottom: 32 },
  hero: { borderRadius: 16, marginBottom: 14 },
  statCard: { borderRadius: 12, borderWidth: 1, borderColor: PALETTE.border },
  card: { borderRadius: 14, marginBottom: 14, borderWidth: 1, borderColor: PALETTE.border },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  btnRow: { flexDirection: 'row', gap: 10, marginTop: 6 },
  histRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 6 },
});
