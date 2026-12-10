import React, { useCallback, useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, HelperText, ProgressBar, Text, TextInput } from 'react-native-paper';
import { AppHeader } from '../../components/AppHeader';
import { OptionSelector } from '../../components/OptionSelector';
import {
  FormSectionCard,
  ResponsiveContainer,
  ResponsiveGrid,
  StatKpiCard,
  useScrollBottomPadding,
} from '../../components/ResponsiveLayout';
import { SkeletonCard } from '../../components/SkeletonCard';
import { attendanceApi } from '../../services/api';
import { normalizeApiError } from '../../services/apiClient';
import { useAuthStore } from '../../store/authStore';
import { useAppColors } from '../../theme/theme';

export const AdminAttendanceReportsScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const colors = useAppColors();
  const bottomPadding = useScrollBottomPadding();
  const catalog = useAuthStore(s => s.catalog);
  const loadCatalog = useAuthStore(s => s.loadCatalog);

  const [dept, setDept] = useState('');
  const [semester, setSemester] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [report, setReport] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setErr('');
    try {
      const data = await attendanceApi.getAdminReports({
        department_code: dept || undefined,
        semester_number: semester ? Number(semester) : undefined,
        date_from: dateFrom.trim() || undefined,
        date_to: dateTo.trim() || undefined,
      });
      setReport(data);
    } catch (e) {
      setErr(normalizeApiError(e).message);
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
          <View key={idx} style={styles.bucketItem}>
            <View style={styles.row}>
              <Text variant="bodySmall" style={[styles.bucketLabel, { color: colors.textMain }]}>{item.label}</Text>
              <Text variant="bodySmall" style={[styles.bucketPct, { color: item.percentage >= 75 ? colors.success : colors.warning }]}>
                {item.percentage}% ({item.present}/{item.total_classes})
              </Text>
            </View>
            <ProgressBar
              progress={(item.percentage || 0) / 100}
              color={item.percentage >= 75 ? colors.success : colors.warning}
              style={styles.bar}
            />
          </View>
        ))
      ) : (
        <Text variant="bodySmall" style={{ color: colors.textSecondary }}>No attendance data matches filters.</Text>
      )}
    </FormSectionCard>
  );

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <AppHeader title="Department Attendance Reports" onBack={navigation.canGoBack() ? () => navigation.goBack() : undefined} />
      <ScrollView contentContainerStyle={{ paddingBottom: bottomPadding }}>
        <ResponsiveContainer size="wide">
          {err ? <HelperText type="error">{err}</HelperText> : null}
          <FormSectionCard title="Filter Attendance Reports">
            <ResponsiveGrid columns={4} minItemWidth={220}>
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
            <Button mode="contained" buttonColor={colors.primary} textColor="#FFFFFF" onPress={load} style={styles.applyBtn}>
              Apply Attendance Filters
            </Button>
          </FormSectionCard>

          {loading ? (
            <SkeletonCard lines={4} />
          ) : report ? (
            <>
              <ResponsiveGrid columns={3} minItemWidth={170} style={styles.gridGap}>
                <StatKpiCard
                  label="Marked Attendance Entries"
                  value={report.overall?.total_records ?? 0}
                  icon="clipboard-list-outline"
                  accentColor={colors.primary}
                />
                <StatKpiCard
                  label="Total Present"
                  value={report.overall?.present ?? 0}
                  icon="check-circle-outline"
                  accentColor={colors.success}
                />
                <StatKpiCard
                  label="Overall Attendance Rate"
                  value={`${report.overall?.percentage ?? 0}%`}
                  icon="percent-outline"
                  accentColor={colors.accent}
                />
              </ResponsiveGrid>

              <ResponsiveGrid columns={2} minItemWidth={260}>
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
  applyBtn: { marginTop: 10 },
  gridGap: { marginBottom: 14 },
  bucketItem: { marginBottom: 10 },
  row: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  bucketLabel: { fontWeight: '700', flex: 1, minWidth: 140 },
  bucketPct: { fontWeight: '700' },
  bar: { height: 6, borderRadius: 4, marginTop: 4 },
});
