import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { Card, ProgressBar, Text, useTheme } from 'react-native-paper';
import { AppHeader } from '../../components/AppHeader';
import { EmptyState } from '../../components/EmptyState';
import { FormSectionCard, ResponsiveContainer, ResponsiveGrid } from '../../components/ResponsiveLayout';
import { SkeletonCard } from '../../components/SkeletonCard';
import { StatusBadge } from '../../components/StatusBadge';
import { attendanceApi } from '../../services/api';
import { PALETTE } from '../../theme/theme';
import type { StudentAttendanceSummary } from '../../types';

export const StudentAttendanceScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const theme = useTheme();
  const [summary, setSummary] = useState<StudentAttendanceSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const data = await attendanceApi.getMy();
      setSummary(data);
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

  const ov = summary?.overall;

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <AppHeader
        title="My Attendance"
        onBack={navigation.canGoBack() ? () => navigation.goBack() : undefined}
      />
      <ScrollView
        contentContainerStyle={{ paddingBottom: 32 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}>
        <ResponsiveContainer size="wide">
          {loading ? (
            <SkeletonCard lines={4} />
          ) : !summary ? (
            <EmptyState icon="calendar-alert" title="Unable to Load Attendance" description="Check connection and retry." />
          ) : (
            <>
              <ResponsiveGrid columns={4} style={{ marginBottom: 14 }}>
                <Card style={[styles.kpiCard, { backgroundColor: theme.colors.surface }]}>
                  <Card.Content>
                    <Text variant="headlineMedium" style={{ fontWeight: '700', color: (ov?.percentage ?? 0) >= 75 ? PALETTE.success : PALETTE.warning }}>
                      {ov?.percentage ?? 0}%
                    </Text>
                    <Text variant="labelSmall">Overall Attendance</Text>
                  </Card.Content>
                </Card>
                <Card style={[styles.kpiCard, { backgroundColor: theme.colors.surface }]}>
                  <Card.Content>
                    <Text variant="headlineMedium" style={{ fontWeight: '700', color: PALETTE.primary }}>
                      {ov?.total_classes ?? 0}
                    </Text>
                    <Text variant="labelSmall">Total Classes</Text>
                  </Card.Content>
                </Card>
                <Card style={[styles.kpiCard, { backgroundColor: theme.colors.surface }]}>
                  <Card.Content>
                    <Text variant="headlineMedium" style={{ fontWeight: '700', color: PALETTE.success }}>
                      {ov?.attended_classes ?? 0}
                    </Text>
                    <Text variant="labelSmall">Attended Classes</Text>
                  </Card.Content>
                </Card>
                <Card style={[styles.kpiCard, { backgroundColor: theme.colors.surface }]}>
                  <Card.Content>
                    <Text variant="headlineMedium" style={{ fontWeight: '700', color: PALETTE.error }}>
                      {ov?.absent_classes ?? 0}
                    </Text>
                    <Text variant="labelSmall">Absent Classes</Text>
                  </Card.Content>
                </Card>
              </ResponsiveGrid>

              <FormSectionCard
                title="Subject-Wise Attendance Breakdown"
                subtitle="Computed directly from faculty-verified attendance sessions.">
                {summary.subject_wise.length === 0 ? (
                  <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
                    No classes have been marked yet.
                  </Text>
                ) : (
                  <ResponsiveGrid columns={2}>
                    {summary.subject_wise.map(sub => (
                      <Card key={sub.subject_code} style={[styles.card, { backgroundColor: theme.colors.background }]}>
                        <Card.Content style={{ gap: 6 }}>
                          <View style={styles.row}>
                            <Text variant="titleSmall" style={{ fontWeight: '700', flex: 1 }}>
                              {sub.subject_code} — {sub.subject_name}
                            </Text>
                            <Text
                              variant="titleSmall"
                              style={{ fontWeight: '700', color: sub.percentage >= 75 ? PALETTE.success : PALETTE.error }}>
                              {sub.percentage}%
                            </Text>
                          </View>
                          <ProgressBar
                            progress={sub.percentage / 100}
                            color={sub.percentage >= 75 ? PALETTE.success : PALETTE.error}
                            style={{ height: 7, borderRadius: 4 }}
                          />
                          <Text variant="labelSmall" style={{ color: theme.colors.onSurfaceVariant }}>
                            Attended: {sub.attended_classes} / {sub.total_classes} • Absent: {sub.absent_classes}
                          </Text>
                        </Card.Content>
                      </Card>
                    ))}
                  </ResponsiveGrid>
                )}
              </FormSectionCard>

              <FormSectionCard title={`Attendance History (${summary.history.length})`}>
                {summary.history.length === 0 ? (
                  <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
                    No attendance logs recorded yet.
                  </Text>
                ) : (
                  summary.history.slice(0, 60).map((rec: any) => (
                    <View key={rec.id} style={styles.histRow}>
                      <View style={{ flex: 1 }}>
                        <Text variant="bodySmall" style={{ fontWeight: '700' }}>
                          {rec.attendance_date} • {rec.subject_code} ({rec.session_label})
                        </Text>
                        <Text variant="labelSmall" style={{ color: theme.colors.onSurfaceVariant }}>
                          Marked by {rec.faculty_name}
                        </Text>
                      </View>
                      <StatusBadge status={rec.status === 'present' ? 'approved' : 'rejected'} />
                    </View>
                  ))
                )}
              </FormSectionCard>
            </>
          )}
        </ResponsiveContainer>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  kpiCard: { borderRadius: 12, borderWidth: 1, borderColor: PALETTE.border },
  card: { borderRadius: 10, borderWidth: 1, borderColor: PALETTE.border },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  histRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: PALETTE.border },
});
