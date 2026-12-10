import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, Chip, HelperText, ProgressBar, Text, TextInput } from 'react-native-paper';
import { AppHeader } from '../../components/AppHeader';
import { OptionSelector } from '../../components/OptionSelector';
import {
  FormSectionCard,
  ResponsiveContainer,
  ResponsiveGrid,
  useScrollBottomPadding,
} from '../../components/ResponsiveLayout';
import { documentApi } from '../../services/api';
import { normalizeApiError } from '../../services/apiClient';
import { useAppColors } from '../../theme/theme';
import { pickDocumentFile, pickPhotoFile, PickedFile } from '../../utils/filePicker';

const DOC_TYPES = [
  { label: 'Profile Photograph (JPG/PNG)', value: 'profile_photo' },
  { label: 'Class 10th Marksheet', value: 'tenth_marksheet' },
  { label: 'Class 12th Marksheet', value: 'twelfth_marksheet' },
  { label: 'Previous Qualification Certificate', value: 'previous_qualification_certificate' },
  { label: 'Semester Marksheet', value: 'semester_marksheet' },
  { label: 'Admission Document', value: 'admission_document' },
  { label: 'PhD Research Certificate', value: 'phd_certificate' },
  { label: 'Placement / Internship Resume', value: 'placement_resume' },
  { label: 'Scholarship Supporting Document', value: 'scholarship_doc' },
  { label: 'Examination Supporting Document', value: 'exam_doc' },
  { label: 'Grievance Evidence Document', value: 'grievance_doc' },
  { label: 'Other Institutional Document', value: 'other' },
];

const OTHER_CATEGORY_PRESETS = [
  'Income Certificate',
  'Caste Certificate',
  'Domicile Certificate',
  'Transfer Certificate',
  'Character Certificate',
  'Migration Certificate',
  'Gap Certificate',
];

