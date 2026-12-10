import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Platform, ScrollView, Share, StyleSheet, View } from 'react-native';
import { Button, Checkbox, Chip, HelperText, Text, TextInput } from 'react-native-paper';
import { AppHeader } from '../../components/AppHeader';
import { OptionSelector } from '../../components/OptionSelector';
import {
  FormSectionCard,
  ResponsiveContainer,
  ResponsiveGrid,
  SwitchRow,
  useScrollBottomPadding,
} from '../../components/ResponsiveLayout';
import { adminApi } from '../../services/api';
import { normalizeApiError } from '../../services/apiClient';
import { useAuthStore } from '../../store/authStore';
import { useAppColors } from '../../theme/theme';
import type { ExportFieldDefinition, ExportPreviewResponse } from '../../types';
import { triggerBinaryFileDownload } from '../../utils/downloadHelper';

const DEFAULT_FIELDS = [
  'enrollment_number',
  'full_name',
  'department',
  'programme',
  'study_year',
  'current_semester',
  'section',
  'cgpa',
  'result_status',
];

const renderFieldCheckbox =
  (checked: boolean, onToggle: () => void) => () =>
    <Checkbox status={checked ? 'checked' : 'unchecked'} onPress={onToggle} />;

export const AdminReportsScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const colors = useAppColors();
  const bottomPadding = useScrollBottomPadding();
  const catalog = useAuthStore(s => s.catalog);
  const loadCatalog = useAuthStore(s => s.loadCatalog);

  const [dept, setDept] = useState('');
  const [programme, setProgramme] = useState('');
  const [studyYear, setStudyYear] = useState('');
  const [manualYearOverride, setManualYearOverride] = useState(false);
  const [admissionYear, setAdmissionYear] = useState('');
  const [currentSemester, setCurrentSemester] = useState('');
  const [section, setSection] = useState('');
  const [academicSession, setAcademicSession] = useState('');
  const [studentStatus, setStudentStatus] = useState('');
  const [resultStatus, setResultStatus] = useState('');

  const [availableFields, setAvailableFields] = useState<ExportFieldDefinition[]>([]);
  const [selectedFields, setSelectedFields] = useState<string[]>(DEFAULT_FIELDS);

  const [preview, setPreview] = useState<ExportPreviewResponse | null>(null);
  const [page, setPage] = useState(1);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [exportingFormat, setExportingFormat] = useState<string>('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  useEffect(() => {
    if (!catalog) {
      loadCatalog();
    }
    adminApi
      .getExportFields()
      .then(list => setAvailableFields(list))
      .catch(() => {
        setAvailableFields([
          { key: 'full_name', label: 'Full Name' },
          { key: 'father_name', label: "Father's Name" },
          { key: 'mother_name', label: "Mother's Name" },
          { key: 'enrollment_number', label: 'Enrollment Number' },
          { key: 'email', label: 'Email' },
          { key: 'mobile_number', label: 'Mobile Number' },
          { key: 'department', label: 'Department' },
          { key: 'programme', label: 'Programme' },
          { key: 'admission_year', label: 'Admission Year' },
          { key: 'study_year', label: 'Study Year' },
          { key: 'current_semester', label: 'Current Semester' },
          { key: 'section', label: 'Section' },
          { key: 'date_of_birth', label: 'Date of Birth' },
          { key: 'address', label: 'Address' },
          { key: 'category', label: 'Category' },
          { key: 'tenth_marks', label: '10th Marks' },
          { key: 'twelfth_marks', label: '12th Marks' },
          { key: 'semester_sgpa', label: 'Semester-wise SGPA' },
          { key: 'cgpa', label: 'CGPA' },
          { key: 'result_status', label: 'Result Status' },
        ]);
      });
  }, [catalog, loadCatalog]);

  const buildFilterPayload = useCallback(
    (targetPage: number) => ({
      department_code: dept || undefined,
      programme_code: programme || undefined,
      admission_year: admissionYear.trim() ? Number(admissionYear.trim()) : undefined,
      current_semester: currentSemester ? Number(currentSemester) : undefined,
      section_name: section || undefined,
      academic_session: academicSession || undefined,
      student_status: studentStatus || undefined,
      result_status: resultStatus || undefined,
      study_year: studyYear ? Number(studyYear) : undefined,
      manual_year_override: manualYearOverride,
      fields: selectedFields.length > 0 ? selectedFields : DEFAULT_FIELDS,
      page: targetPage,
      page_size: 25,
    }),
    [
      dept,
      programme,
      admissionYear,
      currentSemester,
      section,
      academicSession,
      studentStatus,
      resultStatus,
      studyYear,
      manualYearOverride,
      selectedFields,
    ],
  );

  const runPreview = useCallback(
    async (targetPage = 1) => {
      setErr('');
      setMsg('');
      setLoadingPreview(true);
      try {
        const res = await adminApi.previewStudentsExport(buildFilterPayload(targetPage));
        setPreview(res);
        setPage(targetPage);
      } catch (e) {
        setErr(normalizeApiError(e).message);
      } finally {
        setLoadingPreview(false);
      }
    },
    [buildFilterPayload],
  );

  const initialPreviewRan = useRef(false);
  useEffect(() => {
    if (!initialPreviewRan.current) {
      initialPreviewRan.current = true;
      runPreview(1);
    }
  }, [runPreview]);

  const toggleField = (key: string) => {
    setSelectedFields(prev =>
      prev.includes(key) ? (prev.length > 1 ? prev.filter(f => f !== key) : prev) : [...prev, key],
    );
  };

  const exportFile = async (format: 'xlsx' | 'csv' | 'pdf') => {
    setErr('');
    setMsg('');
    setExportingFormat(format);
    try {
      const payload = buildFilterPayload(1);
      if (format === 'csv' && Platform.OS !== 'web') {
        const csvText = await adminApi.exportStudentsReport('csv', {
          department_code: payload.department_code,
          programme_code: payload.programme_code,
        });
        await Share.share({ message: String(csvText), title: 'MCAET_Students_Report.csv' });
        setMsg('CSV export shared.');
        return;
      }
      const res = await adminApi.downloadStudentsExport(payload, format);
      const downloaded = triggerBinaryFileDownload(res.buffer, res.contentType, res.filename);
      if (downloaded) {
        setMsg(`Downloaded ${res.filename} (${selectedFields.length} selected columns).`);
      } else {
        setMsg(`Generated ${res.filename}. On native mobile, preview data or use Web Portal for direct binary Excel/PDF download.`);
      }
    } catch (e) {
      setErr(normalizeApiError(e).message);
    } finally {
      setExportingFormat('');
    }
  };

  const deptOptions = [
    { label: 'All Departments', value: '' },
    ...(catalog?.departments || []).map(d => ({ label: `${d.name} (${d.code})`, value: d.code })),
  ];
  const progOptions = [
    { label: 'All Programmes', value: '' },
    ...(catalog?.programmes || [])
      .filter(p => !dept || p.department_code === dept)
      .map(p => ({ label: p.name, value: p.code })),
  ];
  const sessionOptions = [
    { label: 'All Sessions (Current Auto)', value: '' },
    ...(catalog?.academic_sessions || []).map(s => ({ label: s.name, value: s.name })),
  ];

  const displayFields = preview?.selected_fields || selectedFields;

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <AppHeader title="Custom Student Filter & Export" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={{ paddingBottom: bottomPadding }} keyboardShouldPersistTaps="handled">
        <ResponsiveContainer size="wide">
          <FormSectionCard
            title="1. Filter Student Records"
            subtitle="Combine Department, Programme, Dynamic Study Year (calculated automatically from admission year + active session), Semester, Section, and Result filters.">
            <ResponsiveGrid columns={3} minItemWidth={225}>
              <OptionSelector label="Department" value={dept} options={deptOptions} onSelect={setDept} />
              <OptionSelector label="Programme" value={programme} options={progOptions} onSelect={setProgramme} />
              <OptionSelector
                label="Study Year (Auto-Calculated)"
                value={studyYear}
                options={[
                  { label: 'All Study Years', value: '' },
                  { label: '1st Year', value: '1' },
                  { label: '2nd Year', value: '2' },
                  { label: '3rd Year', value: '3' },
                  { label: '4th Year', value: '4' },
                  { label: '5th Year', value: '5' },
                ]}
                onSelect={setStudyYear}
              />
              <TextInput
                mode="outlined"
                label="Admission Year (e.g. 2024)"
                value={admissionYear}
                onChangeText={setAdmissionYear}
                keyboardType="numeric"
              />
              <OptionSelector
                label="Current Semester"
                value={currentSemester}
                options={[
                  { label: 'All Semesters', value: '' },
                  ...[1, 2, 3, 4, 5, 6, 7, 8].map(n => ({ label: `Semester ${n}`, value: String(n) })),
                ]}
                onSelect={setCurrentSemester}
              />
              <OptionSelector
                label="Section"
                value={section}
                options={[
                  { label: 'All Sections', value: '' },
                  { label: 'Section A', value: 'A' },
                  { label: 'Section B', value: 'B' },
                  { label: 'Section C', value: 'C' },
                ]}
                onSelect={setSection}
              />
              <OptionSelector label="Academic Session" value={academicSession} options={sessionOptions} onSelect={setAcademicSession} />
              <OptionSelector
                label="Student / Approval Status"
                value={studentStatus}
                options={[
                  { label: 'All Statuses', value: '' },
                  { label: 'APPROVED (Account)', value: 'APPROVED' },
                  { label: 'PENDING_ADMIN_APPROVAL', value: 'PENDING_ADMIN_APPROVAL' },
                  { label: 'Admin Review Pending', value: 'admin_review_pending' },
                  { label: 'Professor Review Pending', value: 'professor_review_pending' },
                  { label: 'Rejected', value: 'rejected' },
                ]}
                onSelect={setStudentStatus}
              />
              <OptionSelector
                label="Result Status"
                value={resultStatus}
                options={[
                  { label: 'All Result Statuses', value: '' },
                  { label: 'Pass', value: 'Pass' },
                  { label: 'Back', value: 'Back' },
                  { label: 'Fail', value: 'Fail' },
                  { label: 'Incomplete', value: 'Incomplete' },
                  { label: 'Promoted', value: 'Promoted' },
                  { label: 'Result Awaited', value: 'Result Awaited' },
                ]}
                onSelect={setResultStatus}
              />
            </ResponsiveGrid>

            <View style={[styles.overrideBox, { borderTopColor: colors.border }]}>
              <SwitchRow
                label="Manual Year Override (use student's stored current academic year instead of session calculation)"
                value={manualYearOverride}
                onValueChange={setManualYearOverride}
              />
            </View>
          </FormSectionCard>

          <FormSectionCard
            title={`2. Select Export Columns (${selectedFields.length} Selected)`}
            subtitle="Only checked fields will appear in Preview, Excel (.xlsx), CSV (.csv), and PDF (.pdf) outputs."
            rightElement={
              <View style={styles.colHeaderActions}>
                <Button compact mode="text" onPress={() => setSelectedFields(availableFields.map(f => f.key))}>
                  Select All
                </Button>
                <Button compact mode="text" onPress={() => setSelectedFields(DEFAULT_FIELDS)}>
                  Reset
                </Button>
              </View>
            }>
            <View style={styles.fieldGrid}>
              {availableFields.map(field => {
                const checked = selectedFields.includes(field.key);
                return (
                  <Chip
                    key={field.key}
                    selected={checked}
                    icon={renderFieldCheckbox(checked, () => toggleField(field.key))}
                    onPress={() => toggleField(field.key)}
                    style={styles.fieldChip}>
                    {field.label}
                  </Chip>
                );
              })}
            </View>

            <View style={styles.actionBar}>
              <Button
                mode="contained"
                icon="table-search"
                buttonColor={colors.primary}
                textColor="#FFFFFF"
                loading={loadingPreview}
                onPress={() => runPreview(1)}>
                Apply Filters &amp; Preview
              </Button>
              <Button
                mode="contained"
                icon="microsoft-excel"
                buttonColor={colors.success}
                textColor="#FFFFFF"
                loading={exportingFormat === 'xlsx'}
                onPress={() => exportFile('xlsx')}>
                Export Excel (.xlsx)
              </Button>
              <Button
                mode="outlined"
                icon="file-delimited-outline"
                loading={exportingFormat === 'csv'}
                onPress={() => exportFile('csv')}>
                Export CSV (.csv)
              </Button>
              <Button
                mode="outlined"
                icon="file-pdf-box"
                loading={exportingFormat === 'pdf'}
                onPress={() => exportFile('pdf')}>
                Export PDF (.pdf)
              </Button>
            </View>
            {err ? <HelperText type="error">{err}</HelperText> : null}
            {msg ? <Text style={[styles.successMsg, { color: colors.success }]}>{msg}</Text> : null}
          </FormSectionCard>

          <FormSectionCard
            title={`3. Filtered Data Preview (${preview?.total ?? 0} Matched Students)`}
            subtitle={`Showing page ${page} • Columns: ${displayFields.length}`}>
            {preview && preview.rows.length > 0 ? (
              <>
                <ScrollView horizontal showsHorizontalScrollIndicator>
                  <View>
                    <View style={[styles.tableHeader, { backgroundColor: colors.headerBg }]}>
                      {displayFields.map(key => (
                        <Text key={key} style={[styles.cell, styles.headerText]}>
                          {preview.column_labels[key] || key}
                        </Text>
                      ))}
                    </View>
                    {preview.rows.map((row, rIdx) => (
                      <View
                        key={rIdx}
                        style={[
                          styles.tableRow,
                          { borderBottomColor: colors.border },
                          rIdx % 2 === 1 && { backgroundColor: colors.surfaceMuted },
                        ]}>
                        {displayFields.map(key => (
                          <Text key={key} style={[styles.cell, { color: colors.textMain }]} numberOfLines={2}>
                            {row[key] !== undefined && row[key] !== null && row[key] !== '' ? String(row[key]) : '-'}
                          </Text>
                        ))}
                      </View>
                    ))}
                  </View>
                </ScrollView>
                <View style={styles.pagerRow}>
                  <Button compact mode="outlined" disabled={page <= 1} onPress={() => runPreview(page - 1)}>
                    Previous Page
                  </Button>
                  <Text variant="labelMedium" style={{ color: colors.textMain }}>
                    Page {page} of {Math.max(1, Math.ceil((preview.total || 0) / (preview.page_size || 25)))}
                  </Text>
                  <Button
                    compact
                    mode="outlined"
                    disabled={page * (preview.page_size || 25) >= (preview.total || 0)}
                    onPress={() => runPreview(page + 1)}>
                    Next Page
                  </Button>
                </View>
              </>
            ) : (
              <Text variant="bodyMedium" style={{ color: colors.textSecondary }}>
                No student records match the selected filters. Adjust filters or click Apply Filters &amp; Preview.
              </Text>
            )}
          </FormSectionCard>
        </ResponsiveContainer>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  overrideBox: { marginTop: 10, paddingTop: 6, borderTopWidth: 1 },
  colHeaderActions: { flexDirection: 'row', gap: 6 },
  fieldGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 },
  fieldChip: { marginBottom: 4 },
  actionBar: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  successMsg: { fontWeight: '600', marginTop: 8 },
  tableHeader: {
    flexDirection: 'row',
    borderTopLeftRadius: 8,
    borderTopRightRadius: 8,
    paddingVertical: 10,
  },
  tableRow: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    paddingVertical: 9,
  },
  cell: {
    width: 155,
    paddingHorizontal: 10,
    fontSize: 13,
  },
  headerText: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  pagerRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
    marginTop: 12,
  },
});
