import React, { useCallback, useEffect, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { Button, Card, Chip, Dialog, HelperText, Portal, Text, TextInput, useTheme } from 'react-native-paper';
import { AppHeader } from '../../components/AppHeader';
import { EmptyState } from '../../components/EmptyState';
import { OptionSelector } from '../../components/OptionSelector';
import { ResponsiveContainer } from '../../components/ResponsiveLayout';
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

  // Assign scope dialog
  const [assignProf, setAssignProf] = useState<any>(null);
  const [deptCode, setDeptCode] = useState('FMPE');
  const [progCode, setProgCode] = useState('');
  const [year, setYear] = useState('1');
  const [section, setSection] = useState('A');
  const [assignDesignation, setAssignDesignation] = useState('');
  const [assignResponsibilities, setAssignResponsibilities] = useState('');

  // Create Admin account dialog
  const [createAdminOpen, setCreateAdminOpen] = useState(false);
  const [adminName, setAdminName] = useState('');
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [creatingAdmin, setCreatingAdmin] = useState(false);

  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');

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
    setErr('');
    setMsg('');
    try {
      await adminApi.decideProfessor(profId, decision, `Admin ${decision}`);
      setMsg(`Faculty status updated to ${decision}.`);
      await load();
    } catch (e) {
      setErr(normalizeApiError(e).message);
    }
  };

  const submitAssignment = async () => {
    if (!assignProf) {
      return;
    }
    setErr('');
    try {
      await adminApi.assignProfessor({
        professor_id: assignProf.id,
        department_code: deptCode,
        programme_code: progCode || undefined,
        academic_year: year ? Number(year) : undefined,
        section_name: section || undefined,
        designation: assignDesignation.trim() || undefined,
        responsibilities: assignResponsibilities.trim() || undefined,
      });
      setAssignProf(null);
      setMsg('Department, section, and responsibility assignment saved.');
      await load();
    } catch (e) {
      setErr(normalizeApiError(e).message);
    }
  };

  const submitCreateAdmin = async () => {
    setErr('');
    setMsg('');
    if (!adminName.trim() || !adminEmail.trim() || adminPassword.length < 8) {
      setErr('Full name, valid email, and password (min 8 chars) are required.');
      return;
    }
    setCreatingAdmin(true);
    try {
      await adminApi.createAdmin({
        full_name: adminName.trim(),
        email: adminEmail.trim(),
        password: adminPassword,
      });
      setCreateAdminOpen(false);
      setAdminName('');
      setAdminEmail('');
      setAdminPassword('');
      setMsg('Additional Administrator account created successfully.');
    } catch (e) {
      setErr(normalizeApiError(e).message);
    } finally {
      setCreatingAdmin(false);
    }
  };

  const deptOptions = (catalog?.departments || []).map(d => ({ label: d.name, value: d.code }));
  const progOptions = [{ label: 'All Programmes', value: '' }, ...(catalog?.programmes || []).map(p => ({ label: p.name, value: p.code }))];

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <AppHeader
        title="Faculty & Admin Management"
        onBack={navigation.canGoBack() ? () => navigation.goBack() : undefined}
        rightActionIcon="shield-account-outline"
        onRightAction={() => setCreateAdminOpen(true)}
      />
      <ResponsiveContainer size="wide" style={{ paddingBottom: 4 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
          <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant, flex: 1 }}>
            Verify faculty registrations, assign departments/sections/responsibilities, or provision additional Admins.
          </Text>
          <Button mode="contained" compact icon="plus" buttonColor={PALETTE.primary} onPress={() => setCreateAdminOpen(true)}>
            Add Admin Account
          </Button>
        </View>
        {err ? <HelperText type="error">{err}</HelperText> : null}
        {msg ? <Text style={{ color: PALETTE.success, fontWeight: '600', marginTop: 4 }}>{msg}</Text> : null}
      </ResponsiveContainer>

      {loading ? (
        <ResponsiveContainer size="wide">
          <SkeletonCard />
        </ResponsiveContainer>
      ) : (
        <FlatList
          data={profs}
          keyExtractor={p => p.id}
          contentContainerStyle={{ paddingBottom: 32 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}
          ListEmptyComponent={
            <ResponsiveContainer size="wide">
              <EmptyState
                icon="account-tie-outline"
                title="No Registered Professors"
                description="Registered faculty accounts will appear here for verification and department/section assignment."
              />
            </ResponsiveContainer>
          }
          renderItem={({ item }) => (
            <ResponsiveContainer size="wide" style={{ paddingVertical: 4 }}>
              <Card style={[styles.card, { backgroundColor: theme.colors.surface }]}>
                <Card.Content style={{ gap: 6 }}>
                  <View style={styles.row}>
                    <View style={{ flex: 1 }}>
                      <Text variant="titleMedium" style={{ fontWeight: '700' }}>{item.full_name}</Text>
                      <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
                        {item.designation} • {item.department_code} • {item.employee_id} • {item.official_email}
                      </Text>
                      {item.authorization_details ? (
                        <Text variant="labelSmall" style={{ color: theme.colors.onSurfaceVariant }}>
                          Office Order: {item.authorization_details}
                        </Text>
                      ) : null}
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
                        {a.designation ? ` (${a.designation})` : ''}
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
                            setAssignDesignation(item.designation || '');
                            setAssignResponsibilities('');
                            setAssignProf(item);
                          }}>
                          Assign Dept / Section
                        </Button>
                        <Button compact mode="text" textColor={PALETTE.error} onPress={() => decide(item.id, 'suspended')}>
                          Suspend
                        </Button>
                      </>
                    )}
                  </View>
                </Card.Content>
              </Card>
            </ResponsiveContainer>
          )}
        />
      )}

      <Portal>
        <Dialog visible={Boolean(assignProf)} onDismiss={() => setAssignProf(null)} style={{ maxWidth: 520, alignSelf: 'center', width: '92%' }}>
          <Dialog.Title>Assign Faculty Scope & Responsibilities</Dialog.Title>
          <Dialog.Content style={{ gap: 8 }}>
            <OptionSelector label="Department" value={deptCode} options={deptOptions} onSelect={setDeptCode} />
            <OptionSelector label="Programme (Optional)" value={progCode} options={progOptions} onSelect={setProgCode} />
            <TextInput mode="outlined" label="Academic Year (1-4)" value={year} onChangeText={setYear} keyboardType="numeric" />
            <TextInput mode="outlined" label="Section (e.g. A)" value={section} onChangeText={setSection} />
            <TextInput mode="outlined" label="Assigned Designation / Role" placeholder="e.g. Class Advisor" value={assignDesignation} onChangeText={setAssignDesignation} />
            <TextInput mode="outlined" label="Assigned Responsibilities" placeholder="e.g. Registration approval & semester marksheet verification" multiline value={assignResponsibilities} onChangeText={setAssignResponsibilities} />
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setAssignProf(null)}>Cancel</Button>
            <Button mode="contained" buttonColor={PALETTE.primary} onPress={submitAssignment}>Save Assignment</Button>
          </Dialog.Actions>
        </Dialog>

        <Dialog visible={createAdminOpen} onDismiss={() => setCreateAdminOpen(false)} style={{ maxWidth: 480, alignSelf: 'center', width: '92%' }}>
          <Dialog.Title>Create Additional Admin Account</Dialog.Title>
          <Dialog.Content style={{ gap: 10 }}>
            <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
              Public Admin signup is disabled. Provision an authorized administrator account directly.
            </Text>
            <TextInput mode="outlined" label="Full Name" value={adminName} onChangeText={setAdminName} />
            <TextInput mode="outlined" label="Official Email" value={adminEmail} onChangeText={setAdminEmail} autoCapitalize="none" keyboardType="email-address" />
            <TextInput mode="outlined" label="Initial Password (min 8 chars)" secureTextEntry value={adminPassword} onChangeText={setAdminPassword} />
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setCreateAdminOpen(false)}>Cancel</Button>
            <Button mode="contained" buttonColor={PALETTE.primary} loading={creatingAdmin} onPress={submitCreateAdmin}>
              Create Admin
            </Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  card: { borderRadius: 14, borderWidth: 1, borderColor: PALETTE.border },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  btnRow: { flexDirection: 'row', gap: 8, marginTop: 6 },
});
