import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, Card, Text } from 'react-native-paper';
import { AppHeader } from '../../components/AppHeader';
import { ResponsiveContainer, useScrollBottomPadding } from '../../components/ResponsiveLayout';
import { StatusBadge } from '../../components/StatusBadge';
import { authApi } from '../../services/api';
import { useAuthStore } from '../../store/authStore';
import { CARD_SHADOW, RADII, useAppColors } from '../../theme/theme';

export const AccountStatusScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const colors = useAppColors();
  const bottomPadding = useScrollBottomPadding();
  const user = useAuthStore(s => s.user);
  const logout = useAuthStore(s => s.logout);
  const [statusInfo, setStatusInfo] = useState<any>(null);

  useEffect(() => {
    authApi.getStatus().then(setStatusInfo).catch(() => {});
  }, []);

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <AppHeader title="Account Status" onBack={navigation.canGoBack() ? () => navigation.goBack() : undefined} />
      <ScrollView contentContainerStyle={{ paddingBottom: bottomPadding }}>
        <ResponsiveContainer size="narrow">
          <Card style={[styles.card, CARD_SHADOW, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Card.Content style={styles.body}>
              <Text variant="titleMedium" style={[styles.name, { color: colors.textMain }]}>
                {user?.full_name}
              </Text>
              <Text variant="bodySmall" style={{ color: colors.textSecondary }}>
                {user?.email} • Role: {user?.role?.toUpperCase()}
              </Text>
              <View style={styles.row}>
                <Text variant="bodyMedium" style={[styles.rowLabel, { color: colors.textMain }]}>Account Status:</Text>
                <StatusBadge status={statusInfo?.status || user?.status || 'active'} />
              </View>
              {statusInfo?.student_status ? (
                <View style={styles.row}>
                  <Text variant="bodyMedium" style={[styles.rowLabel, { color: colors.textMain }]}>Application Workflow:</Text>
                  <StatusBadge status={statusInfo.student_status} />
                </View>
              ) : null}
              {statusInfo?.professor_approval_status ? (
                <View style={styles.row}>
                  <Text variant="bodyMedium" style={[styles.rowLabel, { color: colors.textMain }]}>Faculty Approval:</Text>
                  <StatusBadge status={statusInfo.professor_approval_status} />
                </View>
              ) : null}
              {statusInfo?.professor_remarks ? (
                <Text variant="bodySmall" style={{ color: colors.textSecondary }}>Professor Remarks: {statusInfo.professor_remarks}</Text>
              ) : null}
              {statusInfo?.admin_remarks ? (
                <Text variant="bodySmall" style={{ color: colors.textSecondary }}>Admin Remarks: {statusInfo.admin_remarks}</Text>
              ) : null}
              <Button mode="outlined" onPress={logout} style={styles.btn}>
                Sign Out
              </Button>
            </Card.Content>
          </Card>
        </ResponsiveContainer>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  card: { borderRadius: RADII.lg, borderWidth: 1 },
  body: { gap: 10 },
  name: { fontWeight: '700' },
  row: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginTop: 4 },
  rowLabel: { flexShrink: 1 },
  btn: { marginTop: 12 },
});
