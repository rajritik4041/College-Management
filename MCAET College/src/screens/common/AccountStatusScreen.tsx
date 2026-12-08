import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, Card, Text, useTheme } from 'react-native-paper';
import { AppHeader } from '../../components/AppHeader';
import { StatusBadge } from '../../components/StatusBadge';
import { authApi } from '../../services/api';
import { useAuthStore } from '../../store/authStore';

export const AccountStatusScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const theme = useTheme();
  const user = useAuthStore(s => s.user);
  const logout = useAuthStore(s => s.logout);
  const [statusInfo, setStatusInfo] = useState<any>(null);

  useEffect(() => {
    authApi.getStatus().then(setStatusInfo).catch(() => {});
  }, []);

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <AppHeader title="Account Status" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={styles.content}>
        <Card style={[styles.card, { backgroundColor: theme.colors.surface }]}>
          <Card.Content style={styles.body}>
            <Text variant="titleMedium" style={{ fontWeight: '700' }}>
              {user?.full_name}
            </Text>
            <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
              {user?.email} • Role: {user?.role?.toUpperCase()}
            </Text>
            <View style={styles.row}>
              <Text variant="bodyMedium">Account Status:</Text>
              <StatusBadge status={statusInfo?.status || user?.status || 'active'} />
            </View>
            {statusInfo?.student_status && (
              <View style={styles.row}>
                <Text variant="bodyMedium">Application Workflow:</Text>
                <StatusBadge status={statusInfo.student_status} />
              </View>
            )}
            {statusInfo?.professor_approval_status && (
              <View style={styles.row}>
                <Text variant="bodyMedium">Faculty Approval:</Text>
                <StatusBadge status={statusInfo.professor_approval_status} />
              </View>
            )}
            {statusInfo?.professor_remarks && (
              <Text variant="bodySmall">Professor Remarks: {statusInfo.professor_remarks}</Text>
            )}
            {statusInfo?.admin_remarks && (
              <Text variant="bodySmall">Admin Remarks: {statusInfo.admin_remarks}</Text>
            )}
            <Button mode="outlined" onPress={logout} style={{ marginTop: 12 }}>
              Sign Out
            </Button>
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
  body: { gap: 10 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 },
});
