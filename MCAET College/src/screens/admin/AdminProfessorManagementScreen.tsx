import React, { useCallback, useEffect, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { Button, Card, Chip, Dialog, HelperText, Portal, Text, TextInput } from 'react-native-paper';
import { AppHeader } from '../../components/AppHeader';
import { EmptyState } from '../../components/EmptyState';
import { OptionSelector } from '../../components/OptionSelector';
import { ResponsiveContainer, useScrollBottomPadding } from '../../components/ResponsiveLayout';
import { SkeletonCard } from '../../components/SkeletonCard';
import { StatusBadge } from '../../components/StatusBadge';
import { adminApi } from '../../services/api';
import { normalizeApiError } from '../../services/apiClient';
import { useAuthStore } from '../../store/authStore';
import { CARD_SHADOW, RADII, useAppColors } from '../../theme/theme';

export const AdminProfessorManagementScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const colors = useAppColors();
  const bottomPadding = useScrollBottomPadding();
  const catalog = useAuthStore(s => s.catalog);
  const [profs, setProfs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [assignProf, setAssignProf] = useState<any>(null);
  const [deptCode, setDeptCode] = useState('FMPE');
  const [progCode, setProgCode] = useState('');
  const [year, setYear] = useState('1');
  const [section, setSection] = useState('A');
  const [assignDesignation, setAssignDesignation] = useState('');
  const [assignResponsibilities, setAssignResponsibilities] = useState('');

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
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <AppHeader
        title="Faculty & Admin Management"
        onBack={navigation.canGoBack() ? () => navigation.goBack() : undefined}
        rightActionIcon="shield-account-outline"
        onRightAction={() => setCreateAdminOpen(true)}
      />
      <ResponsiveContainer size="wide" style={styles.headerBlock}>
        <View style={styles.topBar}>
          <Text variant="bodySmall" style={[styles.topHint, { color: colors.textSecondary }]}>
            Verify faculty registrations, assign departments/sections/responsibilities, or provision additional Admins.
          </Text>
          <Button mode="contained" compact icon="plus" buttonColor={colors.primary} textColor="#FFFFFF" onPress={() => setCreateAdminOpen(true)}>
            Add Admin Account
          </Button>
        </View>
        {err ? <HelperText type="error">{err}</HelperText> : null}
        {msg ? <Text style={[styles.successMsg, { color: colors.success }]}>{msg}</Text> : null}
      </ResponsiveContainer>

      {loading ? (
        <ResponsiveContainer size="wide">
          <SkeletonCard />
        </ResponsiveContainer>
      ) : (
        <FlatList
          data={profs}
          keyExtractor={p => p.id}
          contentContainerStyle={{ paddingBottom: bottomPadding }}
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
            <ResponsiveContainer size="wide" style={styles.itemWrap}>
              <Card style={[styles.card, CARD_SHADOW, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <Card.Content style={styles.cardBody}>
                  <View style={styles.row}>
                    <View style={styles.infoWrap}>
                      <Text variant="titleMedium" style={[styles.name, { color: colors.textMain }]}>{item.full_name}</Text>
                      <Text variant="bodySmall" style={{ color: colors.textSecondary }}>
                        {item.designation} • {item.department_code} • {item.employee_id} • {item.official_email}
                      </Text>
                      {item.authorization_details ? (
                        <Text variant="labelSmall" style={{ color: colors.textSecondary, marginTop: 2 }}>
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
                    {item.approval_status === 'pending' ? (
                      <>
                        <Button compact mode="contained" buttonColor={colors.success} textColor="#FFFFFF" onPress={() => decide(item.id, 'approved')}>
                          Approve
                        </Button>
                        <Button compact mode="outlined" textColor={colors.error} onPress={() => decide(item.id, 'rejected')}>
                          Reject
                        </Button>
                      </>
                    ) : null}
                    {item.approval_status === 'approved' ? (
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
                        <Button compact mode="text" textColor={colors.error} onPress={() => decide(item.id, 'suspended')}>
                          Suspend
                        </Button>
                      </>
                    ) : null}
                  </View>
                </Card.Content>
              </Card>
            </ResponsiveContainer>
          )}
        />
      )}

      <Portal>
        <Dialog visible={Boolean(assignProf)} onDismiss={() => setAssignProf(null)} style={styles.assignDialog}>
          <Dialog.Title style={{ color: colors.primary, fontWeight: '700' }}>Assign Faculty Scope &amp; Responsibilities</Dialog.Title>
          <Dialog.Content style={styles.dialogBody}>
            <OptionSelector label="Department" value={deptCode} options={deptOptions} onSelect={setDeptCode} />
            <OptionSelector label="Programme (Optional)" value={progCode} options={progOptions} onSelect={setProgCode} />
            <TextInput mode="outlined" label="Academic Year (1-4)" value={year} onChangeText={setYear} keyboardType="numeric" />
            <TextInput mode="outlined" label="Section (e.g. A)" value={section} onChangeText={setSection} />
            <TextInput mode="outlined" label="Assigned Designation / Role" placeholder="e.g. Class Advisor" value={assignDesignation} onChangeText={setAssignDesignation} />
            <TextInput mode="outlined" label="Assigned Responsibilities" placeholder="e.g. Registration approval & semester marksheet verification" multiline value={assignResponsibilities} onChangeText={setAssignResponsibilities} />
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setAssignProf(null)}>Cancel</Button>
            <Button mode="contained" buttonColor={colors.primary} textColor="#FFFFFF" onPress={submitAssignment}>Save Assignment</Button>
          </Dialog.Actions>
        </Dialog>

        <Dialog visible={createAdminOpen} onDismiss={() => setCreateAdminOpen(false)} style={styles.adminDialog}>
          <Dialog.Title style={{ color: colors.primary, fontWeight: '700' }}>Create Additional Admin Account</Dialog.Title>
          <Dialog.Content style={styles.dialogBody}>
            <Text variant="bodySmall" style={{ color: colors.textSecondary }}>
              Public Admin signup is disabled. Provision an authorized administrator account directly.
            </Text>
            <TextInput mode="outlined" label="Full Name" value={adminName} onChangeText={setAdminName} />
            <TextInput mode="outlined" label="Official Email" value={adminEmail} onChangeText={setAdminEmail} autoCapitalize="none" keyboardType="email-address" />
            <TextInput mode="outlined" label="Initial Password (min 8 chars)" secureTextEntry value={adminPassword} onChangeText={setAdminPassword} />
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setCreateAdminOpen(false)}>Cancel</Button>
            <Button mode="contained" buttonColor={colors.primary} textColor="#FFFFFF" loading={creatingAdmin} onPress={submitCreateAdmin}>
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
  headerBlock: { paddingBottom: 4 },
  topBar: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  topHint: { flex: 1, minWidth: 200 },
  successMsg: { fontWeight: '600', marginTop: 4 },
  itemWrap: { paddingVertical: 4 },
  card: { borderRadius: RADII.lg, borderWidth: 1 },
  cardBody: { gap: 6 },
  row: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 },
  infoWrap: { flex: 1, minWidth: 180 },
  name: { fontWeight: '700' },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  btnRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  assignDialog: { maxWidth: 520, alignSelf: 'center', width: '92%' },
  adminDialog: { maxWidth: 480, alignSelf: 'center', width: '92%' },
  dialogBody: { gap: 8 },
});
