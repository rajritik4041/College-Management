import React, { useCallback, useEffect, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { Button, Card, Chip, Searchbar, Text, useTheme } from 'react-native-paper';
import { AppHeader } from '../../components/AppHeader';
import { EmptyState } from '../../components/EmptyState';
import { ResponsiveContainer } from '../../components/ResponsiveLayout';
import { SkeletonCard } from '../../components/SkeletonCard';
import { StatusBadge } from '../../components/StatusBadge';
import { adminApi } from '../../services/api';
import { PALETTE } from '../../theme/theme';
import type { StudentRecord } from '../../types';

export const AdminStudentManagementScreen: React.FC<{ navigation: any; route?: any }> = ({ navigation, route }) => {
  const theme = useTheme();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [approvalFilter, setApprovalFilter] = useState(route?.params?.initialFilter || '');

  useEffect(() => {
    if (route?.params?.initialFilter) {
      setApprovalFilter(route.params.initialFilter);
      setStatusFilter('');
    }
  }, [route?.params?.initialFilter]);
  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await adminApi.listStudents({
        search: search.trim() || undefined,
        application_status: statusFilter || undefined,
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
    await adminApi.decideStudentRegistration(studentId, 'approved', 'Approved by Administrator');
    load();
  };

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <AppHeader title="Student Management" onBack={navigation.canGoBack() ? () => navigation.goBack() : undefined} />
      <ResponsiveContainer size="wide" style={{ paddingBottom: 4 }}>
        <Searchbar placeholder="Search student or enrollment..." value={search} onChangeText={setSearch} onSubmitEditing={load} style={{ marginBottom: 8 }} />
        <View style={styles.chipRow}>
          {[
            { label: 'All Students', app: '', reg: '' },
            { label: 'Pending Reg Approval', app: '', reg: 'PENDING_ADMIN_APPROVAL' },
            { label: 'Admin Record Review', app: 'admin_review_pending', reg: '' },
            { label: 'Approved Accounts', app: '', reg: 'APPROVED' },
            { label: 'Rejected', app: 'rejected', reg: '' },
          ].map(opt => (
            <Chip
              key={opt.label}
              selected={statusFilter === opt.app && approvalFilter === opt.reg}
              onPress={() => {
                setStatusFilter(opt.app);
                setApprovalFilter(opt.reg);
              }}>
              {opt.label}
            </Chip>
          ))}
        </View>
      </ResponsiveContainer>

      {loading ? (
        <ResponsiveContainer size="wide">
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
              <EmptyState icon="account-off-outline" title="No Students Found" description="Adjust your search or status filter." />
            </ResponsiveContainer>
          }
          renderItem={({ item }) => (
            <ResponsiveContainer size="wide" style={{ paddingVertical: 4 }}>
              <Card
                style={[styles.card, { backgroundColor: theme.colors.surface }]}
                onPress={() => navigation.navigate('AdminStudentDetail', { studentId: item.id })}>
                <Card.Content>
                  <View style={styles.row}>
                    <View style={{ flex: 1 }}>
                      <Text variant="titleMedium" style={{ fontWeight: '700' }}>{item.full_name}</Text>
                      <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
                        {item.enrollment_number} • {item.department_code} • {item.programme_code} • Year {item.current_academic_year} • Sem {item.current_semester}
                      </Text>
                    </View>
                    <View style={{ alignItems: 'flex-end', gap: 4 }}>
                      <StatusBadge status={item.application_status} />
                      {item.approval_status ? <StatusBadge status={item.approval_status} /> : null}
                    </View>
                  </View>
                  {item.approval_status === 'PENDING_ADMIN_APPROVAL' && (
                    <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
                      <Button compact mode="contained" buttonColor={PALETTE.success} onPress={() => handleQuickApproveReg(item.id)}>
                        Approve Registration
                      </Button>
                      <Button compact mode="outlined" onPress={() => navigation.navigate('AdminStudentDetail', { studentId: item.id })}>
                        Inspect &amp; Decide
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
