import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Card, Divider, Text, useTheme } from 'react-native-paper';
import { AppHeader } from '../../components/AppHeader';
import { SkeletonCard } from '../../components/SkeletonCard';
import { StatusBadge } from '../../components/StatusBadge';
import { studentApi } from '../../services/api';
import { PALETTE } from '../../theme/theme';
import type { StudentFullBundle } from '../../types';

export const VerificationStatusScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const theme = useTheme();
  const [bundle, setBundle] = useState<StudentFullBundle | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    studentApi
      .getMyRecord()
      .then(setBundle)
      .finally(() => setLoading(false));
  }, []);

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <AppHeader title="Verification Status" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={styles.content}>
        {loading ? (
          <SkeletonCard lines={4} />
        ) : bundle ? (
          <>
            <Card style={[styles.card, { backgroundColor: theme.colors.surface }]}>
              <Card.Content style={{ gap: 8 }}>
                <Text variant="titleMedium" style={{ fontWeight: '700', color: PALETTE.primary }}>
                  Application Stage
                </Text>
                <StatusBadge status={bundle.student.application_status} />
                <Divider />
                {Object.entries(bundle.student.verification_summary || {}).map(([k, v]) => (
                  <View key={k} style={styles.row}>
                    <Text variant="bodyMedium">{k.replace(/_/g, ' ').toUpperCase()}</Text>
                    <StatusBadge status={String(v)} />
                  </View>
                ))}
              </Card.Content>
            </Card>

            <Card style={[styles.card, { backgroundColor: theme.colors.surface }]}>
              <Card.Content style={{ gap: 8 }}>
                <Text variant="titleMedium" style={{ fontWeight: '700', color: PALETTE.primary }}>
                  Approval History
                </Text>
                {(bundle.approval_history || []).map((h, i) => (
                  <View key={i} style={styles.historyItem}>
                    <Text variant="labelLarge">
                      {h.from_status} → {h.to_status}
                    </Text>
                    <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
                      By {h.actor_role} • {h.remarks}
                    </Text>
                  </View>
                ))}
              </Card.Content>
            </Card>
          </>
        ) : null}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: 16 },
  card: { borderRadius: 14, marginBottom: 14 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  historyItem: { paddingVertical: 6, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#CBD5E1' },
});
