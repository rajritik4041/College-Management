import React, { useCallback, useEffect, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { Card, Chip, Text, useTheme } from 'react-native-paper';
import { AppHeader } from '../../components/AppHeader';
import { EmptyState } from '../../components/EmptyState';
import { ResponsiveContainer } from '../../components/ResponsiveLayout';
import { SkeletonCard } from '../../components/SkeletonCard';
import { StatusBadge } from '../../components/StatusBadge';
import { adminApi } from '../../services/api';
import { PALETTE } from '../../theme/theme';

const ACTION_FILTERS = [
  { label: 'All Actions', value: '' },
  { label: 'Logins Failed', value: 'login_failed' },
  { label: 'Bulk Imports', value: 'students_bulk_imported' },
  { label: 'Helpdesk Reviews', value: 'helpdesk_ticket_reviewed' },
  { label: 'Attendance', value: 'attendance_marked' },
  { label: 'Notices', value: 'notice_created' },
];

export const AdminAuditLogsScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const theme = useTheme();
  const [actionFilter, setActionFilter] = useState('');
  const [logs, setLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await adminApi.listAuditLogs({
        action: actionFilter || undefined,
        page: 1,
        page_size: 60,
      });
      setLogs(res.items || []);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [actionFilter]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <AppHeader title="Security & Action Audit Logs" onBack={() => navigation.goBack()} />
      <ResponsiveContainer size="wide" style={{ paddingBottom: 4 }}>
        <View style={styles.chipRow}>
          {ACTION_FILTERS.map(f => (
            <Chip key={f.label} selected={actionFilter === f.value} onPress={() => setActionFilter(f.value)}>
              {f.label}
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
          data={logs}
          keyExtractor={i => i.id}
          contentContainerStyle={{ paddingBottom: 32 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}
          ListEmptyComponent={
            <ResponsiveContainer size="wide">
              <EmptyState icon="shield-check-outline" title="No Audit Logs" description="System security events will appear here." />
            </ResponsiveContainer>
          }
          renderItem={({ item }) => (
            <ResponsiveContainer size="wide" style={{ paddingVertical: 4 }}>
              <Card style={[styles.card, { backgroundColor: theme.colors.surface }]}>
                <Card.Content style={{ gap: 4 }}>
                  <View style={styles.row}>
                    <Text variant="titleSmall" style={{ fontWeight: '700', color: PALETTE.primary }}>
                      {item.action}
                    </Text>
                    <StatusBadge status={item.status === 'success' ? 'approved' : 'rejected'} />
                  </View>
                  <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
                    Role: {item.actor_role} • Resource: {item.resource_type} {item.resource_id ? `(${item.resource_id})` : ''}
                  </Text>
                  {item.details && Object.keys(item.details).length > 0 ? (
                    <Text variant="labelSmall" style={{ color: theme.colors.onSurface }}>
                      Summary: {JSON.stringify(item.details)}
                    </Text>
                  ) : null}
                  <Text variant="labelSmall" style={{ color: theme.colors.onSurfaceVariant }}>
                    {new Date(item.created_at).toLocaleString()}
                  </Text>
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
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
});
