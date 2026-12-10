import React, { useCallback, useEffect, useState } from 'react';
import { FlatList, Linking, RefreshControl, StyleSheet, View } from 'react-native';
import { Button, Card, Chip, Searchbar, Text } from 'react-native-paper';
import { AppHeader } from '../../components/AppHeader';
import { EmptyState } from '../../components/EmptyState';
import { ResponsiveContainer, useScrollBottomPadding } from '../../components/ResponsiveLayout';
import { SkeletonCard } from '../../components/SkeletonCard';
import { noticeApi } from '../../services/api';
import { normalizeApiError } from '../../services/apiClient';
import { CARD_SHADOW, RADII, useAppColors } from '../../theme/theme';
import type { NoticeItem } from '../../types';

const GROUPS = [
  { key: 'latest', label: 'Latest' },
  { key: 'important', label: 'Important' },
  { key: 'examination', label: 'Examination' },
  { key: 'academic', label: 'Academic' },
  { key: 'previous', label: 'Previous' },
];

export const NoticesScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const colors = useAppColors();
  const bottomPadding = useScrollBottomPadding();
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
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <AppHeader
        title="Notices & Announcements"
        onBack={navigation.canGoBack() ? () => navigation.goBack() : undefined}
      />
      <ResponsiveContainer size="medium" style={styles.headerBlock}>
        <Searchbar
          placeholder="Search circulars & announcements..."
          value={search}
          onChangeText={setSearch}
          onSubmitEditing={load}
          style={styles.search}
        />
        <View style={styles.chipRow}>
          {GROUPS.map(g => (
            <Chip key={g.key} selected={group === g.key} onPress={() => setGroup(g.key)}>
              {g.label}
            </Chip>
          ))}
        </View>
        {err ? <Text style={[styles.errText, { color: colors.error }]}>{err}</Text> : null}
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
          contentContainerStyle={{ paddingBottom: bottomPadding }}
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
            <ResponsiveContainer size="medium" style={styles.itemWrap}>
              <Card
                style={[
                  styles.card,
                  CARD_SHADOW,
                  { backgroundColor: colors.card, borderColor: colors.border },
                  item.is_pinned && { borderLeftWidth: 4, borderLeftColor: colors.warning },
                ]}>
                <Card.Content style={styles.cardBody}>
                  <View style={styles.row}>
                    <Text variant="titleSmall" style={[styles.title, { color: colors.primary }]}>
                      {item.is_pinned ? '📌 ' : ''}
                      {item.title}
                    </Text>
                    <Chip compact>{item.category.toUpperCase()}</Chip>
                  </View>
                  <Text variant="bodyMedium" style={[styles.contentText, { color: colors.textMain }]}>
                    {item.content}
                  </Text>
                  <Text variant="labelSmall" style={{ color: colors.textSecondary }}>
                    By {item.created_by_name || 'Administration'} ({item.created_by_role?.toUpperCase()}) •{' '}
                    {new Date(item.created_at).toLocaleDateString()}
                    {item.expires_at ? ` • Expires: ${item.expires_at.slice(0, 10)}` : ''}
                  </Text>
                  {item.attachment_doc_id ? (
                    <Button
                      compact
                      mode="outlined"
                      icon="file-pdf-box"
                      style={styles.attachBtn}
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
  headerBlock: { paddingBottom: 4 },
  search: { marginBottom: 8 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  errText: { marginTop: 6 },
  itemWrap: { paddingVertical: 4 },
  card: { borderRadius: RADII.md, borderWidth: 1 },
  cardBody: { gap: 6 },
  row: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  title: { fontWeight: '700', flex: 1, minWidth: 160 },
  contentText: { lineHeight: 20 },
  attachBtn: { alignSelf: 'flex-start', marginTop: 4 },
});
