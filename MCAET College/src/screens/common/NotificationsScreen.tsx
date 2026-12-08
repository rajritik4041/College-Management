import React, { useCallback, useEffect, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { Button, Card, Chip, Dialog, Portal, Switch, Text, useTheme } from 'react-native-paper';
import { AppHeader } from '../../components/AppHeader';
import { EmptyState } from '../../components/EmptyState';
import { ResponsiveContainer } from '../../components/ResponsiveLayout';
import { SkeletonCard } from '../../components/SkeletonCard';
import { notificationApi } from '../../services/api';
import { PALETTE } from '../../theme/theme';
import type { NotificationItem, NotificationPreferences } from '../../types';

export const NotificationsScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const theme = useTheme();
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [categoryFilter, setCategoryFilter] = useState('');
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [prefsOpen, setPrefsOpen] = useState(false);
  const [prefs, setPrefs] = useState<NotificationPreferences>({
    in_app_enabled: true,
    email_enabled: true,
    categories: {},
  });
  const [savingPrefs, setSavingPrefs] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const data = await notificationApi.list(unreadOnly, categoryFilter || undefined, 1);
      setItems(data.items);
      setUnreadCount(data.unread_count ?? 0);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [unreadOnly, categoryFilter]);

  useEffect(() => {
    load();
    notificationApi.getPreferences().then(setPrefs).catch(() => {});
  }, [load]);

  const markAll = async () => {
    await notificationApi.markAllRead();
    load();
  };

  const markSingle = async (id: string) => {
    await notificationApi.markRead(id);
    setItems(prev => prev.map(n => (n.id === id ? { ...n, is_read: true } : n)));
    setUnreadCount(prev => Math.max(0, prev - 1));
  };

  const savePreferences = async () => {
    setSavingPrefs(true);
    try {
      const updated = await notificationApi.updatePreferences(prefs);
      setPrefs(updated);
      setPrefsOpen(false);
    } finally {
      setSavingPrefs(false);
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <AppHeader
        title={`Notifications (${unreadCount} unread)`}
        onBack={navigation.canGoBack() ? () => navigation.goBack() : undefined}
        rightActionIcon="tune-variant"
        onRightAction={() => setPrefsOpen(true)}
      />
      <ResponsiveContainer size="medium" style={{ paddingBottom: 4 }}>
        <View style={styles.controlsRow}>
          <Chip selected={!unreadOnly} onPress={() => setUnreadOnly(false)}>
            All History
          </Chip>
          <Chip selected={unreadOnly} onPress={() => setUnreadOnly(true)}>
            Unread Only ({unreadCount})
          </Chip>
          <Button compact mode="outlined" icon="check-all" onPress={markAll}>
            Mark All Read
          </Button>
          <Button compact mode="text" icon="cog-outline" onPress={() => setPrefsOpen(true)}>
            Preferences
          </Button>
        </View>
        <View style={[styles.controlsRow, { marginTop: 6 }]}>
          {[
            { label: 'All Categories', value: '' },
            { label: 'Notices', value: 'notice' },
            { label: 'Approvals', value: 'approval' },
            { label: 'Verification', value: 'verification' },
            { label: 'Helpdesk', value: 'helpdesk' },
            { label: 'Calendar', value: 'academic_calendar' },
          ].map(cat => (
            <Chip
              key={cat.label}
              selected={categoryFilter === cat.value}
              onPress={() => setCategoryFilter(cat.value)}>
              {cat.label}
            </Chip>
          ))}
        </View>
      </ResponsiveContainer>

      {loading ? (
        <ResponsiveContainer size="medium">
          <SkeletonCard />
          <SkeletonCard />
        </ResponsiveContainer>
      ) : (
        <FlatList
          data={items}
          keyExtractor={i => i.id}
          contentContainerStyle={{ paddingBottom: 32 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}
          ListEmptyComponent={
            <ResponsiveContainer size="medium">
              <EmptyState
                icon="bell-off-outline"
                title="No Notifications"
                description="Updates about approvals, document reviews, notices, attendance, and helpdesk tickets will appear here."
              />
            </ResponsiveContainer>
          }
          renderItem={({ item }) => (
            <ResponsiveContainer size="medium" style={{ paddingVertical: 4 }}>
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
                  <Text variant="labelSmall" style={{ color: theme.colors.onSurfaceVariant, marginTop: 4 }}>
                    {new Date(item.created_at).toLocaleString()}
                  </Text>
                  {!item.is_read && (
                    <Button compact mode="text" onPress={() => markSingle(item.id)} style={{ alignSelf: 'flex-end' }}>
                      Mark as read
                    </Button>
                  )}
                </Card.Content>
              </Card>
            </ResponsiveContainer>
          )}
        />
      )}

      <Portal>
        <Dialog visible={prefsOpen} onDismiss={() => setPrefsOpen(false)} style={{ maxWidth: 460, alignSelf: 'center', width: '92%' }}>
          <Dialog.Title>Notification Preferences</Dialog.Title>
          <Dialog.Content style={{ gap: 10 }}>
            <View style={styles.prefRow}>
              <Text variant="bodyMedium">In-App Notifications</Text>
              <Switch
                value={prefs.in_app_enabled}
                onValueChange={v => setPrefs(prev => ({ ...prev, in_app_enabled: v }))}
              />
            </View>
            <View style={styles.prefRow}>
              <Text variant="bodyMedium">Email Notifications</Text>
              <Switch
                value={prefs.email_enabled}
                onValueChange={v => setPrefs(prev => ({ ...prev, email_enabled: v }))}
              />
            </View>
            <Text variant="labelLarge" style={{ color: PALETTE.primary, marginTop: 6 }}>
              Category Alerts
            </Text>
            {['notice', 'approval', 'verification', 'helpdesk', 'academic_calendar', 'attendance'].map(cat => (
              <View key={cat} style={styles.prefRow}>
                <Text variant="bodySmall">{cat.replace(/_/g, ' ').toUpperCase()}</Text>
                <Switch
                  value={prefs.categories?.[cat] ?? true}
                  onValueChange={v =>
                    setPrefs(prev => ({
                      ...prev,
                      categories: { ...(prev.categories || {}), [cat]: v },
                    }))
                  }
                />
              </View>
            ))}
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setPrefsOpen(false)}>Cancel</Button>
            <Button mode="contained" buttonColor={PALETTE.primary} loading={savingPrefs} onPress={savePreferences}>
              Save
            </Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  controlsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'center' },
  card: { borderRadius: 12, borderWidth: 1, borderColor: PALETTE.border },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  prefRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
});
