import React, { useCallback, useEffect, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { Button, Card, HelperText, Text } from 'react-native-paper';
import { AppHeader } from '../../components/AppHeader';
import { EmptyState } from '../../components/EmptyState';
import { ResponsiveContainer, useScrollBottomPadding } from '../../components/ResponsiveLayout';
import { SkeletonCard } from '../../components/SkeletonCard';
import { StatusBadge } from '../../components/StatusBadge';
import { adminApi } from '../../services/api';
import { normalizeApiError } from '../../services/apiClient';
import { CARD_SHADOW, RADII, useAppColors } from '../../theme/theme';

export const AdminCorrectionsScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const colors = useAppColors();
  const bottomPadding = useScrollBottomPadding();
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [err, setErr] = useState('');

  const load = useCallback(async () => {
    setErr('');
    try {
      const res = await adminApi.listCorrectionRequests();
      setItems(res || []);
    } catch (e) {
      setErr(normalizeApiError(e).message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const resolve = async (id: string, decision: 'approved' | 'rejected') => {
    setErr('');
    try {
      await adminApi.resolveCorrectionRequest(id, decision, `Resolved by Admin (${decision})`);
      await load();
    } catch (e) {
      setErr(normalizeApiError(e).message);
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <AppHeader title="Correction Requests" onBack={navigation.canGoBack() ? () => navigation.goBack() : undefined} />
      <ResponsiveContainer size="medium" style={styles.errWrap}>
        {err ? <HelperText type="error">{err}</HelperText> : null}
      </ResponsiveContainer>
      {loading ? (
        <ResponsiveContainer size="medium">
          <SkeletonCard lines={3} />
        </ResponsiveContainer>
      ) : (
        <FlatList
          data={items}
          keyExtractor={i => i.id}
          contentContainerStyle={{ paddingBottom: bottomPadding }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}
          ListEmptyComponent={
            <ResponsiveContainer size="medium">
              <EmptyState
                icon="check-circle-outline"
                title="No Correction Requests"
                description="Student correction requests for locked records will appear here."
              />
            </ResponsiveContainer>
          }
          renderItem={({ item }) => (
            <ResponsiveContainer size="medium" style={styles.itemWrap}>
              <Card style={[styles.card, CARD_SHADOW, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <Card.Content style={styles.cardBody}>
                  <View style={styles.row}>
                    <Text variant="titleSmall" style={[styles.typeLabel, { color: colors.textMain }]}>{String(item.target_type).toUpperCase()}</Text>
                    <StatusBadge status={item.status} />
                  </View>
                  <Text variant="bodySmall" style={{ color: colors.textMain }}>{item.reason}</Text>
                  <Text variant="bodySmall" style={{ color: colors.textSecondary }}>{item.requested_changes}</Text>
                  {item.status === 'pending' ? (
                    <View style={styles.btnRow}>
                      <Button compact mode="contained" buttonColor={colors.success} textColor="#FFFFFF" onPress={() => resolve(item.id, 'approved')}>
                        Approve &amp; Unlock
                      </Button>
                      <Button compact mode="outlined" textColor={colors.error} onPress={() => resolve(item.id, 'rejected')}>
                        Reject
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
  errWrap: { paddingBottom: 0 },
  itemWrap: { paddingVertical: 4 },
  card: { borderRadius: RADII.md, borderWidth: 1 },
  cardBody: { gap: 6 },
  row: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  typeLabel: { fontWeight: '700', flex: 1, minWidth: 140 },
  btnRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 6 },
});
