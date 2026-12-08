import React, { useState } from 'react';
import { ScrollView, Share, StyleSheet, View } from 'react-native';
import { Button, Card, Text, useTheme } from 'react-native-paper';
import { AppHeader } from '../../components/AppHeader';
import { OptionSelector } from '../../components/OptionSelector';
import { adminApi } from '../../services/api';
import { useAuthStore } from '../../store/authStore';
import { PALETTE } from '../../theme/theme';

export const AdminReportsScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const theme = useTheme();
  const catalog = useAuthStore(s => s.catalog);
  const [dept, setDept] = useState('');
  const [preview, setPreview] = useState('');
  const [loading, setLoading] = useState(false);

  const exportCsv = async () => {
    setLoading(true);
    try {
      const csvText = await adminApi.exportStudentsReport('csv', dept ? { department_code: dept } : undefined);
      setPreview(String(csvText));
    } finally {
      setLoading(false);
    }
  };

  const deptOptions = [{ label: 'All Departments', value: '' }, ...(catalog?.departments || []).map(d => ({ label: d.name, value: d.code }))];

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <AppHeader title="Authorized Reports" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={styles.content}>
        <Card style={[styles.card, { backgroundColor: theme.colors.surface }]}>
          <Card.Content style={{ gap: 10 }}>
            <Text variant="titleMedium" style={{ fontWeight: '700', color: PALETTE.primary }}>
              Export Student Academic Report (CSV)
            </Text>
            <OptionSelector label="Filter by Department" value={dept} options={deptOptions} onSelect={setDept} />
            <Button mode="contained" buttonColor={PALETTE.primary} loading={loading} onPress={exportCsv}>
              Generate CSV Report
            </Button>
            {preview ? (
              <>
                <Button mode="outlined" icon="share-variant" onPress={() => Share.share({ message: preview, title: 'MCAET Student Report CSV' })}>
                  Share / Export CSV
                </Button>
                <Text variant="bodySmall" style={{ fontFamily: 'monospace' }}>
                  {preview.slice(0, 1200)}
                </Text>
              </>
            ) : null}
          </Card.Content>
        </Card>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: 16 },
  card: { borderRadius: 14 },
});
