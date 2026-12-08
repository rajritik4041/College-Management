import React, { useCallback, useEffect, useState } from 'react';
import { FlatList, Linking, RefreshControl, StyleSheet, View } from 'react-native';
import { Button, Card, Chip, HelperText, Searchbar, Text, TextInput, useTheme } from 'react-native-paper';
import { AppHeader } from '../../components/AppHeader';
import { EmptyState } from '../../components/EmptyState';
import { ResponsiveContainer } from '../../components/ResponsiveLayout';
import { SkeletonCard } from '../../components/SkeletonCard';
import { StatusBadge } from '../../components/StatusBadge';
import { adminApi, documentApi } from '../../services/api';
import { normalizeApiError } from '../../services/apiClient';
import { PALETTE } from '../../theme/theme';
import type { AcademicDocument } from '../../types';

export const AdminDocumentsScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const theme = useTheme();
  const [docs, setDocs] = useState<AcademicDocument[]>([]);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [remarksMap, setRemarksMap] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');

  const load = useCallback(async () => {
    setErr('');
    try {
      const res = await adminApi.listDocuments({
        search: search.trim() || undefined,
        document_type: typeFilter || undefined,
        verification_status: statusFilter || undefined,
        page: 1,
        page_size: 50,
      });
      setDocs(res.items || []);
    } catch (e) {
      setErr(normalizeApiError(e).message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [search, typeFilter, statusFilter]);

  useEffect(() => {
    const unsub = navigation.addListener('focus', load);
    load();
    return unsub;
  }, [navigation, load]);

  const openDocument = async (id: string) => {
    try {
      const r = await documentApi.getAccessUrl(id);
      await Linking.openURL(r.access_url);
    } catch (e) {
      setErr(normalizeApiError(e).message);
    }
  };

  const handleVerify = async (docId: string, decision: 'approved' | 'rejected' | 'correction_required') => {
    setErr('');
    setMsg('');
    try {
      await adminApi.verifyDocument(docId, decision, remarksMap[docId] || `Admin ${decision}`);
      setMsg(`Document marked ${decision}.`);
      await load();
    } catch (e) {
      setErr(normalizeApiError(e).message);
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <AppHeader title="Student Document Vault (Admin)" onBack={() => navigation.goBack()} />
      <ResponsiveContainer size="wide" style={{ paddingBottom: 4 }}>
        <Searchbar
          placeholder="Search filename, title, category, or student..."
          value={search}
          onChangeText={setSearch}
          onSubmitEditing={load}
          style={{ marginBottom: 8 }}
        />
        <View style={styles.chipRow}>
          {[
            { label: 'All Types', val: '' },
            { label: 'Semester Marksheet', val: 'semester_marksheet' },
            { label: 'Other Institutional', val: 'other' },
            { label: '10th', val: 'tenth_marksheet' },
            { label: '12th', val: 'twelfth_marksheet' },
            { label: 'Photo', val: 'profile_photo' },
          ].map(opt => (
            <Chip key={opt.label} selected={typeFilter === opt.val} onPress={() => setTypeFilter(opt.val)}>
              {opt.label}
            </Chip>
          ))}
        </View>
        <View style={[styles.chipRow, { marginTop: 6 }]}>
          {[
            { label: 'All Statuses', val: '' },
            { label: 'Pending', val: 'pending' },
            { label: 'Approved', val: 'approved' },
            { label: 'Correction Req', val: 'correction_required' },
            { label: 'Rejected', val: 'rejected' },
          ].map(opt => (
            <Chip key={opt.label} selected={statusFilter === opt.val} onPress={() => setStatusFilter(opt.val)}>
              {opt.label}
            </Chip>
          ))}
        </View>
        {err ? <HelperText type="error">{err}</HelperText> : null}
        {msg ? <Text style={{ color: PALETTE.success, fontWeight: '600', marginTop: 4 }}>{msg}</Text> : null}
      </ResponsiveContainer>

      {loading ? (
        <ResponsiveContainer size="wide">
          <SkeletonCard />
          <SkeletonCard />
        </ResponsiveContainer>
      ) : (
        <FlatList
          data={docs}
          keyExtractor={d => d.id}
          contentContainerStyle={{ paddingBottom: 32 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}
          ListEmptyComponent={
            <ResponsiveContainer size="wide">
              <EmptyState icon="folder-search-outline" title="No Documents Match Filters" description="Adjust search or document type/status filters." />
            </ResponsiveContainer>
          }
          renderItem={({ item }) => (
            <ResponsiveContainer size="wide" style={{ paddingVertical: 4 }}>
              <Card style={[styles.card, { backgroundColor: theme.colors.surface }]}>
                <Card.Content style={{ gap: 6 }}>
                  <View style={styles.row}>
                    <View style={{ flex: 1 }}>
                      <Text variant="titleSmall" style={{ fontWeight: '700' }}>
                        {item.document_title || item.document_type.replace(/_/g, ' ').toUpperCase()}
                      </Text>
                      <Text variant="bodySmall" style={{ color: PALETTE.primary }}>
                        Student: {item.student_name || 'Student'} ({item.enrollment_number || '-'}) • {item.department_code || '-'}
                      </Text>
                      <Text variant="labelSmall" style={{ color: theme.colors.onSurfaceVariant }}>
                        Type: {item.document_type} {item.document_category ? `• ${item.document_category}` : ''} • {item.original_filename} ({(item.file_size_bytes / 1024).toFixed(1)} KB)
                      </Text>
                      {item.document_description ? (
                        <Text variant="bodySmall">{item.document_description}</Text>
                      ) : null}
                    </View>
                    <StatusBadge status={item.verification_status} />
                  </View>

                  <TextInput
                    mode="outlined"
                    dense
                    label="Verification Remarks (Optional)"
                    value={remarksMap[item.id] || ''}
                    onChangeText={v => setRemarksMap(prev => ({ ...prev, [item.id]: v }))}
                  />

                  <View style={styles.actions}>
                    <Button compact mode="outlined" icon="eye-outline" onPress={() => openDocument(item.id)}>
                      View / Download
                    </Button>
                    <Button compact mode="contained" buttonColor={PALETTE.success} onPress={() => handleVerify(item.id, 'approved')}>
                      Approve
                    </Button>
                    <Button compact mode="contained" buttonColor={PALETTE.warning} onPress={() => handleVerify(item.id, 'correction_required')}>
                      Correction
                    </Button>
                    <Button compact mode="outlined" textColor={PALETTE.error} onPress={() => handleVerify(item.id, 'rejected')}>
                      Reject
                    </Button>
                  </View>
                </Card.Content>
              </Card>
            </ResponsiveContainer>
          )}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  card: { borderRadius: 12, borderWidth: 1, borderColor: PALETTE.border },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
});
