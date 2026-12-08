import React, { useCallback, useEffect, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { Button, Card, Chip, Searchbar, Text, useTheme } from 'react-native-paper';
import { AppHeader } from '../../components/AppHeader';
import { EmptyState } from '../../components/EmptyState';
import { ResponsiveContainer } from '../../components/ResponsiveLayout';
import { SkeletonCard } from '../../components/SkeletonCard';
import { StatusBadge } from '../../components/StatusBadge';
import { professorApi } from '../../services/api';
import { PALETTE } from '../../theme/theme';
import type { StudentRecord } from '../../types';

export const ProfessorStudentListScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const theme = useTheme();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [approvalFilter, setApprovalFilter] = useState<string>('');
  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await professorApi.listStudents({
        search: search.trim() || undefined,
        status: statusFilter || undefined,
        approval_status: approvalFilter || undefined,
        page: 1,
        page_size: 50,
      });
      setStudents(res.items || []);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [search, statusFilter, approvalFilter]);

  useEffect(() => {
    const unsub = navigation.addListener('focus', load);
    load();
    return unsub;
  }, [navigation, load]);

  const handleQuickApproveReg = async (studentId: string) => {
    await professorApi.decideStudentRegistration(studentId, 'approved', 'Approved by assigned faculty');
    load();
  };

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <AppHeader title="Assigned Students" onBack={navigation.canGoBack() ? () => navigation.goBack() : undefined} />
      <ResponsiveContainer size="wide" style={{ paddingBottom: 4 }}>
        <Searchbar
          placeholder="Search name or enrollment..."
          value={search}
          onChangeText={setSearch}
          onSubmitEditing={load}
          style={{ marginBottom: 8 }}
        />
        <View style={styles.chipRow}>
          {[
            { label: 'All Status', status: '', approval: '' },
            { label: 'Pending Reg Approval', status: '', approval: 'PENDING_ADMIN_APPROVAL' },
            { label: 'Pending Review', status: 'professor_review_pending', approval: '' },
            { label: 'Corrections', status: 'correction_required', approval: '' },
            { label: 'Approved', status: 'admin_review_pending', approval: '' },
          ].map(opt => (
            <Chip
              key={opt.label}
              selected={statusFilter === opt.status && approvalFilter === opt.approval}
              onPress={() => {
                setStatusFilter(opt.status);
                setApprovalFilter(opt.approval);
              }}>
              {opt.label}
            </Chip>
          ))}
        </View>
      </ResponsiveContainer>

      {loading ? (
        <ResponsiveContainer size="wide">
          <SkeletonCard />
          <SkeletonCard />
        </ResponsiveContainer>
      ) : (
        <FlatList
          data={students}
          keyExtractor={s => s.id}
          contentContainerStyle={{ paddingBottom: 32 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}
          ListEmptyComponent={
            <ResponsiveContainer size="wide">
              <EmptyState
                icon="account-search-outline"
                title="No Assigned Students Found"
                description="Only students within your authorized Department, Programme, Year, and Section appear here."
              />
            </ResponsiveContainer>
          }
          renderItem={({ item }) => (
            <ResponsiveContainer size="wide" style={{ paddingVertical: 4 }}>
              <Card
                style={[styles.card, { backgroundColor: theme.colors.surface }]}
                onPress={() => navigation.navigate('ProfessorStudentDetail', { studentId: item.id })}>
                <Card.Content>
                  <View style={styles.row}>
                    <View style={{ flex: 1 }}>
                      <Text variant="titleMedium" style={{ fontWeight: '700' }}>
                        {item.full_name}
                      </Text>
                      <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
                        {item.enrollment_number} • {item.department_code} • {item.programme_code}
                      </Text>
                      <Text variant="labelSmall" style={{ color: theme.colors.onSurfaceVariant }}>
                        Year {item.current_academic_year} • Sem {item.current_semester} • Sec {item.section_name}
                      </Text>
                    </View>
                    <View style={{ alignItems: 'flex-end', gap: 4 }}>
                      <StatusBadge status={item.application_status} />
                      {item.approval_status && item.approval_status !== 'APPROVED' ? (
                        <StatusBadge status={item.approval_status} />
                      ) : null}
                    </View>
                  </View>
                  {item.approval_status === 'PENDING_ADMIN_APPROVAL' && (
                    <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
                      <Button
                        compact
                        mode="contained"
                        buttonColor={PALETTE.success}
                        onPress={() => handleQuickApproveReg(item.id)}>
                        Approve Registration
                      </Button>
                      <Button
                        compact
                        mode="outlined"
                        onPress={() => navigation.navigate('ProfessorStudentDetail', { studentId: item.id })}>
                        Review &amp; Decide
                      </Button>
                    </View>
                  )}
                </Card.Content>
              </Card>
            </ResponsiveContainer>
          )}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  card: { borderRadius: 12, borderWidth: 1, borderColor: PALETTE.border },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
});