export const UploadDocumentScreen: React.FC<{ navigation: any; route: any }> = ({ navigation, route }) => {
  const colors = useAppColors();
  const bottomPadding = useScrollBottomPadding();
  const [docType, setDocType] = useState<string>(route.params?.defaultType || 'tenth_marksheet');
  const [documentTitle, setDocumentTitle] = useState('');
  const [documentCategory, setDocumentCategory] = useState('');
  const [documentDescription, setDocumentDescription] = useState('');
  const [uploadDate, setUploadDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [selectedFile, setSelectedFile] = useState<PickedFile | null>(null);
  const [progress, setProgress] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [err, setErr] = useState('');

  const pickImage = async () => {
    setErr('');
    const picked = await pickPhotoFile();
    if (picked) {
      setSelectedFile(picked);
    }
  };

  const pickDocument = async () => {
    setErr('');
    try {
      const picked = await pickDocumentFile();
      if (picked) {
        setSelectedFile(picked);
      }
    } catch (e: any) {
      if (e?.code !== 'OPERATION_CANCELED') {
        setErr('Unable to pick document');
      }
    }
  };

  const uploadNow = async () => {
    if (docType === 'other' && documentTitle.trim().length < 2) {
      setErr('Document Name / Title is required when uploading an Other Institutional Document.');
      return;
    }
    if (!selectedFile) {
      setErr('Select a PDF, JPG, or PNG file first');
      return;
    }
    const maxBytes = 5 * 1024 * 1024;
    if (selectedFile.size && selectedFile.size > maxBytes) {
      const mb = (selectedFile.size / (1024 * 1024)).toFixed(2);
      setErr(`File size (${mb} MB) exceeds the 5 MB limit. Please upload a smaller file.`);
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
        docType === 'other'
          ? {
              document_title: documentTitle.trim(),
              document_category: documentCategory.trim() || undefined,
              document_description: documentDescription.trim() || undefined,
              upload_date: uploadDate.trim() || undefined,
            }
          : undefined,
      );
      navigation.goBack();
    } catch (e) {
      setErr(normalizeApiError(e).message);
    } finally {
      setUploading(false);
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <AppHeader title="Upload Academic Document" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={{ paddingBottom: bottomPadding }} keyboardShouldPersistTaps="handled">
        <ResponsiveContainer size="medium">
          <FormSectionCard
            title="Secure Document Upload"
            subtitle="Allowed formats: PDF, JPG, JPEG, PNG (max 5 MB). Documents are verified by Faculty / Admin.">
            <View style={styles.formGap}>
              <OptionSelector label="Document Type" value={docType} options={DOC_TYPES} onSelect={setDocType} />

              {docType === 'other' && (
                <View style={[styles.otherBox, { borderColor: colors.border, backgroundColor: colors.surfaceMuted }]}>
                  <Text variant="titleSmall" style={[styles.otherTitle, { color: colors.primary }]}>
                    Other Institutional Document Details
                  </Text>
                  <Text variant="labelSmall" style={{ color: colors.textSecondary }}>
                    Quick Category Selection:
                  </Text>
                  <View style={styles.chipRow}>
                    {OTHER_CATEGORY_PRESETS.map(cat => (
                      <Chip
                        key={cat}
                        selected={documentCategory === cat}
                        onPress={() => {
                          setDocumentCategory(cat);
                          if (!documentTitle.trim()) {
                            setDocumentTitle(cat);
                          }
                        }}>
                        {cat}
                      </Chip>
                    ))}
                  </View>

                  <ResponsiveGrid minItemWidth={220}>
                    <TextInput
                      mode="outlined"
                      label="Document Name / Title *"
                      placeholder="e.g. UP Income Certificate 2026"
                      value={documentTitle}
                      onChangeText={setDocumentTitle}
                    />
                    <TextInput
                      mode="outlined"
                      label="Document Category"
                      placeholder="e.g. Scholarship / Caste / Domicile"
                      value={documentCategory}
                      onChangeText={setDocumentCategory}
                    />
                    <TextInput
                      mode="outlined"
                      label="Upload Date (YYYY-MM-DD)"
                      value={uploadDate}
                      onChangeText={setUploadDate}
                    />
                  </ResponsiveGrid>
                  <TextInput
                    mode="outlined"
                    label="Document Description (Optional)"
                    placeholder="Issuing authority, certificate number, or remarks"
                    multiline
                    numberOfLines={2}
                    value={documentDescription}
                    onChangeText={setDocumentDescription}
                  />
                </View>
              )}

              <ResponsiveGrid minItemWidth={210}>
                <Button mode="outlined" icon="image-outline" onPress={pickImage}>
                  Pick Photo (JPG/PNG)
                </Button>
                <Button mode="outlined" icon="file-pdf-box" onPress={pickDocument}>
                  Pick PDF / Document
                </Button>
              </ResponsiveGrid>

              {selectedFile && (
                <Text variant="bodyMedium" style={[styles.selectedFile, { color: colors.primary }]}>
                  Selected: {selectedFile.name} ({selectedFile.type})
                </Text>
              )}
              {uploading && (
                <View>
                  <ProgressBar progress={progress} color={colors.accent} style={styles.progressBar} />
                  <Text variant="labelSmall" style={[styles.progressLabel, { color: colors.textSecondary }]}>
                    Uploading... {Math.round(progress * 100)}%
                  </Text>
                </View>
              )}
              {err ? <HelperText type="error">{err}</HelperText> : null}
              <Button mode="contained" buttonColor={colors.primary} textColor="#FFFFFF" loading={uploading} disabled={uploading} onPress={uploadNow}>
                Upload Securely to Vault
              </Button>
            </View>
          </FormSectionCard>
        </ResponsiveContainer>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  formGap: { gap: 12 },
  otherBox: {
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    gap: 10,
  },
  otherTitle: { fontWeight: '700' },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  selectedFile: { fontWeight: '600' },
  progressBar: { height: 8, borderRadius: 4 },
  progressLabel: { marginTop: 4 },
});
