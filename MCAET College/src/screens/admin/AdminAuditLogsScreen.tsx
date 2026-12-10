import React, { useCallback, useEffect, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { Card, Chip, HelperText, Text } from 'react-native-paper';
import { AppHeader } from '../../components/AppHeader';
import { EmptyState } from '../../components/EmptyState';
import { ResponsiveContainer, useScrollBottomPadding } from '../../components/ResponsiveLayout';
import { SkeletonCard } from '../../components/SkeletonCard';
import { StatusBadge } from '../../components/StatusBadge';
import { adminApi } from '../../services/api';
import { normalizeApiError } from '../../services/apiClient';
import { CARD_SHADOW, RADII, useAppColors } from '../../theme/theme';

const ACTION_FILTERS = [
  { label: 'All Actions', value: '' },
  { label: 'Logins Failed', value: 'login_failed' },
  { label: 'Bulk Imports', value: 'students_bulk_imported' },
  { label: 'Helpdesk Reviews', value: 'helpdesk_ticket_reviewed' },
  { label: 'Attendance', value: 'attendance_marked' },
  { label: 'Notices', value: 'notice_created' },
];

export const AdminAuditLogsScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const colors = useAppColors();
  const bottomPadding = useScrollBottomPadding();
  const [actionFilter, setActionFilter] = useState('');
  const [logs, setLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [err, setErr] = useState('');

  const load = useCallback(async () => {
    setErr('');
    try {
      const res = await adminApi.listAuditLogs({
        action: actionFilter || undefined,
        page: 1,
        page_size: 60,
      });
      setLogs(res.items || []);
    } catch (e) {
      setErr(normalizeApiError(e).message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [actionFilter]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <AppHeader title="Security & Action Audit Logs" onBack={navigation.canGoBack() ? () => navigation.goBack() : undefined} />
      <ResponsiveContainer size="wide" style={styles.headerBlock}>
        <View style={styles.chipRow}>
          {ACTION_FILTERS.map(f => (
            <Chip key={f.label} selected={actionFilter === f.value} onPress={() => setActionFilter(f.value)}>
              {f.label}
            </Chip>
          ))}
        </View>
        {err ? <HelperText type="error">{err}</HelperText> : null}
      </ResponsiveContainer>
      {loading ? (
        <ResponsiveContainer size="wide">
          <SkeletonCard />
        </ResponsiveContainer>
      ) : (
        <FlatList
          data={logs}
          keyExtractor={i => i.id}
          contentContainerStyle={{ paddingBottom: bottomPadding }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}
          ListEmptyComponent={
            <ResponsiveContainer size="wide">
              <EmptyState icon="shield-check-outline" title="No Audit Logs" description="System security events will appear here." />
            </ResponsiveContainer>
          }
          renderItem={({ item }) => (
            <ResponsiveContainer size="wide" style={styles.itemWrap}>
              <Card style={[styles.card, CARD_SHADOW, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <Card.Content style={styles.cardBody}>
                  <View style={styles.row}>
                    <Text variant="titleSmall" style={[styles.actionTitle, { color: colors.primary }]}>
                      {item.action}
                    </Text>
                    <StatusBadge status={item.status === 'success' ? 'approved' : 'rejected'} />
                  </View>
                  <Text variant="bodySmall" style={{ color: colors.textSecondary }}>
                    Role: {item.actor_role} • Resource: {item.resource_type} {item.resource_id ? `(${item.resource_id})` : ''}
                  </Text>
                  {item.details && Object.keys(item.details).length > 0 ? (
                    <Text variant="labelSmall" style={{ color: colors.textMain }}>
                      Summary: {JSON.stringify(item.details)}
                    </Text>
                  ) : null}
                  <Text variant="labelSmall" style={{ color: colors.textSecondary }}>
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
  headerBlock: { paddingBottom: 4 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  itemWrap: { paddingVertical: 4 },
  card: { borderRadius: RADII.md, borderWidth: 1 },
  cardBody: { gap: 4 },
  row: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  actionTitle: { fontWeight: '700', flex: 1, minWidth: 160 },
});
