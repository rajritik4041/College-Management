import React, { useEffect, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { Card, Text, useTheme } from 'react-native-paper';
import { AppHeader } from '../../components/AppHeader';
import { EmptyState } from '../../components/EmptyState';
import { SkeletonCard } from '../../components/SkeletonCard';
import { StatusBadge } from '../../components/StatusBadge';
import { professorApi } from '../../services/api';

export const VerificationHistoryScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const theme = useTheme();
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    professorApi
      .getVerificationHistory()
      .then(setItems)
      .finally(() => setLoading(false));
  }, []);

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <AppHeader title="Verification History" onBack={() => navigation.goBack()} />
      {loading ? (
        <View style={styles.pad}>
          <SkeletonCard />
        </View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={i => i.id}
          contentContainerStyle={styles.pad}
          ListEmptyComponent={
            <EmptyState icon="history" title="No Verification History" description="Your student and semester verification decisions will appear here." />
          }
          renderItem={({ item }) => (
            <Card style={[styles.card, { backgroundColor: theme.colors.surface }]}>
              <Card.Content>
                <View style={styles.row}>
                  <Text variant="titleSmall" style={{ fontWeight: '700' }}>
                    {String(item.target_type).toUpperCase()}
                  </Text>
                  <StatusBadge status={item.decision} />
                </View>
                <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant, marginTop: 4 }}>
                  {item.remarks || 'No remarks'}
                </Text>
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
