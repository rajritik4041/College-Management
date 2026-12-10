import React, { useCallback, useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, Card, HelperText, ProgressBar, Text, TextInput } from 'react-native-paper';
import { AppHeader } from '../../components/AppHeader';
import { EmptyState } from '../../components/EmptyState';
import { OptionSelector } from '../../components/OptionSelector';
import {
  FormSectionCard,
  ResponsiveContainer,
  ResponsiveGrid,
  StatKpiCard,
  useScrollBottomPadding,
} from '../../components/ResponsiveLayout';
import { SkeletonCard } from '../../components/SkeletonCard';
import { analyticsApi } from '../../services/api';
import { normalizeApiError } from '../../services/apiClient';
import { useAuthStore } from '../../store/authStore';
import { RADII, useAppColors } from '../../theme/theme';

export const AdminAnalyticsScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const colors = useAppColors();
  const bottomPadding = useScrollBottomPadding();
  const catalog = useAuthStore(s => s.catalog);
  const loadCatalog = useAuthStore(s => s.loadCatalog);

  const [dept, setDept] = useState('');
  const [prog, setProg] = useState('');
  const [semester, setSemester] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setErr('');
    try {
      const res = await analyticsApi.getAdminAnalytics({
        department_code: dept || undefined,
        programme_code: prog || undefined,
        semester_number: semester ? Number(semester) : undefined,
        date_from: dateFrom.trim() || undefined,
        date_to: dateTo.trim() || undefined,
      });
      setData(res);
    } catch (e) {
      setErr(normalizeApiError(e).message);
    } finally {
      setLoading(false);
    }
  }, [dept, prog, semester, dateFrom, dateTo]);

  useEffect(() => {
    if (!catalog) loadCatalog();
    load();
  }, [catalog, loadCatalog, load]);

  const deptOpts = [{ label: 'All Departments', value: '' }, ...(catalog?.departments || []).map(d => ({ label: d.name, value: d.code }))];
  const progOpts = [
    { label: 'All Programmes', value: '' },
    ...(catalog?.programmes || []).filter(p => !dept || p.department_code === dept).map(p => ({ label: p.name, value: p.code })),
  ];

  const stAn = data?.student_analytics;
  const acAn = data?.academic_analytics;
  const docAn = data?.document_analytics;
  const attAn = data?.attendance_analytics;

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <AppHeader
        title="Advanced Institutional Analytics"
        onBack={navigation.canGoBack() ? () => navigation.goBack() : undefined}
        rightActionIcon="file-export"
        onRightAction={() => navigation.navigate('AdminReports')}
      />
      <ScrollView contentContainerStyle={{ paddingBottom: bottomPadding }}>
        <ResponsiveContainer size="wide">
          {err ? <HelperText type="error">{err}</HelperText> : null}
          <FormSectionCard
            title="Live Analytics Filters"
            subtitle="Computed in real time directly from MongoDB collections (no hardcoded chart figures)."
            rightElement={
              <Button mode="outlined" compact icon="file-export" onPress={() => navigation.navigate('AdminReports')}>
                Export Reports
              </Button>
            }>
            <ResponsiveGrid columns={3} minItemWidth={220}>
              <OptionSelector label="Department" value={dept} options={deptOpts} onSelect={setDept} />
              <OptionSelector label="Programme" value={prog} options={progOpts} onSelect={setProg} />
              <OptionSelector
                label="Semester"
                value={semester}
                options={[{ label: 'All Semesters', value: '' }, ...[1, 2, 3, 4, 5, 6, 7, 8].map(n => ({ label: `Sem ${n}`, value: String(n) }))]}
                onSelect={setSemester}
              />
              <TextInput mode="outlined" label="Date From (YYYY-MM-DD)" value={dateFrom} onChangeText={setDateFrom} />
              <TextInput mode="outlined" label="Date To (YYYY-MM-DD)" value={dateTo} onChangeText={setDateTo} />
            </ResponsiveGrid>
            <Button mode="contained" buttonColor={colors.primary} textColor="#FFFFFF" onPress={load} style={styles.refreshBtn}>
              Refresh Live Analytics
            </Button>
          </FormSectionCard>

          {loading ? (
            <SkeletonCard lines={6} />
          ) : err && !data ? (
            <EmptyState icon="chart-areaspline" title="Analytics Unavailable" description={err} actionLabel="Retry" onAction={load} />
          ) : data ? (
            <>
              <FormSectionCard title={`Student Analytics (Total: ${stAn?.total_students ?? 0})`}>
                <ResponsiveGrid columns={3} minItemWidth={220}>
                  {[
                    { heading: 'By Department', list: stAn?.by_department },
                    { heading: 'By Programme', list: stAn?.by_programme },
                    { heading: 'By Semester', list: stAn?.by_semester },
                    { heading: 'By Admission Year', list: stAn?.by_admission_year },
                    { heading: 'By Section', list: stAn?.by_section },
                  ].map(group => (
                    <Card key={group.heading} style={[styles.subCard, { backgroundColor: colors.surfaceMuted, borderColor: colors.border }]}>
                      <Card.Content style={styles.subCardBody}>
                        <Text variant="titleSmall" style={[styles.subHeading, { color: colors.primary }]}>{group.heading}</Text>
                        {(group.list || []).length === 0 ? (
                          <Text variant="bodySmall" style={{ color: colors.textSecondary }}>No records</Text>
                        ) : (
                          (group.list || []).map((item: any) => (
                            <View key={item.label} style={styles.row}>
                              <Text variant="bodySmall" style={[styles.rowLabel, { color: colors.textMain }]}>{item.label}</Text>
                              <Text variant="bodySmall" style={[styles.rowVal, { color: colors.textMain }]}>{item.count}</Text>
                            </View>
                          ))
                        )}
                      </Card.Content>
                    </Card>
                  ))}
                </ResponsiveGrid>
              </FormSectionCard>

              <FormSectionCard title="Academic & Result Analytics">
                <ResponsiveGrid columns={3} minItemWidth={200} style={styles.gridGap}>
                  <StatKpiCard
                    label="Results Submitted"
                    value={acAn?.total_results_submitted ?? 0}
                    icon="file-check-outline"
                    accentColor={colors.primary}
                  />
                  <StatKpiCard
                    label="Pending Verification"
                    value={acAn?.pending_academic_records ?? 0}
                    icon="clock-outline"
                    accentColor={colors.warning}
                  />
                  <Card style={[styles.subCard, { backgroundColor: colors.surfaceMuted, borderColor: colors.border }]}>
                    <Card.Content style={styles.subCardBody}>
                      <Text variant="labelLarge" style={[styles.subHeading, { color: colors.primary }]}>Pass / Fail Breakdown</Text>
                      {(acAn?.pass_fail_stats || []).map((pf: any) => (
                        <View key={pf.status} style={styles.row}>
                          <Text variant="bodySmall" style={[styles.rowLabel, { color: colors.textMain }]}>{pf.status}</Text>
                          <Text variant="bodySmall" style={[styles.rowVal, { color: colors.textMain }]}>{pf.count}</Text>
                        </View>
                      ))}
                    </Card.Content>
                  </Card>
                </ResponsiveGrid>

                <ResponsiveGrid columns={2} minItemWidth={250}>
                  <Card style={[styles.subCard, { backgroundColor: colors.surfaceMuted, borderColor: colors.border }]}>
                    <Card.Content style={styles.subCardBody}>
                      <Text variant="titleSmall" style={[styles.subHeading, { color: colors.primary }]}>Semester SGPA Statistics</Text>
                      {(acAn?.semester_sgpa_stats || []).map((s: any) => (
                        <View key={s.semester} style={styles.row}>
                          <Text variant="bodySmall" style={[styles.rowLabel, { color: colors.textMain }]}>{s.semester} (n={s.count})</Text>
                          <Text variant="bodySmall" style={[styles.rowVal, { color: colors.textMain }]}>Avg {s.avg_sgpa} (Min {s.min_sgpa} / Max {s.max_sgpa})</Text>
                        </View>
                      ))}
                    </Card.Content>
                  </Card>
                  <Card style={[styles.subCard, { backgroundColor: colors.surfaceMuted, borderColor: colors.border }]}>
                    <Card.Content style={styles.subCardBody}>
                      <Text variant="titleSmall" style={[styles.subHeading, { color: colors.primary }]}>Department CGPA Statistics</Text>
                      {(acAn?.department_cgpa_stats || []).map((d: any) => (
                        <View key={d.department} style={styles.row}>
                          <Text variant="bodySmall" style={[styles.rowLabel, { color: colors.textMain }]}>{d.department} (n={d.count})</Text>
                          <Text variant="bodySmall" style={[styles.rowVal, { color: colors.textMain }]}>Avg CGPA: {d.avg_cgpa}</Text>
                        </View>
                      ))}
                    </Card.Content>
                  </Card>
                </ResponsiveGrid>
              </FormSectionCard>

              <ResponsiveGrid columns={2} minItemWidth={260}>
                <FormSectionCard title="Document Verification Analytics">
                  <View style={styles.subCardBody}>
                    <View style={styles.row}><Text style={{ color: colors.textMain }}>Total Uploaded Documents</Text><Text style={{ fontWeight: '700', color: colors.textMain }}>{docAn?.total_uploaded ?? 0}</Text></View>
                    <View style={styles.row}><Text style={{ color: colors.textMain }}>Verified Documents</Text><Text style={{ fontWeight: '700', color: colors.success }}>{docAn?.verified ?? 0}</Text></View>
                    <View style={styles.row}><Text style={{ color: colors.textMain }}>Pending Verification</Text><Text style={{ fontWeight: '700', color: colors.warning }}>{docAn?.pending_verification ?? 0}</Text></View>
                    <View style={styles.row}><Text style={{ color: colors.textMain }}>Rejected / Correction Req</Text><Text style={{ fontWeight: '700', color: colors.error }}>{docAn?.rejected ?? 0}</Text></View>
                  </View>
                </FormSectionCard>

                <FormSectionCard title={`Attendance Analytics (${attAn?.overall_percentage ?? 0}%)`}>
                  <View style={styles.attBody}>
                    {(attAn?.department_wise || []).map((d: any) => (
                      <View key={d.label}>
                        <View style={styles.row}>
                          <Text variant="bodySmall" style={[styles.rowLabel, { color: colors.textMain }]}>{d.label} ({d.present}/{d.total_classes})</Text>
                          <Text variant="bodySmall" style={[styles.rowVal, { color: colors.textMain }]}>{d.percentage}%</Text>
                        </View>
                        <ProgressBar progress={(d.percentage || 0) / 100} color={colors.primary} style={styles.bar} />
                      </View>
                    ))}
                  </View>
                </FormSectionCard>
              </ResponsiveGrid>
            </>
          ) : null}
        </ResponsiveContainer>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  refreshBtn: { marginTop: 10 },
  gridGap: { marginBottom: 12 },
  subCard: { flex: 1, borderRadius: RADII.sm + 2, borderWidth: 1 },
  subCardBody: { gap: 6 },
  subHeading: { fontWeight: '700' },
  row: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 6 },
  rowLabel: { flex: 1, minWidth: 110 },
  rowVal: { fontWeight: '700' },
  attBody: { gap: 8 },
  bar: { height: 6, borderRadius: 4, marginTop: 3 },
});
