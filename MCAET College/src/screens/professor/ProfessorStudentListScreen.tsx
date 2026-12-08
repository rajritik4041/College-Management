import React, { useCallback, useEffect, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { Card, Chip, Searchbar, Text, useTheme } from 'react-native-paper';
import { AppHeader } from '../../components/AppHeader';
import { EmptyState } from '../../components/EmptyState';
import { SkeletonCard } from '../../components/SkeletonCard';
import { StatusBadge } from '../../components/StatusBadge';
import { professorApi } from '../../services/api';
import type { StudentRecord } from '../../types';

export const ProfessorStudentListScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const theme = useTheme();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await professorApi.listStudents({
        search: search.trim() || undefined,
        status: statusFilter || undefined,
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
      <AppHeader title="Assigned Students" onBack={navigation.canGoBack() ? () => navigation.goBack() : undefined} />
      <View style={styles.filterWrap}>
        <Searchbar
          placeholder="Search name or enrollment..."
          value={search}
          onChangeText={setSearch}
          onSubmitEditing={load}
          style={{ marginBottom: 8 }}
        />
        <View style={styles.chipRow}>
          {[
            { label: 'All', value: '' },
            { label: 'Pending Review', value: 'professor_review_pending' },
            { label: 'Corrections', value: 'correction_required' },
            { label: 'Approved', value: 'admin_review_pending' },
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
          <SkeletonCard />
        </View>
      ) : (
        <FlatList
          data={students}
          keyExtractor={s => s.id}
          contentContainerStyle={styles.pad}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}
          ListEmptyComponent={
            <EmptyState
              icon="account-search-outline"
              title="No Assigned Students Found"
              description="Only students within your authorized Department, Programme, Year, and Section appear here."
            />
          }
          renderItem={({ item }) => (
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
