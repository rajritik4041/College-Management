import React, { useCallback, useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, Card, HelperText, Switch, Text, useTheme } from 'react-native-paper';
import { AppHeader } from '../../components/AppHeader';
import { FormSectionCard, ResponsiveContainer, ResponsiveGrid } from '../../components/ResponsiveLayout';
import { bulkImportApi } from '../../services/api';
import { normalizeApiError } from '../../services/apiClient';
import { PALETTE } from '../../theme/theme';
import { triggerBinaryFileDownload } from '../../utils/downloadHelper';
import { pickDocumentFile, PickedFile } from '../../utils/filePicker';

export const AdminBulkImportScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const theme = useTheme();
  const [pickedFile, setPickedFile] = useState<PickedFile | null>(null);
  const [preview, setPreview] = useState<any>(null);
  const [autoApprove, setAutoApprove] = useState(false);
  const [history, setHistory] = useState<any[]>([]);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [committing, setCommitting] = useState(false);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');

  const loadHistory = useCallback(async () => {
    try {
      const hist = await bulkImportApi.getHistory();
      setHistory(hist);
    } catch {
      // ignore initial history load error
    }
  }, []);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const handleDownloadTemplate = async (fmt: 'xlsx' | 'csv') => {
    setErr('');
    setMsg('');
    try {
      const res = await bulkImportApi.downloadTemplate(fmt);
      const ok = triggerBinaryFileDownload(res.buffer, res.contentType, res.filename);
      if (ok) {
        setMsg(`Downloaded ${res.filename}`);
      }
    } catch (e) {
      setErr(normalizeApiError(e).message);
    }
  };

  const handlePreview = async () => {
    if (!pickedFile) {
      setErr('Choose an Excel (.xlsx) or CSV (.csv) student file first.');
      return;
    }
    setErr('');
    setMsg('');
    setLoadingPreview(true);
    try {
      const res = await bulkImportApi.previewFile(pickedFile);
      setPreview(res);
      setMsg(`Validated ${res.total_rows} rows: ${res.valid_count} valid, ${res.invalid_count} invalid.`);
    } catch (e) {
      setErr(normalizeApiError(e).message);
    } finally {
      setLoadingPreview(false);
    }
  };

  const handleDownloadErrors = async () => {
    if (!preview?.invalid_rows?.length) return;
    const res = await bulkImportApi.downloadErrorsCsv(preview.invalid_rows);
    triggerBinaryFileDownload(res.buffer, res.contentType, res.filename);
  };

  const handleCommit = async () => {
    if (!preview?.valid_rows?.length) {
      setErr('No valid rows available to import.');
      return;
    }
    setErr('');
    setMsg('');
    setCommitting(true);
    try {
      const res = await bulkImportApi.commitImport({
        csv_or_xlsx_filename: preview.filename || 'import.csv',
        auto_approve: autoApprove,
        rows: preview.valid_rows,
      });
      setMsg(`Successfully imported ${res.imported_count} student(s) (auto_approved=${res.auto_approved}).`);
      setPreview(null);
      setPickedFile(null);
      await loadHistory();
    } catch (e) {
      setErr(normalizeApiError(e).message);
    } finally {
      setCommitting(false);
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <AppHeader title="Bulk Student Import" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={{ paddingBottom: 32 }}>
        <ResponsiveContainer size="wide">
          <FormSectionCard
            title="1. Download Template & Upload Student Sheet"
            subtitle="Supports .xlsx and .csv files. Mandatory columns: full_name, email, enrollment_number, department_code, programme_code, admission_year, current_semester, section_name.">
            <ResponsiveGrid columns={3}>
              <Button mode="outlined" icon="microsoft-excel" onPress={() => handleDownloadTemplate('xlsx')}>
                Excel Template (.xlsx)
              </Button>
              <Button mode="outlined" icon="file-delimited-outline" onPress={() => handleDownloadTemplate('csv')}>
                CSV Template (.csv)
              </Button>
              <Button
                mode="outlined"
                icon="upload"
                onPress={async () => {
                  const p = await pickDocumentFile();
                  if (p) setPickedFile(p);
                }}>
                {pickedFile ? pickedFile.name : 'Choose Excel / CSV File'}
              </Button>
            </ResponsiveGrid>
            <Button
              mode="contained"
              buttonColor={PALETTE.primary}
              loading={loadingPreview}
              disabled={loadingPreview || !pickedFile}
              onPress={handlePreview}
              style={{ marginTop: 12 }}>
              Validate &amp; Preview Import Rows
            </Button>
            {err ? <HelperText type="error">{err}</HelperText> : null}
            {msg ? <Text style={{ color: PALETTE.success, fontWeight: '600', marginTop: 6 }}>{msg}</Text> : null}
          </FormSectionCard>

          {preview ? (
            <FormSectionCard
              title={`2. Validation Preview (${preview.valid_count} Valid / ${preview.invalid_count} Invalid)`}
              subtitle="Only valid rows will be imported. Invalid rows can be downloaded as a CSV error report.">
              <View style={styles.toggleRow}>
                <Text variant="bodySmall" style={{ flex: 1 }}>
                  Explicitly approve imported student accounts immediately (default OFF → keeps status PENDING_ADMIN_APPROVAL)
                </Text>
                <Switch value={autoApprove} onValueChange={setAutoApprove} />
              </View>

              {preview.invalid_rows?.length > 0 && (
                <View style={styles.errorPanel}>
                  <View style={styles.row}>
                    <Text variant="titleSmall" style={{ color: PALETTE.error, fontWeight: '700' }}>
                      Invalid / Duplicate Rows ({preview.invalid_rows.length})
                    </Text>
                    <Button compact mode="outlined" textColor={PALETTE.error} onPress={handleDownloadErrors}>
                      Download Error CSV
                    </Button>
                  </View>
                  {preview.invalid_rows.slice(0, 20).map((r: any, idx: number) => (
                    <Text key={idx} variant="bodySmall" style={{ color: '#7F1D1D', marginTop: 4 }}>
                      Row {r.row_number} ({r.enrollment_number || r.email || 'unknown'}): {(r.errors || []).join('; ')}
                    </Text>
                  ))}
                </View>
              )}

              {preview.valid_rows?.length > 0 && (
                <View style={{ marginTop: 10 }}>
                  <Text variant="titleSmall" style={{ color: PALETTE.success, fontWeight: '700', marginBottom: 6 }}>
                    Ready to Import ({preview.valid_rows.length} Valid Records)
                  </Text>
                  {preview.valid_rows.slice(0, 15).map((r: any, idx: number) => (
                    <Text key={idx} variant="bodySmall">
                      • {r.enrollment_number} — {r.full_name} ({r.email}) • {r.department_code}/{r.programme_code} Sem {r.current_semester} Sec {r.section_name}
                    </Text>
                  ))}
                  <Button
                    mode="contained"
                    buttonColor={PALETTE.success}
                    loading={committing}
                    disabled={committing}
                    onPress={handleCommit}
                    style={{ marginTop: 12 }}>
                    Import {preview.valid_count} Valid Student Record(s)
                  </Button>
                </View>
              )}
            </FormSectionCard>
          ) : null}

          <FormSectionCard title={`3. Bulk Import Audit History (${history.length})`}>
            {history.length === 0 ? (
              <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
                No bulk imports performed yet.
              </Text>
            ) : (
              history.map(h => (
                <Card key={h.id} style={[styles.card, { backgroundColor: theme.colors.background }]}>
                  <Card.Content style={{ gap: 2 }}>
                    <Text variant="titleSmall" style={{ fontWeight: '700' }}>{h.filename}</Text>
                    <Text variant="bodySmall">
                      Imported: {h.imported_count} • Skipped Invalid: {h.invalid_count} • Auto-Approved: {h.auto_approved ? 'Yes' : 'No'}
                    </Text>
                    <Text variant="labelSmall" style={{ color: theme.colors.onSurfaceVariant }}>
                      By {h.imported_by_name || h.imported_by_email} • {new Date(h.created_at).toLocaleString()}
                    </Text>
                  </Card.Content>
                </Card>
              ))
            )}
          </FormSectionCard>
        </ResponsiveContainer>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: PALETTE.border,
  },
  errorPanel: {
    backgroundColor: PALETTE.errorSoft,
    padding: 12,
    borderRadius: 10,
    marginBottom: 10,
  },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  card: { borderRadius: 10, borderWidth: 1, borderColor: PALETTE.border, marginBottom: 8 },
});
