import React, { useCallback, useEffect, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { Button, Card, Divider, Text, useTheme } from 'react-native-paper';
import { AppHeader } from '../../components/AppHeader';
import { EmptyState } from '../../components/EmptyState';
import { SkeletonCard } from '../../components/SkeletonCard';
import { StatusBadge } from '../../components/StatusBadge';
import { academicApi, studentApi } from '../../services/api';
import { PALETTE } from '../../theme/theme';
import type { SemesterResult, StudentRecord } from '../../types';

export const SemesterResultsScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const theme = useTheme();
  const [student, setStudent] = useState<StudentRecord | null>(null);
  const [semesters, setSemesters] = useState<SemesterResult[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const [record, sems] = await Promise.all([studentApi.getMyRecord(), academicApi.listMySemesters()]);
      setStudent(record.student);
      setSemesters(sems);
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

  const isPhd = student?.programme_level === 'PHD';

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <AppHeader
        title={isPhd ? 'PhD Research Profile' : 'Semester Results'}
        onBack={navigation.canGoBack() ? () => navigation.goBack() : undefined}
        rightActionIcon={isPhd ? undefined : 'plus'}
        onRightAction={isPhd ? undefined : () => navigation.navigate('AddSemesterResult')}
      />
      {loading ? (
        <View style={styles.pad}>
          <SkeletonCard lines={4} />
        </View>
      ) : isPhd ? (
        <View style={styles.pad}>
          <Card style={[styles.card, { backgroundColor: theme.colors.surface }]}>
            <Card.Content style={{ gap: 8 }}>
              <Text variant="titleMedium" style={{ fontWeight: '700', color: PALETTE.primary }}>
                Doctoral Research Academic Record
              </Text>
              <Text variant="bodySmall">
                PhD students follow research milestones rather than B.Tech semester tables.
              </Text>
              <Divider />
              <Text variant="bodyMedium">Topic: {student?.phd_profile?.research_topic || 'Not set'}</Text>
              <Text variant="bodyMedium">Registration No: {student?.phd_profile?.research_registration_number || 'Pending'}</Text>
              <Text variant="bodyMedium">Supervisor: {student?.phd_profile?.supervisor_name || 'Pending'}</Text>
              <Text variant="bodyMedium">Comprehensive Exam: {student?.phd_profile?.comprehensive_exam_status || 'Pending'}</Text>
              <Text variant="bodyMedium">Thesis Status: {student?.phd_profile?.thesis_submission_status || 'Not Submitted'}</Text>
              <Button mode="contained" buttonColor={PALETTE.primary} onPress={() => navigation.navigate('StudentWizard', { initialStep: 4 })}>
                Update PhD Research Profile
              </Button>
            </Card.Content>
          </Card>
        </View>
      ) : (
        <FlatList
          data={semesters}
          keyExtractor={s => s.id}
          contentContainerStyle={styles.pad}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}
          ListHeaderComponent={
            <Button
              mode="contained"
              icon="plus"
              buttonColor={PALETTE.primary}
              onPress={() => navigation.navigate('AddSemesterResult')}
              style={{ marginBottom: 14, borderRadius: 10 }}>
              Add Semester Result
            </Button>
          }
          ListEmptyComponent={
            <EmptyState
              icon="book-open-page-variant"
              title="No Semester Results Submitted"
              description="Submit your semester-wise SGPA, CGPA, subjects, and marksheet for professor verification."
              actionLabel="Add Semester Result"
              onAction={() => navigation.navigate('AddSemesterResult')}
            />
          }
          renderItem={({ item }) => (
            <Card style={[styles.card, { backgroundColor: theme.colors.surface }]}>
              <Card.Content>
                <View style={styles.row}>
                  <Text variant="titleMedium" style={{ fontWeight: '700' }}>
                    Semester {item.semester_number} ({item.examination_type})
                  </Text>
                  <StatusBadge status={item.verification_status} />
                </View>
                <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant, marginTop: 4 }}>
                  Session: {item.academic_session} • SGPA: {item.sgpa} • CGPA: {item.cgpa} • {item.result_status}
                </Text>
                {item.is_locked && (
                  <Text variant="labelSmall" style={{ color: PALETTE.success, marginTop: 4 }}>
                    Verified &amp; Locked (Use Correction Request to modify)
                  </Text>
                )}
                <Divider style={{ marginVertical: 8 }} />
                {item.subjects.map((sub, i) => (
                  <Text key={i} variant="bodySmall">
                    • {sub.subject_code}: {sub.subject_name} — {sub.obtained_marks}/{sub.max_marks} ({sub.grade})
                  </Text>
                ))}
                {item.remarks ? (
                  <Text variant="bodySmall" style={{ color: PALETTE.warning, marginTop: 6 }}>
                    Remarks: {item.remarks}
                  </Text>
                ) : null}
              </Card.Content>
            </Card>
          )}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  pad: { padding: 16 },
  card: { borderRadius: 14, marginBottom: 12 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
});
