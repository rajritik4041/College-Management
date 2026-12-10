import React, { useCallback, useEffect, useState } from 'react';
import { FlatList, Linking, RefreshControl, StyleSheet, View } from 'react-native';
import { Button, Card, Chip, HelperText, Searchbar, Text, TextInput } from 'react-native-paper';
import { AppHeader } from '../../components/AppHeader';
import { EmptyState } from '../../components/EmptyState';
import { ResponsiveContainer, useScrollBottomPadding } from '../../components/ResponsiveLayout';
import { SkeletonCard } from '../../components/SkeletonCard';
import { StatusBadge } from '../../components/StatusBadge';
import { adminApi, documentApi } from '../../services/api';
import { normalizeApiError } from '../../services/apiClient';
import { CARD_SHADOW, RADII, useAppColors } from '../../theme/theme';
import type { AcademicDocument } from '../../types';

export const AdminDocumentsScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const colors = useAppColors();
  const bottomPadding = useScrollBottomPadding();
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
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <AppHeader title="Student Document Vault (Admin)" onBack={() => navigation.goBack()} />
      <ResponsiveContainer size="wide" style={styles.headerBlock}>
        <Searchbar
          placeholder="Search filename, title, category, or student..."
          value={search}
          onChangeText={setSearch}
          onSubmitEditing={load}
          style={styles.search}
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
        <View style={[styles.chipRow, styles.statusChips]}>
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
        {msg ? <Text style={[styles.successMsg, { color: colors.success }]}>{msg}</Text> : null}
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
          contentContainerStyle={{ paddingBottom: bottomPadding }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}
          ListEmptyComponent={
            <ResponsiveContainer size="wide">
              <EmptyState icon="folder-search-outline" title="No Documents Match Filters" description="Adjust search or document type/status filters." />
            </ResponsiveContainer>
          }
          renderItem={({ item }) => (
            <ResponsiveContainer size="wide" style={styles.itemWrap}>
              <Card style={[styles.card, CARD_SHADOW, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <Card.Content style={styles.cardBody}>
                  <View style={styles.row}>
                    <View style={styles.infoWrap}>
                      <Text variant="titleSmall" style={[styles.docTitle, { color: colors.textMain }]}>
                        {item.document_title || item.document_type.replace(/_/g, ' ').toUpperCase()}
                      </Text>
                      <Text variant="bodySmall" style={{ color: colors.primary }}>
                        Student: {item.student_name || 'Student'} ({item.enrollment_number || '-'}) • {item.department_code || '-'}
                      </Text>
                      <Text variant="labelSmall" style={{ color: colors.textSecondary }}>
                        Type: {item.document_type} {item.document_category ? `• ${item.document_category}` : ''} • {item.original_filename} ({(item.file_size_bytes / 1024).toFixed(1)} KB)
                      </Text>
                      {item.document_description ? (
                        <Text variant="bodySmall" style={{ color: colors.textMain }}>{item.document_description}</Text>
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
                    <Button compact mode="contained" buttonColor={colors.success} textColor="#FFFFFF" onPress={() => handleVerify(item.id, 'approved')}>
                      Approve
                    </Button>
                    <Button compact mode="contained" buttonColor={colors.warning} textColor="#FFFFFF" onPress={() => handleVerify(item.id, 'correction_required')}>
                      Correction
                    </Button>
                    <Button compact mode="outlined" textColor={colors.error} onPress={() => handleVerify(item.id, 'rejected')}>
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
  headerBlock: { paddingBottom: 4 },
  search: { marginBottom: 8 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  statusChips: { marginTop: 6 },
  successMsg: { fontWeight: '600', marginTop: 4 },
  itemWrap: { paddingVertical: 4 },
  card: { borderRadius: RADII.md, borderWidth: 1 },
  cardBody: { gap: 8 },
  row: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 },
  infoWrap: { flex: 1, minWidth: 180 },
  docTitle: { fontWeight: '700' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 2 },
});
