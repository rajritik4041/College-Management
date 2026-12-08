import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { pick, types } from '@react-native-documents/picker';
import { launchImageLibrary } from 'react-native-image-picker';
import { Button, Card, HelperText, ProgressBar, Text, useTheme } from 'react-native-paper';
import { AppHeader } from '../../components/AppHeader';
import { OptionSelector } from '../../components/OptionSelector';
import { documentApi } from '../../services/api';
import { normalizeApiError } from '../../services/apiClient';
import { PALETTE } from '../../theme/theme';

const DOC_TYPES = [
  { label: 'Profile Photograph (JPG/PNG)', value: 'profile_photo' },
  { label: 'Class 10th Marksheet', value: 'tenth_marksheet' },
  { label: 'Class 12th Marksheet', value: 'twelfth_marksheet' },
  { label: 'Previous Qualification Certificate', value: 'previous_qualification_certificate' },
  { label: 'Semester Marksheet', value: 'semester_marksheet' },
  { label: 'Admission Document', value: 'admission_document' },
  { label: 'PhD Research Certificate', value: 'phd_certificate' },
  { label: 'Other Institutional Document', value: 'other' },
];

export const UploadDocumentScreen: React.FC<{ navigation: any; route: any }> = ({ navigation, route }) => {
  const theme = useTheme();
  const [docType, setDocType] = useState<string>(route.params?.defaultType || 'tenth_marksheet');
  const [selectedFile, setSelectedFile] = useState<{ uri: string; name: string; type: string } | null>(null);
  const [progress, setProgress] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [err, setErr] = useState('');

  const pickImage = async () => {
    setErr('');
    const res = await launchImageLibrary({ mediaType: 'photo', selectionLimit: 1 });
    const asset = res.assets?.[0];
    if (asset?.uri) {
      setSelectedFile({
        uri: asset.uri,
        name: asset.fileName || 'photo.jpg',
        type: asset.type || 'image/jpeg',
      });
    }
  };

  const pickDocument = async () => {
    setErr('');
    try {
      const [file] = await pick({ type: [types.pdf, types.images] });
      if (file?.uri) {
        setSelectedFile({
          uri: file.uri,
          name: file.name || 'document.pdf',
          type: file.type || 'application/pdf',
        });
      }
    } catch (e: any) {
      if (e?.code !== 'OPERATION_CANCELED') {
        setErr('Unable to pick document');
      }
    }
  };

  const uploadNow = async () => {
    if (!selectedFile) {
      setErr('Select a PDF, JPG, or PNG file first');
      return;
    }
    setUploading(true);
    setProgress(0);
    setErr('');
    try {
      await documentApi.uploadDocument(
        docType,
        selectedFile,
        pct => setProgress(pct / 100),
        route.params?.replaceDocumentId,
      );
      navigation.goBack();
    } catch (e) {
      setErr(normalizeApiError(e).message);
    } finally {
      setUploading(false);
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <AppHeader title="Upload Academic Document" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={styles.content}>
        <Card style={[styles.card, { backgroundColor: theme.colors.surface }]}>
          <Card.Content style={{ gap: 12 }}>
            <OptionSelector label="Document Type" value={docType} options={DOC_TYPES} onSelect={setDocType} />
            <View style={styles.row}>
              <Button mode="outlined" icon="image-outline" onPress={pickImage} style={{ flex: 1 }}>
                Pick Photo
              </Button>
              <Button mode="outlined" icon="file-pdf-box" onPress={pickDocument} style={{ flex: 1 }}>
                Pick PDF / File
              </Button>
            </View>
            {selectedFile && (
              <Text variant="bodyMedium" style={{ fontWeight: '600' }}>
                Selected: {selectedFile.name} ({selectedFile.type})
              </Text>
            )}
            {uploading && (
              <View>
                <ProgressBar progress={progress} color={PALETTE.accent} style={{ height: 8, borderRadius: 4 }} />
                <Text variant="labelSmall" style={{ marginTop: 4 }}>
                  Uploading... {Math.round(progress * 100)}%
                </Text>
              </View>
            )}
            {err ? <HelperText type="error">{err}</HelperText> : null}
            <Button mode="contained" buttonColor={PALETTE.primary} loading={uploading} disabled={uploading} onPress={uploadNow}>
              Upload Securely to Vault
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
  row: { flexDirection: 'row', gap: 10 },
});
