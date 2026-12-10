import React, { useCallback, useEffect, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { Button, Card, Chip, HelperText, Searchbar, Text } from 'react-native-paper';
import { AppHeader } from '../../components/AppHeader';
import { EmptyState } from '../../components/EmptyState';
import { ResponsiveContainer, useScrollBottomPadding } from '../../components/ResponsiveLayout';
import { SkeletonCard } from '../../components/SkeletonCard';
import { StatusBadge } from '../../components/StatusBadge';
import { professorApi } from '../../services/api';
import { normalizeApiError } from '../../services/apiClient';
import { CARD_SHADOW, RADII, useAppColors } from '../../theme/theme';
import type { StudentRecord } from '../../types';

export const ProfessorStudentListScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const colors = useAppColors();
  const bottomPadding = useScrollBottomPadding();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [approvalFilter, setApprovalFilter] = useState<string>('');
  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [err, setErr] = useState('');

  const load = useCallback(async () => {
    setErr('');
    try {
      const res = await professorApi.listStudents({
        search: search.trim() || undefined,
        status: statusFilter || undefined,
        approval_status: approvalFilter || undefined,
        page: 1,
        page_size: 50,
      });
      setStudents(res.items || []);
    } catch (e) {
      setErr(normalizeApiError(e).message);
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
    setErr('');
    try {
      await professorApi.decideStudentRegistration(studentId, 'approved', 'Approved by assigned faculty');
      await load();
    } catch (e) {
      setErr(normalizeApiError(e).message);
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <AppHeader title="Assigned Students" onBack={navigation.canGoBack() ? () => navigation.goBack() : undefined} />
      <ResponsiveContainer size="wide" style={styles.headerBlock}>
        <Searchbar
          placeholder="Search name or enrollment..."
          value={search}
          onChangeText={setSearch}
          onSubmitEditing={load}
          style={styles.search}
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
        {err ? <HelperText type="error">{err}</HelperText> : null}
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
          contentContainerStyle={{ paddingBottom: bottomPadding }}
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
            <ResponsiveContainer size="wide" style={styles.itemWrap}>
              <Card
                style={[styles.card, CARD_SHADOW, { backgroundColor: colors.card, borderColor: colors.border }]}
                onPress={() => navigation.navigate('ProfessorStudentDetail', { studentId: item.id })}>
                <Card.Content style={styles.cardBody}>
                  <View style={styles.row}>
                    <View style={styles.infoWrap}>
                      <Text variant="titleMedium" style={[styles.name, { color: colors.textMain }]}>
                        {item.full_name}
                      </Text>
                      <Text variant="bodySmall" style={{ color: colors.textSecondary }}>
                        {item.enrollment_number} • {item.department_code} • {item.programme_code}
                      </Text>
                      <Text variant="labelSmall" style={{ color: colors.textSecondary }}>
                        Year {item.current_academic_year} • Sem {item.current_semester} • Sec {item.section_name}
                      </Text>
                    </View>
                    <View style={styles.badgeWrap}>
                      <StatusBadge status={item.application_status} />
                      {item.approval_status && item.approval_status !== 'APPROVED' ? (
                        <StatusBadge status={item.approval_status} />
                      ) : null}
                    </View>
                  </View>
                  {item.approval_status === 'PENDING_ADMIN_APPROVAL' ? (
                    <View style={styles.actionRow}>
                      <Button
                        compact
                        mode="contained"
                        buttonColor={colors.success}
                        textColor="#FFFFFF"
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
                  ) : null}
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
  headerBlock: { paddingBottom: 4 },
  search: { marginBottom: 8 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  itemWrap: { paddingVertical: 4 },
  card: { borderRadius: RADII.md, borderWidth: 1 },
  cardBody: { gap: 8 },
  row: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 },
  infoWrap: { flex: 1, minWidth: 180 },
  name: { fontWeight: '700' },
  badgeWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'center' },
  actionRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 2 },
});
