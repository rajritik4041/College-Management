import React, { useCallback, useEffect, useState } from 'react';
import { FlatList, Linking, RefreshControl, StyleSheet, View } from 'react-native';
import { Button, Card, Chip, Searchbar, Text, useTheme } from 'react-native-paper';
import { AppHeader } from '../../components/AppHeader';
import { EmptyState } from '../../components/EmptyState';
import { ResponsiveContainer } from '../../components/ResponsiveLayout';
import { SkeletonCard } from '../../components/SkeletonCard';
import { noticeApi } from '../../services/api';
import { normalizeApiError } from '../../services/apiClient';
import { PALETTE } from '../../theme/theme';
import type { NoticeItem } from '../../types';

const GROUPS = [
  { key: 'latest', label: 'Latest' },
  { key: 'important', label: 'Important' },
  { key: 'examination', label: 'Examination' },
  { key: 'academic', label: 'Academic' },
  { key: 'previous', label: 'Previous' },
];

export const NoticesScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const theme = useTheme();
  const [group, setGroup] = useState('latest');
  const [search, setSearch] = useState('');
  const [notices, setNotices] = useState<NoticeItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [err, setErr] = useState('');

  const load = useCallback(async () => {
    setErr('');
    try {
      const res = await noticeApi.list({
        section_group: group,
        search: search.trim() || undefined,
      });
      setNotices(res.items || []);
    } catch (e) {
      setErr(normalizeApiError(e).message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [group, search]);

  useEffect(() => {
    const unsub = navigation.addListener('focus', load);
    load();
    return unsub;
  }, [navigation, load]);

  const openAttachment = async (noticeId: string) => {
    try {
      const res = await noticeApi.getAttachmentUrl(noticeId);
      await Linking.openURL(res.access_url);
    } catch (e) {
      setErr(normalizeApiError(e).message);
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <AppHeader
        title="Notices & Announcements"
        onBack={navigation.canGoBack() ? () => navigation.goBack() : undefined}
      />
      <ResponsiveContainer size="medium" style={{ paddingBottom: 4 }}>
        <Searchbar
          placeholder="Search circulars & announcements..."
          value={search}
          onChangeText={setSearch}
          onSubmitEditing={load}
          style={{ marginBottom: 8 }}
        />
        <View style={styles.chipRow}>
          {GROUPS.map(g => (
            <Chip key={g.key} selected={group === g.key} onPress={() => setGroup(g.key)}>
              {g.label}
            </Chip>
          ))}
        </View>
        {err ? <Text style={{ color: PALETTE.error, marginTop: 6 }}>{err}</Text> : null}
      </ResponsiveContainer>

      {loading ? (
        <ResponsiveContainer size="medium">
          <SkeletonCard lines={4} />
          <SkeletonCard lines={3} />
        </ResponsiveContainer>
      ) : (
        <FlatList
          data={notices}
          keyExtractor={n => n.id}
          contentContainerStyle={{ paddingBottom: 32 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}
          ListEmptyComponent={
            <ResponsiveContainer size="medium">
              <EmptyState
                icon="bullhorn-outline"
                title="No Notices in This Section"
                description="Institutional notices targeted to your department, programme, semester, or section will appear here."
              />
            </ResponsiveContainer>
          }
          renderItem={({ item }) => (
            <ResponsiveContainer size="medium" style={{ paddingVertical: 4 }}>
              <Card
                style={[
                  styles.card,
                  { backgroundColor: theme.colors.surface },
                  item.is_pinned && { borderLeftWidth: 4, borderLeftColor: PALETTE.warning },
                ]}>
                <Card.Content style={{ gap: 6 }}>
                  <View style={styles.row}>
                    <Text variant="titleSmall" style={{ fontWeight: '700', flex: 1, color: PALETTE.primary }}>
                      {item.is_pinned ? '📌 ' : ''}
                      {item.title}
                    </Text>
                    <Chip compact>{item.category.toUpperCase()}</Chip>
                  </View>
                  <Text variant="bodyMedium" style={{ lineHeight: 20 }}>
                    {item.content}
                  </Text>
                  <Text variant="labelSmall" style={{ color: theme.colors.onSurfaceVariant }}>
                    By {item.created_by_name || 'Administration'} ({item.created_by_role?.toUpperCase()}) •{' '}
                    {new Date(item.created_at).toLocaleDateString()}
                    {item.expires_at ? ` • Expires: ${item.expires_at.slice(0, 10)}` : ''}
                  </Text>
                  {item.attachment_doc_id ? (
                    <Button
                      compact
                      mode="outlined"
                      icon="file-pdf-box"
                      style={{ alignSelf: 'flex-start', marginTop: 4 }}
                      onPress={() => openAttachment(item.id)}>
                      {item.attachment_filename || 'View Notice Attachment'}
                    </Button>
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
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  card: { borderRadius: 12, borderWidth: 1, borderColor: PALETTE.border },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
});
