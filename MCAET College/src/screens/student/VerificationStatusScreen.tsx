import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Card, Divider, Text } from 'react-native-paper';
import { AppHeader } from '../../components/AppHeader';
import { EmptyState } from '../../components/EmptyState';
import { ResponsiveContainer, useScrollBottomPadding } from '../../components/ResponsiveLayout';
import { SkeletonCard } from '../../components/SkeletonCard';
import { StatusBadge } from '../../components/StatusBadge';
import { studentApi } from '../../services/api';
import { normalizeApiError } from '../../services/apiClient';
import { CARD_SHADOW, RADII, useAppColors } from '../../theme/theme';
import type { StudentFullBundle } from '../../types';

export const VerificationStatusScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const colors = useAppColors();
  const bottomPadding = useScrollBottomPadding();
  const [bundle, setBundle] = useState<StudentFullBundle | null>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');

  const load = () => {
    setLoading(true);
    setErr('');
    studentApi
      .getMyRecord()
      .then(setBundle)
      .catch(e => setErr(normalizeApiError(e).message))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <AppHeader title="Verification Status" onBack={navigation.canGoBack() ? () => navigation.goBack() : undefined} />
      <ScrollView contentContainerStyle={{ paddingBottom: bottomPadding }}>
        <ResponsiveContainer size="medium">
          {loading ? (
            <SkeletonCard lines={4} />
          ) : err && !bundle ? (
            <EmptyState icon="wifi-off" title="Unable to Load Status" description={err} actionLabel="Retry" onAction={load} />
          ) : bundle ? (
            <>
              <Card style={[styles.card, CARD_SHADOW, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <Card.Content style={styles.cardBody}>
                  <Text variant="titleMedium" style={[styles.title, { color: colors.primary }]}>
                    Application Stage
                  </Text>
                  <StatusBadge status={bundle.student.application_status} />
                  <Divider style={styles.divider} />
                  {Object.entries(bundle.student.verification_summary || {}).map(([k, v]) => (
                    <View key={k} style={styles.row}>
                      <Text variant="bodyMedium" style={[styles.keyLabel, { color: colors.textMain }]}>{k.replace(/_/g, ' ').toUpperCase()}</Text>
                      <StatusBadge status={String(v)} />
                    </View>
                  ))}
                </Card.Content>
              </Card>

              <Card style={[styles.card, CARD_SHADOW, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <Card.Content style={styles.cardBody}>
                  <Text variant="titleMedium" style={[styles.title, { color: colors.primary }]}>
                    Approval History
                  </Text>
                  {(bundle.approval_history || []).length === 0 ? (
                    <Text variant="bodySmall" style={{ color: colors.textSecondary }}>
                      No approval history entries yet.
                    </Text>
                  ) : (
                    (bundle.approval_history || []).map((h, i) => (
                      <View key={i} style={[styles.historyItem, { borderBottomColor: colors.border }]}>
                        <Text variant="labelLarge" style={{ color: colors.textMain }}>
                          {h.from_status} → {h.to_status}
                        </Text>
                        <Text variant="bodySmall" style={{ color: colors.textSecondary }}>
                          By {h.actor_role} • {h.remarks}
                        </Text>
                      </View>
                    ))
                  )}
                </Card.Content>
              </Card>
            </>
          ) : null}
        </ResponsiveContainer>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  card: { borderRadius: RADII.lg, marginBottom: 14, borderWidth: 1 },
  cardBody: { gap: 8 },
  title: { fontWeight: '700' },
  divider: { marginVertical: 2 },
  row: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  keyLabel: { flex: 1, minWidth: 140 },
  historyItem: { paddingVertical: 6, borderBottomWidth: StyleSheet.hairlineWidth },
});
