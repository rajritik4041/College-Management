import React, { useCallback, useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, Card, ProgressBar, Text, TextInput, useTheme } from 'react-native-paper';
import { AppHeader } from '../../components/AppHeader';
import { OptionSelector } from '../../components/OptionSelector';
import { FormSectionCard, ResponsiveContainer, ResponsiveGrid } from '../../components/ResponsiveLayout';
import { SkeletonCard } from '../../components/SkeletonCard';
import { analyticsApi } from '../../services/api';
import { useAuthStore } from '../../store/authStore';
import { PALETTE } from '../../theme/theme';

export const AdminAnalyticsScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const theme = useTheme();
  const catalog = useAuthStore(s => s.catalog);
  const loadCatalog = useAuthStore(s => s.loadCatalog);

  const [dept, setDept] = useState('');
  const [prog, setProg] = useState('');
  const [semester, setSemester] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await analyticsApi.getAdminAnalytics({
        department_code: dept || undefined,
        programme_code: prog || undefined,
        semester_number: semester ? Number(semester) : undefined,
        date_from: dateFrom.trim() || undefined,
        date_to: dateTo.trim() || undefined,
      });
      setData(res);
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
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <AppHeader
        title="Advanced Institutional Analytics"
        onBack={() => navigation.goBack()}
        rightActionIcon="file-export"
        onRightAction={() => navigation.navigate('AdminReports')}
      />
      <ScrollView contentContainerStyle={{ paddingBottom: 32 }}>
        <ResponsiveContainer size="wide">
          <FormSectionCard
            title="Live Analytics Filters"
            subtitle="Computed in real time directly from MongoDB collections (no hardcoded chart figures)."
            rightElement={
              <Button mode="outlined" compact icon="file-export" onPress={() => navigation.navigate('AdminReports')}>
                Export Reports
              </Button>
            }>
            <ResponsiveGrid columns={3}>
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
            <Button mode="contained" buttonColor={PALETTE.primary} onPress={load} style={{ marginTop: 10 }}>
              Refresh Live Analytics
            </Button>
          </FormSectionCard>

          {loading ? (
            <SkeletonCard lines={6} />
          ) : data ? (
            <>
              <FormSectionCard title={`Student Analytics (Total: ${stAn?.total_students ?? 0})`}>
                <ResponsiveGrid columns={3}>
                  {[
                    { heading: 'By Department', list: stAn?.by_department },
                    { heading: 'By Programme', list: stAn?.by_programme },
                    { heading: 'By Semester', list: stAn?.by_semester },
                    { heading: 'By Admission Year', list: stAn?.by_admission_year },
                    { heading: 'By Section', list: stAn?.by_section },
                  ].map(group => (
                    <Card key={group.heading} style={[styles.subCard, { backgroundColor: theme.colors.background }]}>
                      <Card.Content style={{ gap: 4 }}>
                        <Text variant="titleSmall" style={{ fontWeight: '700', color: PALETTE.primary }}>{group.heading}</Text>
                        {(group.list || []).map((item: any) => (
                          <View key={item.label} style={styles.row}>
                            <Text variant="bodySmall">{item.label}</Text>
                            <Text variant="bodySmall" style={{ fontWeight: '700' }}>{item.count}</Text>
                          </View>
                        ))}
                      </Card.Content>
                    </Card>
                  ))}
                </ResponsiveGrid>
              </FormSectionCard>

              <FormSectionCard title="Academic & Result Analytics">
                <ResponsiveGrid columns={3} style={{ marginBottom: 12 }}>
                  <Card style={[styles.subCard, { backgroundColor: theme.colors.background }]}>
                    <Card.Content>
                      <Text variant="headlineSmall" style={{ fontWeight: '700', color: PALETTE.primary }}>
                        {acAn?.total_results_submitted ?? 0}
                      </Text>
                      <Text variant="labelSmall">Results Submitted</Text>
                    </Card.Content>
                  </Card>
                  <Card style={[styles.subCard, { backgroundColor: theme.colors.background }]}>
                    <Card.Content>
                      <Text variant="headlineSmall" style={{ fontWeight: '700', color: PALETTE.warning }}>
                        {acAn?.pending_academic_records ?? 0}
                      </Text>
                      <Text variant="labelSmall">Pending Verification</Text>
                    </Card.Content>
                  </Card>
                  <Card style={[styles.subCard, { backgroundColor: theme.colors.background }]}>
                    <Card.Content style={{ gap: 3 }}>
                      <Text variant="labelLarge" style={{ fontWeight: '700', color: PALETTE.primary }}>Pass / Fail Breakdown</Text>
                      {(acAn?.pass_fail_stats || []).map((pf: any) => (
                        <View key={pf.status} style={styles.row}>
                          <Text variant="bodySmall">{pf.status}</Text>
                          <Text variant="bodySmall" style={{ fontWeight: '700' }}>{pf.count}</Text>
                        </View>
                      ))}
                    </Card.Content>
                  </Card>
                </ResponsiveGrid>

                <ResponsiveGrid columns={2}>
                  <Card style={[styles.subCard, { backgroundColor: theme.colors.background }]}>
                    <Card.Content style={{ gap: 6 }}>
                      <Text variant="titleSmall" style={{ fontWeight: '700', color: PALETTE.primary }}>Semester SGPA Statistics</Text>
                      {(acAn?.semester_sgpa_stats || []).map((s: any) => (
                        <View key={s.semester} style={styles.row}>
                          <Text variant="bodySmall">{s.semester} (n={s.count})</Text>
                          <Text variant="bodySmall" style={{ fontWeight: '700' }}>Avg {s.avg_sgpa} (Min {s.min_sgpa} / Max {s.max_sgpa})</Text>
                        </View>
                      ))}
                    </Card.Content>
                  </Card>
                  <Card style={[styles.subCard, { backgroundColor: theme.colors.background }]}>
                    <Card.Content style={{ gap: 6 }}>
                      <Text variant="titleSmall" style={{ fontWeight: '700', color: PALETTE.primary }}>Department CGPA Statistics</Text>
                      {(acAn?.department_cgpa_stats || []).map((d: any) => (
                        <View key={d.department} style={styles.row}>
                          <Text variant="bodySmall">{d.department} (n={d.count})</Text>
                          <Text variant="bodySmall" style={{ fontWeight: '700' }}>Avg CGPA: {d.avg_cgpa}</Text>
                        </View>
                      ))}
                    </Card.Content>
                  </Card>
                </ResponsiveGrid>
              </FormSectionCard>

              <ResponsiveGrid columns={2}>
                <FormSectionCard title="Document Verification Analytics">
                  <View style={{ gap: 6 }}>
                    <View style={styles.row}><Text>Total Uploaded Documents</Text><Text style={{ fontWeight: '700' }}>{docAn?.total_uploaded ?? 0}</Text></View>
                    <View style={styles.row}><Text>Verified Documents</Text><Text style={{ fontWeight: '700', color: PALETTE.success }}>{docAn?.verified ?? 0}</Text></View>
                    <View style={styles.row}><Text>Pending Verification</Text><Text style={{ fontWeight: '700', color: PALETTE.warning }}>{docAn?.pending_verification ?? 0}</Text></View>
                    <View style={styles.row}><Text>Rejected / Correction Req</Text><Text style={{ fontWeight: '700', color: PALETTE.error }}>{docAn?.rejected ?? 0}</Text></View>
                  </View>
                </FormSectionCard>

                <FormSectionCard title={`Attendance Analytics (${attAn?.overall_percentage ?? 0}%)`}>
                  <View style={{ gap: 8 }}>
                    {(attAn?.department_wise || []).map((d: any) => (
                      <View key={d.label}>
                        <View style={styles.row}>
                          <Text variant="bodySmall">{d.label} ({d.present}/{d.total_classes})</Text>
                          <Text variant="bodySmall" style={{ fontWeight: '700' }}>{d.percentage}%</Text>
                        </View>
                        <ProgressBar progress={(d.percentage || 0) / 100} color={PALETTE.primary} style={{ height: 6, borderRadius: 4, marginTop: 3 }} />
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
  subCard: { borderRadius: 10, borderWidth: 1, borderColor: PALETTE.border },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
});
