import React, { useCallback, useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, Card, ProgressBar, Text, TextInput, useTheme } from 'react-native-paper';
import { AppHeader } from '../../components/AppHeader';
import { OptionSelector } from '../../components/OptionSelector';
import { FormSectionCard, ResponsiveContainer, ResponsiveGrid } from '../../components/ResponsiveLayout';
import { SkeletonCard } from '../../components/SkeletonCard';
import { attendanceApi } from '../../services/api';
import { useAuthStore } from '../../store/authStore';
import { PALETTE } from '../../theme/theme';

export const AdminAttendanceReportsScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const theme = useTheme();
  const catalog = useAuthStore(s => s.catalog);
  const loadCatalog = useAuthStore(s => s.loadCatalog);

  const [dept, setDept] = useState('');
  const [semester, setSemester] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [report, setReport] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await attendanceApi.getAdminReports({
        department_code: dept || undefined,
        semester_number: semester ? Number(semester) : undefined,
        date_from: dateFrom.trim() || undefined,
        date_to: dateTo.trim() || undefined,
      });
      setReport(data);
    } finally {
      setLoading(false);
    }
  }, [dept, semester, dateFrom, dateTo]);

  useEffect(() => {
    if (!catalog) loadCatalog();
    load();
  }, [catalog, loadCatalog, load]);

  const deptOpts = [
    { label: 'All Departments', value: '' },
    ...(catalog?.departments || []).map(d => ({ label: `${d.name} (${d.code})`, value: d.code })),
  ];

  const renderBucketList = (title: string, items: any[]) => (
    <FormSectionCard title={title}>
      {items?.length ? (
        items.map((item, idx) => (
          <View key={idx} style={{ marginBottom: 10 }}>
            <View style={styles.row}>
              <Text variant="bodySmall" style={{ fontWeight: '700', flex: 1 }}>{item.label}</Text>
              <Text variant="bodySmall" style={{ fontWeight: '700', color: item.percentage >= 75 ? PALETTE.success : PALETTE.warning }}>
                {item.percentage}% ({item.present}/{item.total_classes})
              </Text>
            </View>
            <ProgressBar
              progress={(item.percentage || 0) / 100}
              color={item.percentage >= 75 ? PALETTE.success : PALETTE.warning}
              style={{ height: 6, borderRadius: 4, marginTop: 4 }}
            />
          </View>
        ))
      ) : (
        <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>No attendance data matches filters.</Text>
      )}
    </FormSectionCard>
  );

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <AppHeader title="Department Attendance Reports" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={{ paddingBottom: 32 }}>
        <ResponsiveContainer size="wide">
          <FormSectionCard title="Filter Attendance Reports">
            <ResponsiveGrid columns={4}>
              <OptionSelector label="Department" value={dept} options={deptOpts} onSelect={setDept} />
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
              Apply Attendance Filters
            </Button>
          </FormSectionCard>

          {loading ? (
            <SkeletonCard lines={4} />
          ) : report ? (
            <>
              <ResponsiveGrid columns={3} style={{ marginBottom: 14 }}>
                <Card style={[styles.kpiCard, { backgroundColor: theme.colors.surface }]}>
                  <Card.Content>
                    <Text variant="headlineMedium" style={{ fontWeight: '700', color: PALETTE.primary }}>
                      {report.overall?.total_records ?? 0}
                    </Text>
                    <Text variant="labelSmall">Marked Attendance Entries</Text>
                  </Card.Content>
                </Card>
                <Card style={[styles.kpiCard, { backgroundColor: theme.colors.surface }]}>
                  <Card.Content>
                    <Text variant="headlineMedium" style={{ fontWeight: '700', color: PALETTE.success }}>
                      {report.overall?.present ?? 0}
                    </Text>
                    <Text variant="labelSmall">Total Present</Text>
                  </Card.Content>
                </Card>
                <Card style={[styles.kpiCard, { backgroundColor: theme.colors.surface }]}>
                  <Card.Content>
                    <Text variant="headlineMedium" style={{ fontWeight: '700', color: PALETTE.accent }}>
                      {report.overall?.percentage ?? 0}%
                    </Text>
                    <Text variant="labelSmall">Overall Attendance Rate</Text>
                  </Card.Content>
                </Card>
              </ResponsiveGrid>

              <ResponsiveGrid columns={2}>
                {renderBucketList('Department-Wise Attendance', report.department_wise)}
                {renderBucketList('Semester-Wise Attendance', report.semester_wise)}
              </ResponsiveGrid>
              {renderBucketList('Subject-Wise Attendance', report.subject_wise)}
            </>
          ) : null}
        </ResponsiveContainer>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  kpiCard: { borderRadius: 12, borderWidth: 1, borderColor: PALETTE.border },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
});
