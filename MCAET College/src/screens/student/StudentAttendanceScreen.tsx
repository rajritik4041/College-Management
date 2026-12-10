import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { Card, ProgressBar, Text } from 'react-native-paper';
import { AppHeader } from '../../components/AppHeader';
import { EmptyState } from '../../components/EmptyState';
import {
  FormSectionCard,
  ResponsiveContainer,
  ResponsiveGrid,
  StatKpiCard,
  useScrollBottomPadding,
} from '../../components/ResponsiveLayout';
import { SkeletonCard } from '../../components/SkeletonCard';
import { StatusBadge } from '../../components/StatusBadge';
import { attendanceApi } from '../../services/api';
import { normalizeApiError } from '../../services/apiClient';
import { RADII, useAppColors } from '../../theme/theme';
import type { StudentAttendanceSummary } from '../../types';

export const StudentAttendanceScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const colors = useAppColors();
  const bottomPadding = useScrollBottomPadding();
  const [summary, setSummary] = useState<StudentAttendanceSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [err, setErr] = useState('');

  const load = useCallback(async () => {
    setErr('');
    try {
      const data = await attendanceApi.getMy();
      setSummary(data);
    } catch (e) {
      setErr(normalizeApiError(e).message);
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
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <AppHeader
        title="My Attendance"
        onBack={navigation.canGoBack() ? () => navigation.goBack() : undefined}
      />
      <ScrollView
        contentContainerStyle={{ paddingBottom: bottomPadding }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}>
        <ResponsiveContainer size="wide">
          {loading ? (
            <SkeletonCard lines={4} />
          ) : !summary ? (
            <EmptyState
              icon="calendar-alert"
              title="Unable to Load Attendance"
              description={err || 'Check connection and retry.'}
              actionLabel="Retry"
              onAction={load}
            />
          ) : (
            <>
              <ResponsiveGrid columns={4} minItemWidth={150} style={styles.gridGap}>
                <StatKpiCard
                  label="Overall Attendance"
                  value={`${ov?.percentage ?? 0}%`}
                  icon="percent-outline"
                  accentColor={(ov?.percentage ?? 0) >= 75 ? colors.success : colors.warning}
                />
                <StatKpiCard
                  label="Total Classes"
                  value={ov?.total_classes ?? 0}
                  icon="calendar-blank-outline"
                  accentColor={colors.primary}
                />
                <StatKpiCard
                  label="Attended Classes"
                  value={ov?.attended_classes ?? 0}
                  icon="check-circle-outline"
                  accentColor={colors.success}
                />
                <StatKpiCard
                  label="Absent Classes"
                  value={ov?.absent_classes ?? 0}
                  icon="close-circle-outline"
                  accentColor={colors.error}
                />
              </ResponsiveGrid>

              <FormSectionCard
                title="Subject-Wise Attendance Breakdown"
                subtitle="Computed directly from faculty-verified attendance sessions.">
                {!(summary.subject_wise?.length) ? (
                  <Text variant="bodySmall" style={{ color: colors.textSecondary }}>
                    No classes have been marked yet.
                  </Text>
                ) : (
                  <ResponsiveGrid columns={2} minItemWidth={260}>
                    {(summary.subject_wise || []).map(sub => (
                      <Card key={sub.subject_code} style={[styles.card, { backgroundColor: colors.surfaceMuted, borderColor: colors.border }]}>
                        <Card.Content style={styles.cardBody}>
                          <View style={styles.row}>
                            <Text variant="titleSmall" style={[styles.subTitle, { color: colors.textMain }]}>
                              {sub.subject_code} — {sub.subject_name}
                            </Text>
                            <Text
                              variant="titleSmall"
                              style={[styles.subPct, { color: sub.percentage >= 75 ? colors.success : colors.error }]}>
                              {sub.percentage}%
                            </Text>
                          </View>
                          <ProgressBar
                            progress={sub.percentage / 100}
                            color={sub.percentage >= 75 ? colors.success : colors.error}
                            style={styles.bar}
                          />
                          <Text variant="labelSmall" style={{ color: colors.textSecondary }}>
                            Attended: {sub.attended_classes} / {sub.total_classes} • Absent: {sub.absent_classes}
                          </Text>
                        </Card.Content>
                      </Card>
                    ))}
                  </ResponsiveGrid>
                )}
              </FormSectionCard>

              <FormSectionCard title={`Attendance History (${summary.history?.length || 0})`}>
                {!(summary.history?.length) ? (
                  <Text variant="bodySmall" style={{ color: colors.textSecondary }}>
                    No attendance logs recorded yet.
                  </Text>
                ) : (
                  (summary.history || []).slice(0, 60).map((rec: any) => (
                    <View key={rec.id} style={[styles.histRow, { borderBottomColor: colors.border }]}>
                      <View style={styles.histInfo}>
                        <Text variant="bodySmall" style={[styles.histTitle, { color: colors.textMain }]}>
                          {rec.attendance_date} • {rec.subject_code} ({rec.session_label})
                        </Text>
                        <Text variant="labelSmall" style={{ color: colors.textSecondary }}>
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
  gridGap: { marginBottom: 14 },
  card: { flex: 1, borderRadius: RADII.sm + 2, borderWidth: 1 },
  cardBody: { gap: 6 },
  row: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  subTitle: { fontWeight: '700', flex: 1, minWidth: 160 },
  subPct: { fontWeight: '700' },
  bar: { height: 7, borderRadius: 4 },
  histRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8, paddingVertical: 8, borderBottomWidth: 1 },
  histInfo: { flex: 1, minWidth: 160 },
  histTitle: { fontWeight: '700' },
});
