import React, { useCallback, useEffect, useState } from 'react';
import { Linking, ScrollView, StyleSheet, View } from 'react-native';
import { Button, Card, HelperText, Text, TextInput, useTheme } from 'react-native-paper';
import { AppHeader } from '../../components/AppHeader';
import { SkeletonCard } from '../../components/SkeletonCard';
import { StatusBadge } from '../../components/StatusBadge';
import { adminApi, documentApi } from '../../services/api';
import { normalizeApiError } from '../../services/apiClient';
import { PALETTE } from '../../theme/theme';
import type { StudentFullBundle } from '../../types';

export const AdminStudentDetailScreen: React.FC<{ navigation: any; route: any }> = ({ navigation, route }) => {
  const theme = useTheme();
  const { studentId } = route.params;
  const [bundle, setBundle] = useState<StudentFullBundle | null>(null);
  const [loading, setLoading] = useState(true);
  const [remarks, setRemarks] = useState('');
  const [acting, setActing] = useState(false);
  const [err, setErr] = useState('');

  const load = useCallback(async () => {
    setErr('');
    try {
      const data = await adminApi.getStudentDetail(studentId);
      setBundle(data);
    } catch (e) {
      setErr(normalizeApiError(e).message);
    } finally {
      setLoading(false);
    }
  }, [studentId]);

  useEffect(() => {
    load();
  }, [load]);

  const decide = async (decision: 'approved' | 'rejected' | 'correction_required' | 'suspended') => {
    setActing(true);
    setErr('');
    try {
      await adminApi.decideStudent(studentId, decision, remarks.trim() || `Admin ${decision}`);
      await load();
      setRemarks('');
    } catch (e) {
      setErr(normalizeApiError(e).message);
    } finally {
      setActing(false);
    }
  };

  const s = bundle?.student;

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <AppHeader title="Admin Student Review" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={styles.content}>
        {loading ? (
          <SkeletonCard lines={5} />
        ) : s ? (
          <>
            <Card style={[styles.card, { backgroundColor: theme.colors.surface }]}>
              <Card.Content style={{ gap: 6 }}>
                <View style={styles.row}>
                  <Text variant="titleLarge" style={{ fontWeight: '700' }}>{s.full_name}</Text>
                  <StatusBadge status={s.application_status} />
                </View>
                <Text variant="bodySmall">{s.enrollment_number} • {s.email}</Text>
                <Text variant="bodySmall">{s.department_code} • {s.programme_code} • Year {s.current_academic_year} Sec {s.section_name}</Text>
                {s.professor_remarks ? <Text variant="bodySmall">Professor Remarks: {s.professor_remarks}</Text> : null}
              </Card.Content>
            </Card>

            <Card style={[styles.card, { backgroundColor: theme.colors.surface }]}>
              <Card.Content style={{ gap: 8 }}>
                <Text variant="titleMedium" style={{ fontWeight: '700', color: PALETTE.primary }}>
                  Documents ({bundle?.documents?.length || 0})
                </Text>
                {(bundle?.documents || []).map(doc => (
                  <View key={doc.id} style={styles.row}>
                    <Text variant="bodySmall" style={{ flex: 1 }}>{doc.document_type}: {doc.original_filename}</Text>
                    <Button
                      compact
                      mode="outlined"
                      onPress={async () => {
                        const r = await documentApi.getAccessUrl(doc.id);
                        Linking.openURL(r.access_url);
                      }}>
                      View
                    </Button>
                  </View>
                ))}
              </Card.Content>
            </Card>

            <Card style={[styles.card, { backgroundColor: theme.colors.surface }]}>
              <Card.Content style={{ gap: 10 }}>
                <Text variant="titleMedium" style={{ fontWeight: '700', color: PALETTE.primary }}>
                  Final Administrative Decision
                </Text>
                <TextInput mode="outlined" label="Administrative Remarks" value={remarks} onChangeText={setRemarks} multiline />
                {err ? <HelperText type="error">{err}</HelperText> : null}
                <View style={styles.btnRow}>
                  <Button mode="contained" buttonColor={PALETTE.success} loading={acting} onPress={() => decide('approved')} style={{ flex: 1 }}>
                    Final Approve
                  </Button>
                  <Button mode="contained" buttonColor={PALETTE.warning} loading={acting} onPress={() => decide('correction_required')} style={{ flex: 1 }}>
                    Correction
                  </Button>
                </View>
                <View style={styles.btnRow}>
                  <Button mode="outlined" textColor={PALETTE.error} loading={acting} onPress={() => decide('rejected')} style={{ flex: 1 }}>
                    Reject
                  </Button>
                  <Button mode="outlined" textColor={PALETTE.error} loading={acting} onPress={() => decide('suspended')} style={{ flex: 1 }}>
                    Suspend
                  </Button>
                </View>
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
  content: { padding: 16, paddingBottom: 32 },
  card: { borderRadius: 14, marginBottom: 12 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  btnRow: { flexDirection: 'row', gap: 10 },
});
