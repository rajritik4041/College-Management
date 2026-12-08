import React, { useCallback, useEffect, useState } from 'react';
import { FlatList, Linking, RefreshControl, StyleSheet, View } from 'react-native';
import { Button, Card, Text, useTheme } from 'react-native-paper';
import { AppHeader } from '../../components/AppHeader';
import { EmptyState } from '../../components/EmptyState';
import { ResponsiveContainer } from '../../components/ResponsiveLayout';
import { SkeletonCard } from '../../components/SkeletonCard';
import { StatusBadge } from '../../components/StatusBadge';
import { documentApi } from '../../services/api';
import { normalizeApiError } from '../../services/apiClient';
import { PALETTE } from '../../theme/theme';
import type { AcademicDocument } from '../../types';

export const DocumentsScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const theme = useTheme();
  const [docs, setDocs] = useState<AcademicDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      const list = await documentApi.listMyDocuments();
      setDocs(list);
    } catch (e) {
      setError(normalizeApiError(e).message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    const unsub = navigation.addListener('focus', load);
    load();
    return unsub;
  }, [navigation, load]);

  const openDocument = async (id: string) => {
    try {
      const res = await documentApi.getAccessUrl(id);
      await Linking.openURL(res.access_url);
    } catch (e) {
      setError(normalizeApiError(e).message);
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <AppHeader
        title="Academic Document Vault"
        onBack={navigation.canGoBack() ? () => navigation.goBack() : undefined}
        rightActionIcon="upload"
        onRightAction={() => navigation.navigate('UploadDocument', {})}
      />
      {loading ? (
        <ResponsiveContainer size="medium">
          <SkeletonCard />
          <SkeletonCard />
        </ResponsiveContainer>
      ) : (
        <FlatList
          data={docs}
          keyExtractor={d => d.id}
          contentContainerStyle={styles.pad}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}
          ListHeaderComponent={
            <ResponsiveContainer size="medium" style={{ paddingVertical: 4 }}>
              <Button
                mode="contained"
                icon="cloud-upload-outline"
                buttonColor={PALETTE.primary}
                onPress={() => navigation.navigate('UploadDocument', {})}
                style={{ marginBottom: 14, borderRadius: 10 }}>
                Upload New Document
              </Button>
              {error ? <Text style={{ color: PALETTE.error, marginBottom: 8 }}>{error}</Text> : null}
            </ResponsiveContainer>
          }
          ListEmptyComponent={
            <ResponsiveContainer size="medium">
              <EmptyState
                icon="file-document-outline"
                title="No Documents Uploaded"
                description="Upload your photo, 10th/12th marksheets, semester marksheets, and other institutional certificates securely."
                actionLabel="Upload Document"
                onAction={() => navigation.navigate('UploadDocument', {})}
              />
            </ResponsiveContainer>
          }
          renderItem={({ item }) => (
            <ResponsiveContainer size="medium" style={{ paddingVertical: 4 }}>
              <Card style={[styles.card, { backgroundColor: theme.colors.surface }]}>
                <Card.Content>
                  <View style={styles.row}>
                    <View style={{ flex: 1, paddingRight: 8 }}>
                      <Text variant="titleSmall" style={{ fontWeight: '700' }}>
                        {item.document_title || item.document_type.replace(/_/g, ' ').toUpperCase()}
                      </Text>
                      {item.document_category ? (
                        <Text variant="labelSmall" style={{ color: PALETTE.accent, marginTop: 2 }}>
                          Category: {item.document_category}
                        </Text>
                      ) : null}
                    </View>
                    <StatusBadge status={item.verification_status} />
                  </View>
                  <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant, marginTop: 4 }}>
                    Type: {item.document_type.replace(/_/g, ' ')} • {item.original_filename} •{' '}
                    {(item.file_size_bytes / 1024).toFixed(1)} KB
                  </Text>
                  {item.upload_date ? (
                    <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant, marginTop: 2 }}>
                      Document Date: {item.upload_date}
                    </Text>
                  ) : null}
                  {item.document_description ? (
                    <Text variant="bodySmall" style={{ color: theme.colors.onSurface, marginTop: 4 }}>
                      {item.document_description}
                    </Text>
                  ) : null}
                  {item.verification_remarks ? (
                    <Text variant="bodySmall" style={{ color: PALETTE.warning, marginTop: 4 }}>
                      Remarks: {item.verification_remarks}
                    </Text>
                  ) : null}
                  <View style={styles.actions}>
                    <Button compact mode="outlined" icon="eye-outline" onPress={() => openDocument(item.id)}>
                      Preview (Signed Link)
                    </Button>
                    {item.verification_status !== 'approved' && (
                      <Button
                        compact
                        mode="text"
                        icon="swap-horizontal"
                        onPress={() =>
                          navigation.navigate('UploadDocument', {
                            defaultType: item.document_type,
                            replaceDocumentId: item.id,
                          })
                        }>
                        Replace
                      </Button>
                    )}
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
  pad: { paddingBottom: 32 },
  card: { borderRadius: 14, borderWidth: 1, borderColor: PALETTE.border },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  actions: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 10 },
});
