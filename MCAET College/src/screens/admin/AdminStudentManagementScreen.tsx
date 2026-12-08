import React, { useCallback, useEffect, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { Card, Chip, Searchbar, Text, useTheme } from 'react-native-paper';
import { AppHeader } from '../../components/AppHeader';
import { EmptyState } from '../../components/EmptyState';
import { SkeletonCard } from '../../components/SkeletonCard';
import { StatusBadge } from '../../components/StatusBadge';
import { adminApi } from '../../services/api';
import type { StudentRecord } from '../../types';

export const AdminStudentManagementScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const theme = useTheme();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await adminApi.listStudents({
        search: search.trim() || undefined,
        application_status: statusFilter || undefined,
        page: 1,
        page_size: 50,
      });
      setStudents(res.items || []);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [search, statusFilter]);

  useEffect(() => {
    const unsub = navigation.addListener('focus', load);
    load();
    return unsub;
  }, [navigation, load]);

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <AppHeader title="Student Management" onBack={navigation.canGoBack() ? () => navigation.goBack() : undefined} />
      <View style={styles.filterWrap}>
        <Searchbar placeholder="Search student or enrollment..." value={search} onChangeText={setSearch} onSubmitEditing={load} style={{ marginBottom: 8 }} />
        <View style={styles.chipRow}>
          {[
            { label: 'All', value: '' },
            { label: 'Admin Review', value: 'admin_review_pending' },
            { label: 'Approved', value: 'approved' },
            { label: 'Rejected', value: 'rejected' },
          ].map(opt => (
            <Chip key={opt.label} selected={statusFilter === opt.value} onPress={() => setStatusFilter(opt.value)}>
              {opt.label}
            </Chip>
          ))}
        </View>
      </View>

      {loading ? (
        <View style={styles.pad}>
          <SkeletonCard />
        </View>
      ) : (
        <FlatList
          data={students}
          keyExtractor={s => s.id}
          contentContainerStyle={styles.pad}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}
          ListEmptyComponent={
            <EmptyState icon="account-off-outline" title="No Students Found" description="Adjust your search or status filter." />
          }
          renderItem={({ item }) => (
            <Card
              style={[styles.card, { backgroundColor: theme.colors.surface }]}
              onPress={() => navigation.navigate('AdminStudentDetail', { studentId: item.id })}>
              <Card.Content>
                <View style={styles.row}>
                  <View style={{ flex: 1 }}>
                    <Text variant="titleMedium" style={{ fontWeight: '700' }}>{item.full_name}</Text>
                    <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
                      {item.enrollment_number} • {item.department_code} • {item.programme_code}
                    </Text>
                  </View>
                  <StatusBadge status={item.application_status} />
                </View>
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
  filterWrap: { padding: 14, paddingBottom: 6 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  pad: { padding: 14 },
  card: { borderRadius: 12, marginBottom: 10 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
});
