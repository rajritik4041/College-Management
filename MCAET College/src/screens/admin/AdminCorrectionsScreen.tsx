import React, { useCallback, useEffect, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { Button, Card, Text, useTheme } from 'react-native-paper';
import { AppHeader } from '../../components/AppHeader';
import { EmptyState } from '../../components/EmptyState';
import { StatusBadge } from '../../components/StatusBadge';
import { adminApi } from '../../services/api';
import { PALETTE } from '../../theme/theme';

export const AdminCorrectionsScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const theme = useTheme();
  const [items, setItems] = useState<any[]>([]);

  const load = useCallback(async () => {
    const res = await adminApi.listCorrectionRequests();
    setItems(res || []);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const resolve = async (id: string, decision: 'approved' | 'rejected') => {
    await adminApi.resolveCorrectionRequest(id, decision, `Resolved by Admin (${decision})`);
    load();
  };

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <AppHeader title="Correction Requests" onBack={() => navigation.goBack()} />
      <FlatList
        data={items}
        keyExtractor={i => i.id}
        contentContainerStyle={styles.pad}
        ListEmptyComponent={<EmptyState icon="check-circle-outline" title="No Correction Requests" description="Student correction requests for locked records will appear here." />}
        renderItem={({ item }) => (
          <Card style={[styles.card, { backgroundColor: theme.colors.surface }]}>
            <Card.Content style={{ gap: 6 }}>
              <View style={styles.row}>
                <Text variant="titleSmall" style={{ fontWeight: '700' }}>{String(item.target_type).toUpperCase()}</Text>
                <StatusBadge status={item.status} />
              </View>
              <Text variant="bodySmall">{item.reason}</Text>
              <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>{item.requested_changes}</Text>
              {item.status === 'pending' && (
                <View style={styles.btnRow}>
                  <Button compact mode="contained" buttonColor={PALETTE.success} onPress={() => resolve(item.id, 'approved')}>
                    Approve &amp; Unlock
                  </Button>
                  <Button compact mode="outlined" textColor={PALETTE.error} onPress={() => resolve(item.id, 'rejected')}>
                    Reject
                  </Button>
                </View>
              )}
            </Card.Content>
          </Card>
        )}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  pad: { padding: 16 },
  card: { borderRadius: 12, marginBottom: 10 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  btnRow: { flexDirection: 'row', gap: 10, marginTop: 6 },
});
