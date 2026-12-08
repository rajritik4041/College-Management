import React, { useCallback, useEffect, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { Button, Card, Text, useTheme } from 'react-native-paper';
import { AppHeader } from '../../components/AppHeader';
import { EmptyState } from '../../components/EmptyState';
import { SkeletonCard } from '../../components/SkeletonCard';
import { notificationApi } from '../../services/api';
import { PALETTE } from '../../theme/theme';
import type { NotificationItem } from '../../types';

export const NotificationsScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const theme = useTheme();
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const data = await notificationApi.list();
      setItems(data.items);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const markAll = async () => {
    await notificationApi.markAllRead();
    load();
  };

  const markSingle = async (id: string) => {
    await notificationApi.markRead(id);
    setItems(prev => prev.map(n => (n.id === id ? { ...n, is_read: true } : n)));
  };

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <AppHeader
        title="Notifications"
        onBack={navigation.canGoBack() ? () => navigation.goBack() : undefined}
        rightActionIcon="check-all"
        onRightAction={markAll}
      />
      {loading ? (
        <View style={styles.pad}>
          <SkeletonCard />
          <SkeletonCard />
        </View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={i => i.id}
          contentContainerStyle={styles.pad}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}
          ListEmptyComponent={
            <EmptyState
              icon="bell-off-outline"
              title="No Notifications"
              description="Updates about registrations, document reviews, and approvals will appear here."
            />
          }
          renderItem={({ item }) => (
            <Card
              style={[
                styles.card,
                { backgroundColor: theme.colors.surface },
                !item.is_read && { borderLeftWidth: 4, borderLeftColor: PALETTE.accent },
              ]}
              onPress={() => !item.is_read && markSingle(item.id)}>
              <Card.Content>
                <View style={styles.row}>
                  <Text variant="titleSmall" style={{ fontWeight: '700', flex: 1 }}>
                    {item.title}
                  </Text>
                  <Text variant="labelSmall" style={{ color: theme.colors.onSurfaceVariant }}>
                    {item.category.toUpperCase()}
                  </Text>
                </View>
                <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant, marginTop: 4 }}>
                  {item.message}
                </Text>
                {!item.is_read && (
                  <Button compact mode="text" onPress={() => markSingle(item.id)} style={{ alignSelf: 'flex-end' }}>
                    Mark as read
                  </Button>
                )}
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
  card: { borderRadius: 12, marginBottom: 10 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
});
