import React, { useCallback, useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, Chip, Divider, HelperText, ProgressBar, Text, TextInput } from 'react-native-paper';
import { AppHeader } from '../../components/AppHeader';
import { OptionSelector } from '../../components/OptionSelector';
import {
  FormSectionCard,
  ResponsiveContainer,
  ResponsiveGrid,
  useScrollBottomPadding,
} from '../../components/ResponsiveLayout';
import { academicApi, documentApi } from '../../services/api';
import { normalizeApiError } from '../../services/apiClient';
import { useAppColors } from '../../theme/theme';
import type { AcademicDocument } from '../../types';
import { pickDocumentFile, pickPhotoFile, PickedFile } from '../../utils/filePicker';

interface SubjectDraft {
  subject_name: string;
  subject_code: string;
  credits: string;
  max_marks: string;
  obtained_marks: string;
  grade: string;
}

export const AddSemesterResultScreen: React.FC<{ navigation: any; route?: any }> = ({
  navigation,
  route,
}) => {
  const colors = useAppColors();
  const bottomPadding = useScrollBottomPadding();
  const [semesterNumber, setSemesterNumber] = useState(
    String(route?.params?.defaultSemester || 1),
  );
  const [session, setSession] = useState('2026-27');
  const [examType, setExamType] = useState('Regular');
  const [declDate, setDeclDate] = useState('2026-12-01');
  const [sgpa, setSgpa] = useState('');
  const [cgpa, setCgpa] = useState('');
  const [resultStatus, setResultStatus] = useState('Pass');
  const [marksheetDocs, setMarksheetDocs] = useState<AcademicDocument[]>([]);
  const [selectedDocId, setSelectedDocId] = useState<string>('');
  const [pickedFile, setPickedFile] = useState<PickedFile | null>(null);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadingMarksheet, setUploadingMarksheet] = useState(false);

  const [subjects, setSubjects] = useState<SubjectDraft[]>([
    { subject_name: '', subject_code: '', credits: '4', max_marks: '100', obtained_marks: '', grade: 'A' },
  ]);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');

  const loadMarksheets = useCallback(async () => {
    try {
      const docs = await documentApi.listMyDocuments();
      const sems = docs.filter(d => d.document_type === 'semester_marksheet');
      setMarksheetDocs(sems);
      if (sems.length > 0 && !selectedDocId) {
        setSelectedDocId(sems[0].id);
      }
    } catch {
      // ignore initial fetch error; explicit upload still works
    }
  }, [selectedDocId]);

  useEffect(() => {
    const unsub = navigation.addListener('focus', loadMarksheets);
    loadMarksheets();
    return unsub;
  }, [navigation, loadMarksheets]);

  const updateSubject = (idx: number, key: keyof SubjectDraft, val: string) => {
    setSubjects(prev => prev.map((s, i) => (i === idx ? { ...s, [key]: val } : s)));
  };

  const handleUploadMarksheetNow = async () => {
    if (!pickedFile) {
      setErr('Choose a PDF or Image of your original semester marksheet first.');
      return;
    }
    setErr('');
    setUploadingMarksheet(true);
    setUploadProgress(0);
    try {
      const uploaded = await documentApi.uploadDocument(
        'semester_marksheet',
        pickedFile,
        pct => setUploadProgress(pct / 100),
        undefined,
        {
          document_title: `Semester ${semesterNumber} Marksheet`,
          document_category: `Semester ${semesterNumber}`,
        },
      );
      setMarksheetDocs(prev => [uploaded, ...prev]);
      setSelectedDocId(uploaded.id);
      setPickedFile(null);
    } catch (e) {
      setErr(normalizeApiError(e).message);
    } finally {
      setUploadingMarksheet(false);
    }
  };

  const handleSubmit = async () => {
    setErr('');
    if (!selectedDocId) {
      setErr('Mandatory Marksheet Required: Please upload or select this semester’s original marksheet before submitting.');
      return;
    }
    setSaving(true);
    try {
      await academicApi.submitSemesterResult({
        semester_number: Number(semesterNumber),
        academic_session: session.trim(),
        examination_type: examType,
        result_declaration_date: declDate.trim(),
        sgpa: Number(sgpa),
        cgpa: Number(cgpa),
        result_status: resultStatus,
        marksheet_doc_id: selectedDocId,
        subjects: subjects.map(s => ({
          subject_name: s.subject_name.trim(),
          subject_code: s.subject_code.trim(),
          credits: Number(s.credits),
          max_marks: Number(s.max_marks),
          obtained_marks: Number(s.obtained_marks),
          grade: s.grade.trim(),
        })),
      });
      navigation.goBack();
    } catch (e) {
      setErr(normalizeApiError(e).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <AppHeader title="Submit Semester Result" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={{ paddingBottom: bottomPadding }} keyboardShouldPersistTaps="handled">
        <ResponsiveContainer size="medium">
          <FormSectionCard
            title="Semester Metadata & Scores"
            subtitle="Each semester has an independent academic record. Verified records lock against direct tampering.">
            <ResponsiveGrid minItemWidth={225}>
              <TextInput
                mode="outlined"
                label="Semester Number (1-8)"
                value={semesterNumber}
                onChangeText={setSemesterNumber}
                keyboardType="numeric"
              />
              <TextInput
                mode="outlined"
                label="Academic Session (e.g. 2026-27)"
                value={session}
                onChangeText={setSession}
              />
              <OptionSelector
                label="Examination Type"
                value={examType}
                options={[
                  { label: 'Regular', value: 'Regular' },
                  { label: 'Backlog', value: 'Backlog' },
                  { label: 'Special', value: 'Special' },
                  { label: 'Improvement', value: 'Improvement' },
                ]}
                onSelect={setExamType}
              />
              <TextInput
                mode="outlined"
                label="Result Declaration Date (YYYY-MM-DD)"
                value={declDate}
                onChangeText={setDeclDate}
              />
              <TextInput
                mode="outlined"
                label="SGPA (0 - 10)"
                value={sgpa}
                onChangeText={setSgpa}
                keyboardType="decimal-pad"
              />
              <TextInput
                mode="outlined"
                label="CGPA (0 - 10)"
                value={cgpa}
                onChangeText={setCgpa}
                keyboardType="decimal-pad"
              />
            </ResponsiveGrid>

            <View style={styles.statusWrap}>
              <OptionSelector
                label="Result Status"
                value={resultStatus}
                options={[
                  { label: 'Pass', value: 'Pass' },
                  { label: 'Back', value: 'Back' },
                  { label: 'Fail', value: 'Fail' },
                  { label: 'Incomplete', value: 'Incomplete' },
                  { label: 'Promoted', value: 'Promoted' },
                  { label: 'Result Awaited', value: 'Result Awaited' },
                ]}
                onSelect={setResultStatus}
              />
            </View>
          </FormSectionCard>

          <FormSectionCard
            title={`Semester ${semesterNumber || '?'} Mandatory Marksheet *`}
            subtitle="Every semester result MUST be backed by an uploaded original marksheet (PDF, JPG, or PNG, max 5 MB).">
            {marksheetDocs.length > 0 && (
              <View style={styles.docsSelectBlock}>
                <Text variant="labelLarge" style={[styles.labelHead, { color: colors.primary }]}>
                  Select Uploaded Semester Marksheet:
                </Text>
                <View style={styles.chipRow}>
                  {marksheetDocs.map(doc => (
                    <Chip
                      key={doc.id}
                      selected={selectedDocId === doc.id}
                      icon={selectedDocId === doc.id ? 'check-circle' : 'file-document-outline'}
                      onPress={() => setSelectedDocId(doc.id)}>
                      {doc.document_title || doc.original_filename}
                    </Chip>
                  ))}
                </View>
              </View>
            )}

            <Divider style={styles.divider} />
            <Text variant="labelLarge" style={[styles.labelHead, { color: colors.primary }]}>
              Or Upload New Semester {semesterNumber || '?'} Marksheet Now:
            </Text>
            <ResponsiveGrid columns={3} minItemWidth={195}>
              <Button
                mode="outlined"
                icon="image-outline"
                onPress={async () => {
                  const p = await pickPhotoFile();
                  if (p) setPickedFile(p);
                }}>
                Pick Marksheet Photo
              </Button>
              <Button
                mode="outlined"
                icon="file-pdf-box"
                onPress={async () => {
                  const p = await pickDocumentFile();
                  if (p) setPickedFile(p);
                }}>
                Pick Marksheet PDF
              </Button>
              <Button
                mode="contained"
                buttonColor={colors.secondary}
                textColor="#FFFFFF"
                loading={uploadingMarksheet}
                disabled={uploadingMarksheet || !pickedFile}
                onPress={handleUploadMarksheetNow}>
                Upload &amp; Attach
              </Button>
            </ResponsiveGrid>
            {pickedFile ? (
              <Text variant="bodySmall" style={[styles.pickedText, { color: colors.accent }]}>
                Ready to upload: {pickedFile.name}
              </Text>
            ) : null}
            {uploadingMarksheet ? (
              <ProgressBar progress={uploadProgress} color={colors.accent} style={styles.progBar} />
            ) : null}
          </FormSectionCard>

          <FormSectionCard
            title={`Subjects (${subjects.length})`}
            subtitle="Enter all subjects appeared in this semester."
            rightElement={
              <Button
                mode="outlined"
                compact
                icon="plus"
                onPress={() =>
                  setSubjects(prev => [
                    ...prev,
                    { subject_name: '', subject_code: '', credits: '3', max_marks: '100', obtained_marks: '', grade: 'A' },
                  ])
                }>
                Add Another Subject
              </Button>
            }>
            {subjects.map((sub, idx) => (
              <View key={idx} style={[styles.subBox, { borderColor: colors.border, backgroundColor: colors.surfaceMuted }]}>
                <View style={styles.subHeader}>
                  <Text variant="labelLarge" style={[styles.subLabel, { color: colors.primary }]}>
                    Subject {idx + 1}
                  </Text>
                  {subjects.length > 1 && (
                    <Button
                      compact
                      textColor={colors.error}
                      onPress={() => setSubjects(prev => prev.filter((_, i) => i !== idx))}>
                      Remove
                    </Button>
                  )}
                </View>
                <ResponsiveGrid minItemWidth={210}>
                  <TextInput
                    mode="outlined"
                    label="Subject Name"
                    value={sub.subject_name}
                    onChangeText={v => updateSubject(idx, 'subject_name', v)}
                  />
                  <TextInput
                    mode="outlined"
                    label="Subject Code"
                    value={sub.subject_code}
                    onChangeText={v => updateSubject(idx, 'subject_code', v)}
                  />
                  <TextInput
                    mode="outlined"
                    label="Credits"
                    value={sub.credits}
                    onChangeText={v => updateSubject(idx, 'credits', v)}
                    keyboardType="decimal-pad"
                  />
                  <TextInput
                    mode="outlined"
                    label="Max Marks"
                    value={sub.max_marks}
                    onChangeText={v => updateSubject(idx, 'max_marks', v)}
                    keyboardType="numeric"
                  />
                  <TextInput
                    mode="outlined"
                    label="Obtained Marks"
                    value={sub.obtained_marks}
                    onChangeText={v => updateSubject(idx, 'obtained_marks', v)}
                    keyboardType="numeric"
                  />
                  <TextInput
                    mode="outlined"
                    label="Grade"
                    value={sub.grade}
                    onChangeText={v => updateSubject(idx, 'grade', v)}
                  />
                </ResponsiveGrid>
              </View>
            ))}

            {err ? <HelperText type="error">{err}</HelperText> : null}

            <Button
              mode="contained"
              buttonColor={colors.primary}
              textColor="#FFFFFF"
              loading={saving}
              disabled={saving}
              onPress={handleSubmit}
              style={styles.btn}>
              Submit Semester {semesterNumber} Result
            </Button>
          </FormSectionCard>
        </ResponsiveContainer>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  statusWrap: { marginTop: 10 },
  docsSelectBlock: { marginBottom: 12 },
  labelHead: { marginBottom: 8, fontWeight: '700' },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  divider: { marginVertical: 8 },
  pickedText: { marginTop: 6, fontWeight: '600' },
  progBar: { height: 6, marginTop: 8 },
  subBox: {
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 12,
    gap: 8,
  },
  subHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  subLabel: { fontWeight: '700' },
  btn: { marginTop: 10, borderRadius: 10, paddingVertical: 4 },
});
