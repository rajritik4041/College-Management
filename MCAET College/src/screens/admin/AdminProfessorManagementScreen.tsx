import React, { useCallback, useEffect, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { Button, Card, Chip, Dialog, HelperText, Portal, Text, TextInput, useTheme } from 'react-native-paper';
import { AppHeader } from '../../components/AppHeader';
import { EmptyState } from '../../components/EmptyState';
import { OptionSelector } from '../../components/OptionSelector';
import { SkeletonCard } from '../../components/SkeletonCard';
import { StatusBadge } from '../../components/StatusBadge';
import { adminApi } from '../../services/api';
import { normalizeApiError } from '../../services/apiClient';
import { useAuthStore } from '../../store/authStore';
import { PALETTE } from '../../theme/theme';

export const AdminProfessorManagementScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const theme = useTheme();
  const catalog = useAuthStore(s => s.catalog);
  const [profs, setProfs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [assignProf, setAssignProf] = useState<any>(null);
  const [deptCode, setDeptCode] = useState('FMPE');
  const [progCode, setProgCode] = useState('');
  const [year, setYear] = useState('1');
  const [section, setSection] = useState('A');
  const [err, setErr] = useState('');

  const load = useCallback(async () => {
    setErr('');
    try {
      const list = await adminApi.listProfessors();
      setProfs(list);
    } catch (e) {
      setErr(normalizeApiError(e).message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const decide = async (profId: string, decision: 'approved' | 'rejected' | 'suspended') => {
    try {
      await adminApi.decideProfessor(profId, decision, `Admin ${decision}`);
      await load();
    } catch (e) {
      setErr(normalizeApiError(e).message);
    }
  };

  const submitAssignment = async () => {
    if (!assignProf) {
      return;
    }
    try {
      await adminApi.assignProfessor({
        professor_id: assignProf.id,
        department_code: deptCode,
        programme_code: progCode || undefined,
        academic_year: year ? Number(year) : undefined,
        section_name: section || undefined,
      });
      setAssignProf(null);
      await load();
    } catch (e) {
      setErr(normalizeApiError(e).message);
    }
  };

  const deptOptions = (catalog?.departments || []).map(d => ({ label: d.name, value: d.code }));
  const progOptions = [{ label: 'All Programmes', value: '' }, ...(catalog?.programmes || []).map(p => ({ label: p.name, value: p.code }))];

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <AppHeader title="Professor Management" onBack={navigation.canGoBack() ? () => navigation.goBack() : undefined} />
      {err ? <HelperText type="error">{err}</HelperText> : null}
      {loading ? (
        <View style={styles.pad}>
          <SkeletonCard />
        </View>
      ) : (
        <FlatList
          data={profs}
          keyExtractor={p => p.id}
          contentContainerStyle={styles.pad}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}
          ListEmptyComponent={
            <EmptyState icon="account-tie-outline" title="No Registered Professors" description="Registered faculty accounts will appear here for verification and department/section assignment." />
          }
          renderItem={({ item }) => (
            <Card style={[styles.card, { backgroundColor: theme.colors.surface }]}>
              <Card.Content style={{ gap: 6 }}>
                <View style={styles.row}>
                  <View style={{ flex: 1 }}>
                    <Text variant="titleMedium" style={{ fontWeight: '700' }}>{item.full_name}</Text>
                    <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
                      {item.designation} • {item.department_code} • {item.employee_id}
                    </Text>
                  </View>
                  <StatusBadge status={item.approval_status} />
                </View>

                <View style={styles.chipWrap}>
                  {(item.assignments || []).map((a: any) => (
                    <Chip
                      key={a.id}
                      onClose={async () => {
                        await adminApi.removeAssignment(a.id);
                        load();
                      }}>
                      {a.department_code} / {a.programme_code || '*'} / Y{a.academic_year || '*'} / {a.section_name || '*'}
                    </Chip>
                  ))}
                </View>

                <View style={styles.btnRow}>
                  {item.approval_status === 'pending' && (
                    <>
                      <Button compact mode="contained" buttonColor={PALETTE.success} onPress={() => decide(item.id, 'approved')}>
                        Approve
                      </Button>
                      <Button compact mode="outlined" textColor={PALETTE.error} onPress={() => decide(item.id, 'rejected')}>
                        Reject
                      </Button>
                    </>
                  )}
                  {item.approval_status === 'approved' && (
                    <>
                      <Button
                        compact
                        mode="contained-tonal"
                        onPress={() => {
                          setDeptCode(item.department_code);
                          setAssignProf(item);
                        }}>
                        Assign Scope
                      </Button>
                      <Button compact mode="text" textColor={PALETTE.error} onPress={() => decide(item.id, 'suspended')}>
                        Suspend
                      </Button>
                    </>
                  )}
                </View>
              </Card.Content>
            </Card>
          )}
        />
      )}

      <Portal>
        <Dialog visible={Boolean(assignProf)} onDismiss={() => setAssignProf(null)}>
          <Dialog.Title>Assign Professor Scope</Dialog.Title>
          <Dialog.Content>
            <OptionSelector label="Department" value={deptCode} options={deptOptions} onSelect={setDeptCode} />
            <OptionSelector label="Programme (Optional)" value={progCode} options={progOptions} onSelect={setProgCode} />
            <TextInput mode="outlined" label="Academic Year (1-4)" value={year} onChangeText={setYear} keyboardType="numeric" style={{ marginBottom: 8 }} />
            <TextInput mode="outlined" label="Section (e.g. A)" value={section} onChangeText={setSection} />
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setAssignProf(null)}>Cancel</Button>
            <Button onPress={submitAssignment}>Assign</Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  pad: { padding: 16 },
  card: { borderRadius: 14, marginBottom: 12 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  btnRow: { flexDirection: 'row', gap: 8, marginTop: 6 },
});
