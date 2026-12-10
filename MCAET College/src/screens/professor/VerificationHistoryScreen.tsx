import React, { useEffect, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { Card, Text } from 'react-native-paper';
import { AppHeader } from '../../components/AppHeader';
import { EmptyState } from '../../components/EmptyState';
import { ResponsiveContainer, useScrollBottomPadding } from '../../components/ResponsiveLayout';
import { SkeletonCard } from '../../components/SkeletonCard';
import { StatusBadge } from '../../components/StatusBadge';
import { professorApi } from '../../services/api';
import { normalizeApiError } from '../../services/apiClient';
import { CARD_SHADOW, RADII, useAppColors } from '../../theme/theme';

export const VerificationHistoryScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const colors = useAppColors();
  const bottomPadding = useScrollBottomPadding();
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');

  const load = () => {
    setLoading(true);
    setErr('');
    professorApi
      .getVerificationHistory()
      .then(setItems)
      .catch(e => setErr(normalizeApiError(e).message))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <AppHeader title="Verification History" onBack={navigation.canGoBack() ? () => navigation.goBack() : undefined} />
      {loading ? (
        <ResponsiveContainer size="medium">
          <SkeletonCard />
        </ResponsiveContainer>
      ) : err ? (
        <ResponsiveContainer size="medium">
          <EmptyState icon="wifi-off" title="Unable to Load History" description={err} actionLabel="Retry" onAction={load} />
        </ResponsiveContainer>
      ) : (
        <FlatList
          data={items}
          keyExtractor={i => i.id}
          contentContainerStyle={{ paddingBottom: bottomPadding }}
          ListEmptyComponent={
            <ResponsiveContainer size="medium">
              <EmptyState icon="history" title="No Verification History" description="Your student and semester verification decisions will appear here." />
            </ResponsiveContainer>
          }
          renderItem={({ item }) => (
            <ResponsiveContainer size="medium" style={styles.itemWrap}>
              <Card style={[styles.card, CARD_SHADOW, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <Card.Content style={styles.cardBody}>
                  <View style={styles.row}>
                    <Text variant="titleSmall" style={[styles.targetText, { color: colors.textMain }]}>
                      {String(item.target_type).toUpperCase()}
                    </Text>
                    <StatusBadge status={item.decision} />
                  </View>
                  <Text variant="bodySmall" style={{ color: colors.textSecondary }}>
                    {item.remarks || 'No remarks'}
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
  itemWrap: { paddingVertical: 4 },
  card: { borderRadius: RADII.md, borderWidth: 1 },
  cardBody: { gap: 4 },
  row: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  targetText: { fontWeight: '700', flex: 1, minWidth: 150 },
});
