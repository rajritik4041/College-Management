import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { Button, Chip, HelperText, Switch, Text, TextInput, useTheme } from 'react-native-paper';
import { AppHeader } from '../../components/AppHeader';
import { ConfirmDialog, FormSectionCard, ResponsiveContainer, ResponsiveGrid } from '../../components/ResponsiveLayout';
import { adminApi, documentApi, systemOpsApi } from '../../services/api';
import { normalizeApiError } from '../../services/apiClient';
import { useT } from '../../store/i18nStore';
import { PALETTE } from '../../theme/theme';
import type { BackupLogItem } from '../../types';
import { triggerBinaryFileDownload } from '../../utils/downloadHelper';
import { pickPhotoFile } from '../../utils/filePicker';

export const AdminSystemBackupScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const theme = useTheme();
  const { t, tErr } = useT();
  const [health, setHealth] = useState<any>(null);
  const [backups, setBackups] = useState<BackupLogItem[]>([]);
  const [settingsMap, setSettingsMap] = useState<Record<string, any>>({});
  const [retentionDays, setRetentionDays] = useState('1825');
  const [restoreTarget, setRestoreTarget] = useState<BackupLogItem | null>(null);
  const [restoring, setRestoring] = useState(false);
  const [creatingBackup, setCreatingBackup] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const loadAll = useCallback(async () => {
    setErr('');
    try {
      const [h, b, s] = await Promise.all([
        systemOpsApi.getHealthMetrics(),
        systemOpsApi.listBackups(),
        adminApi.getSettings(),
      ]);
      setHealth(h);
      setBackups(b || []);
      const map: Record<string, any> = {};
      (s || []).forEach((item: any) => {
        map[item.key] = item.value;
      });
      setSettingsMap(map);
      if (map.data_retention_days != null) {
        setRetentionDays(String(map.data_retention_days));
      }
    } catch (e) {
      setErr(tErr(normalizeApiError(e).message));
    } finally {
      setRefreshing(false);
    }
  }, [tErr]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const toggleSetting = async (key: string) => {
    const nextVal = !Boolean(settingsMap[key]);
    setErr('');
    try {
      await adminApi.updateSetting(key, nextVal);
      setSettingsMap(p => ({ ...p, [key]: nextVal }));
      setMsg(`Updated setting ${key}.`);
    } catch (e) {
      setErr(tErr(normalizeApiError(e).message));
    }
  };

  const saveRetention = async () => {
    const days = Number(retentionDays);
    if (!Number.isFinite(days) || days < 30) {
      setErr('Data retention must be at least 30 days.');
      return;
    }
    setErr('');
    try {
      await adminApi.updateSetting('data_retention_days', days);
      setMsg(`Updated data retention policy to ${days} days.`);
    } catch (e) {
      setErr(tErr(normalizeApiError(e).message));
    }
  };

  const uploadCollegeLogo = async () => {
    setErr('');
    try {
      const picked = await pickPhotoFile();
      if (!picked) return;
      const doc = await documentApi.uploadDocument('college_logo', picked, undefined, undefined, {
        document_title: 'MCAET Institutional Logo',
      });
      await adminApi.updateSetting('college_logo_doc_id', doc.id);
      setSettingsMap(p => ({ ...p, college_logo_doc_id: doc.id }));
      setMsg('Institutional college logo uploaded & configured.');
    } catch (e) {
      setErr(tErr(normalizeApiError(e).message));
    }
  };

  const createBackup = async () => {
    setErr('');
    setMsg('');
    setCreatingBackup(true);
    try {
      const res = await systemOpsApi.createBackup();
      setMsg(`Private backup created: ${res.filename} (SHA-256 verified)`);
      await loadAll();
    } catch (e) {
      setErr(tErr(normalizeApiError(e).message));
    } finally {
      setCreatingBackup(false);
    }
  };

  const downloadBackup = async (bkp: BackupLogItem) => {
    setErr('');
    try {
      const file = await systemOpsApi.downloadBackupJson(bkp.id, bkp.filename);
      const ok = triggerBinaryFileDownload(file.buffer, file.contentType, file.filename);
      setMsg(ok ? `Downloaded ${bkp.filename}` : 'Archive ready on server.');
    } catch (e) {
      setErr(tErr(normalizeApiError(e).message));
    }
  };

  const confirmRestore = async () => {
    if (!restoreTarget) return;
    setErr('');
    setRestoring(true);
    try {
      await systemOpsApi.restoreBackup(restoreTarget.id, { confirm_restore: true });
      setMsg(`Restored backup ${restoreTarget.filename} with verified SHA-256 checksum.`);
      setRestoreTarget(null);
      await loadAll();
    } catch (e) {
      setErr(tErr(normalizeApiError(e).message));
    } finally {
      setRestoring(false);
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <AppHeader title={t('backup.title')} onBack={navigation.canGoBack() ? () => navigation.goBack() : undefined} rightActionIcon="refresh" onRightAction={loadAll} />
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadAll(); }} />}
      >
        <ResponsiveContainer size="medium">
          {err ? <HelperText type="error" visible>{err}</HelperText> : null}
          {msg ? <HelperText type="info" visible style={{ color: PALETTE.success }}>{msg}</HelperText> : null}

          <FormSectionCard title={t('backup.healthMetrics')}>
            {health ? (
              <>
                <ResponsiveGrid columns={4}>
                  <Chip icon={health.database_connected ? 'check-circle' : 'alert'}>
                    MongoDB: {health.database_connected ? `OK (${health.database_latency_ms} ms)` : 'Down'}
                  </Chip>
                  <Chip>Cloudinary: {health.integrations?.cloudinary_configured ? 'Active' : 'Stub'}</Chip>
                  <Chip>Resend Email: {health.integrations?.resend_email_configured ? 'Active' : 'Stub'}</Chip>
                  <Chip>Users: {health.collection_counts?.users ?? 0}</Chip>
                </ResponsiveGrid>
                <View style={styles.chipRow}>
                  {Object.entries(health.collection_counts || {}).map(([col, cnt]) => (
                    <Chip key={col} compact>{col}: {String(cnt)}</Chip>
                  ))}
                </View>
              </>
            ) : (
              <Text style={styles.muted}>{t('common.loading')}</Text>
            )}
          </FormSectionCard>

          <FormSectionCard title="Institutional Rules & Retention Settings">
            <View style={styles.switchRow}>
              <Text>Require Admin Approval for Students</Text>
              <Switch
                value={Boolean(settingsMap.require_admin_approval_for_student)}
                onValueChange={() => toggleSetting('require_admin_approval_for_student')}
              />
            </View>
            <View style={styles.switchRow}>
              <Text>Require Admin Approval for Faculty</Text>
              <Switch
                value={Boolean(settingsMap.require_admin_approval_for_faculty)}
                onValueChange={() => toggleSetting('require_admin_approval_for_faculty')}
              />
            </View>
            <View style={styles.rowGap}>
              <TextInput
                mode="outlined"
                label="Data Retention Policy (Days)"
                keyboardType="numeric"
                value={retentionDays}
                onChangeText={setRetentionDays}
                style={{ flex: 1 }}
              />
              <Button mode="contained-tonal" onPress={saveRetention}>{t('common.save')}</Button>
            </View>
            <Button mode="outlined" icon="image" style={{ marginTop: 10 }} onPress={uploadCollegeLogo}>
              {settingsMap.college_logo_doc_id ? 'Update Official College Logo' : 'Upload Official College Logo'}
            </Button>
          </FormSectionCard>

          <FormSectionCard
            title="Private Admin Database Backups"
            subtitle="Stored outside public endpoints with SHA-256 verification and audit trail."
            rightElement={
              <Button mode="contained" loading={creatingBackup} disabled={creatingBackup} onPress={createBackup}>
                {t('backup.createNow')}
              </Button>
            }
          >
            {backups.length === 0 ? (
              <Text style={styles.muted}>{t('common.noData')}</Text>
            ) : (
              backups.map(b => (
                <View key={b.id} style={styles.itemCard}>
                  <Text style={styles.bold}>{b.filename}</Text>
                  <Text style={styles.meta}>Size: {b.file_size_bytes} bytes • Restores: {b.restore_count}</Text>
                  <Text style={styles.meta} numberOfLines={1}>SHA-256: {b.sha256_checksum}</Text>
                  <View style={[styles.rowGap, { marginTop: 8 }]}>
                    <Button mode="outlined" icon="download" onPress={() => downloadBackup(b)}>
                      {t('common.download')}
                    </Button>
                    <Button mode="contained-tonal" icon="backup-restore" onPress={() => setRestoreTarget(b)}>
                      {t('backup.restore')}
                    </Button>
                  </View>
                </View>
              ))
            )}
          </FormSectionCard>

          <ConfirmDialog
            visible={Boolean(restoreTarget)}
            title="Confirm Database Restore"
            message={`Restore snapshot "${restoreTarget?.filename || ''}"? Archive SHA-256 checksum will be verified before restoring collections.`}
            confirmLabel="Verify & Restore"
            confirmColor={PALETTE.error}
            loading={restoring}
            onConfirm={confirmRestore}
            onDismiss={() => setRestoreTarget(null)}
          />
        </ResponsiveContainer>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { padding: 16, paddingBottom: 32 },
  chipRow: { flexDirection: 'row', gap: 6, flexWrap: 'wrap', marginTop: 10 },
  switchRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 6 },
  rowGap: { flexDirection: 'row', gap: 8, alignItems: 'center', marginTop: 8, flexWrap: 'wrap' },
  muted: { color: PALETTE.textSecondary, textAlign: 'center', marginVertical: 10 },
  itemCard: { backgroundColor: '#F8FAFC', borderRadius: 10, padding: 12, marginBottom: 10, borderWidth: 1, borderColor: '#E2E8F0' },
  bold: { fontWeight: '700' },
  meta: { color: PALETTE.textSecondary, fontSize: 12, marginTop: 2 },
});
