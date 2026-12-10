import React, { useCallback, useEffect, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { Button, Card, Chip, Dialog, HelperText, Portal, Text } from 'react-native-paper';
import { AppHeader } from '../../components/AppHeader';
import { EmptyState } from '../../components/EmptyState';
import { ResponsiveContainer, SwitchRow, useScrollBottomPadding } from '../../components/ResponsiveLayout';
import { SkeletonCard } from '../../components/SkeletonCard';
import { notificationApi } from '../../services/api';
import { normalizeApiError } from '../../services/apiClient';
import { CARD_SHADOW, RADII, useAppColors } from '../../theme/theme';
import type { NotificationItem, NotificationPreferences } from '../../types';

export const NotificationsScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const colors = useAppColors();
  const bottomPadding = useScrollBottomPadding();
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
  const [err, setErr] = useState('');

  const load = useCallback(async () => {
    setErr('');
    try {
      const data = await notificationApi.list(unreadOnly, categoryFilter || undefined, 1);
      setItems(data.items);
      setUnreadCount(data.unread_count ?? 0);
    } catch (e) {
      setErr(normalizeApiError(e).message);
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
    setErr('');
    try {
      await notificationApi.markAllRead();
      await load();
    } catch (e) {
      setErr(normalizeApiError(e).message);
    }
  };

  const markSingle = async (id: string) => {
    setErr('');
    try {
      await notificationApi.markRead(id);
      setItems(prev => prev.map(n => (n.id === id ? { ...n, is_read: true } : n)));
      setUnreadCount(prev => Math.max(0, prev - 1));
    } catch (e) {
      setErr(normalizeApiError(e).message);
    }
  };

  const savePreferences = async () => {
    setSavingPrefs(true);
    setErr('');
    try {
      const updated = await notificationApi.updatePreferences(prefs);
      setPrefs(updated);
      setPrefsOpen(false);
    } catch (e) {
      setErr(normalizeApiError(e).message);
    } finally {
      setSavingPrefs(false);
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <AppHeader
        title={`Notifications (${unreadCount} unread)`}
        onBack={navigation.canGoBack() ? () => navigation.goBack() : undefined}
        rightActionIcon="tune-variant"
        onRightAction={() => setPrefsOpen(true)}
      />
      <ResponsiveContainer size="medium" style={styles.filterHeader}>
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
        <View style={[styles.controlsRow, styles.catRow]}>
          {[
            { label: 'All Categories', value: '' },
            { label: 'Notices', value: 'notice' },
            { label: 'Approvals', value: 'approval' },
            { label: 'Verification', value: 'verification' },
            { label: 'Helpdesk', value: 'helpdesk' },
            { label: 'Calendar', value: 'academic_calendar' },
            { label: 'Exams', value: 'examination' },
            { label: 'Certificates', value: 'certificate' },
            { label: 'Scholarships', value: 'scholarship' },
            { label: 'Placements', value: 'placement' },
            { label: 'Alumni', value: 'alumni' },
            { label: 'Grievances', value: 'grievance' },
          ].map(cat => (
            <Chip
              key={cat.label}
              selected={categoryFilter === cat.value}
              onPress={() => setCategoryFilter(cat.value)}>
              {cat.label}
            </Chip>
          ))}
        </View>
        {err ? <HelperText type="error">{err}</HelperText> : null}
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
          contentContainerStyle={{ paddingBottom: bottomPadding }}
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
            <ResponsiveContainer size="medium" style={styles.itemWrap}>
              <Card
                style={[
                  styles.card,
                  CARD_SHADOW,
                  { backgroundColor: colors.card, borderColor: colors.border },
                  !item.is_read && { borderLeftWidth: 4, borderLeftColor: colors.accent },
                ]}
                onPress={() => !item.is_read && markSingle(item.id)}>
                <Card.Content style={styles.cardBody}>
                  <View style={styles.row}>
                    <Text variant="titleSmall" style={[styles.itemTitle, { color: colors.textMain }]}>
                      {item.title}
                    </Text>
                    <Text variant="labelSmall" style={{ color: colors.textSecondary, flexShrink: 0 }}>
                      {item.category.toUpperCase()}
                    </Text>
                  </View>
                  <Text variant="bodySmall" style={{ color: colors.textSecondary, lineHeight: 19 }}>
                    {item.message}
                  </Text>
                  <Text variant="labelSmall" style={{ color: colors.textSecondary }}>
                    {new Date(item.created_at).toLocaleString()}
                  </Text>
                  {!item.is_read ? (
                    <Button compact mode="text" onPress={() => markSingle(item.id)} style={styles.markBtn}>
                      Mark as read
                    </Button>
                  ) : null}
                </Card.Content>
              </Card>
            </ResponsiveContainer>
          )}
        />
      )}

      <Portal>
        <Dialog visible={prefsOpen} onDismiss={() => setPrefsOpen(false)} style={styles.dialog}>
          <Dialog.Title style={{ color: colors.primary, fontWeight: '700' }}>Notification Preferences</Dialog.Title>
          <Dialog.Content style={styles.dialogContent}>
            <SwitchRow
              label="In-App Notifications"
              value={prefs.in_app_enabled}
              onValueChange={v => setPrefs(prev => ({ ...prev, in_app_enabled: v }))}
            />
            <SwitchRow
              label="Email Notifications"
              value={prefs.email_enabled}
              onValueChange={v => setPrefs(prev => ({ ...prev, email_enabled: v }))}
            />
            <Text variant="labelLarge" style={[styles.catHeading, { color: colors.primary }]}>
              Category Alerts
            </Text>
            {['notice', 'approval', 'verification', 'helpdesk', 'academic_calendar', 'attendance'].map(cat => (
              <SwitchRow
                key={cat}
                label={cat.replace(/_/g, ' ').toUpperCase()}
                value={prefs.categories?.[cat] ?? true}
                onValueChange={v =>
                  setPrefs(prev => ({
                    ...prev,
                    categories: { ...(prev.categories || {}), [cat]: v },
                  }))
                }
              />
            ))}
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setPrefsOpen(false)}>Cancel</Button>
            <Button mode="contained" buttonColor={colors.primary} textColor="#FFFFFF" loading={savingPrefs} onPress={savePreferences}>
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
  filterHeader: { paddingBottom: 4 },
  controlsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'center' },
  catRow: { marginTop: 8 },
  itemWrap: { paddingVertical: 4 },
  card: { borderRadius: RADII.md, borderWidth: 1 },
  cardBody: { gap: 4 },
  row: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  itemTitle: { fontWeight: '700', flex: 1, minWidth: 160 },
  markBtn: { alignSelf: 'flex-end' },
  dialog: { maxWidth: 460, alignSelf: 'center', width: '92%' },
  dialogContent: { gap: 4 },
  catHeading: { marginTop: 8, fontWeight: '700' },
});
