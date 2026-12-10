import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { Button, Chip, HelperText, Text, TextInput } from 'react-native-paper';
import { AppHeader } from '../../components/AppHeader';
import {
  ConfirmDialog,
  FormSectionCard,
  ResponsiveContainer,
  ResponsiveGrid,
  StatKpiCard,
  SubItemCard,
  SwitchRow,
  useScrollBottomPadding,
} from '../../components/ResponsiveLayout';
import { adminApi, documentApi, systemOpsApi } from '../../services/api';
import { normalizeApiError } from '../../services/apiClient';
import { useT } from '../../store/i18nStore';
import { useAppColors } from '../../theme/theme';
import type { BackupLogItem } from '../../types';
import { triggerBinaryFileDownload } from '../../utils/downloadHelper';
import { pickPhotoFile } from '../../utils/filePicker';

export const AdminSystemBackupScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const colors = useAppColors();
  const bottomPadding = useScrollBottomPadding();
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
    const nextVal = !settingsMap[key];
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
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <AppHeader
        title={t('backup.title')}
        onBack={navigation.canGoBack() ? () => navigation.goBack() : undefined}
        rightActionIcon="refresh"
        onRightAction={loadAll}
      />
      <ScrollView
        contentContainerStyle={{ paddingBottom: bottomPadding }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadAll(); }} />}>
        <ResponsiveContainer size="medium">
          {err ? <HelperText type="error" visible>{err}</HelperText> : null}
          {msg ? <HelperText type="info" visible style={{ color: colors.success }}>{msg}</HelperText> : null}

          <FormSectionCard title={t('backup.healthMetrics')}>
            {health ? (
              <>
                <ResponsiveGrid columns={4} minItemWidth={145}>
                  <StatKpiCard
                    label="MongoDB Status"
                    value={health.database_connected ? `${health.database_latency_ms} ms` : 'Down'}
                    icon={health.database_connected ? 'database-check' : 'database-alert'}
                    accentColor={health.database_connected ? colors.success : colors.error}
                  />
                  <StatKpiCard
                    label="Cloudinary"
                    value={health.integrations?.cloudinary_configured ? 'Active' : 'Stub'}
                    icon="cloud-check-outline"
                    accentColor={health.integrations?.cloudinary_configured ? colors.success : colors.warning}
                  />
                  <StatKpiCard
                    label="Resend Email"
                    value={health.integrations?.resend_email_configured ? 'Active' : 'Stub'}
                    icon="email-check-outline"
                    accentColor={health.integrations?.resend_email_configured ? colors.success : colors.warning}
                  />
                  <StatKpiCard
                    label="Registered Users"
                    value={health.collection_counts?.users ?? 0}
                    icon="account-group-outline"
                    accentColor={colors.primary}
                  />
                </ResponsiveGrid>
                <View style={styles.chipRow}>
                  {Object.entries(health.collection_counts || {}).map(([col, cnt]) => (
                    <Chip key={col} compact>{col}: {String(cnt)}</Chip>
                  ))}
                </View>
              </>
            ) : (
              <Text style={[styles.muted, { color: colors.textSecondary }]}>{t('common.loading')}</Text>
            )}
          </FormSectionCard>

          <FormSectionCard title="Institutional Rules & Retention Settings">
            <SwitchRow
              label="Require Admin Approval for Students"
              value={Boolean(settingsMap.require_admin_approval_for_student)}
              onValueChange={() => toggleSetting('require_admin_approval_for_student')}
            />
            <SwitchRow
              label="Require Admin Approval for Faculty"
              value={Boolean(settingsMap.require_admin_approval_for_faculty)}
              onValueChange={() => toggleSetting('require_admin_approval_for_faculty')}
            />
            <View style={styles.rowGap}>
              <TextInput
                mode="outlined"
                label="Data Retention Policy (Days)"
                keyboardType="numeric"
                value={retentionDays}
                onChangeText={setRetentionDays}
                style={styles.retentionInput}
              />
              <Button mode="contained-tonal" onPress={saveRetention}>{t('common.save')}</Button>
            </View>
            <Button mode="outlined" icon="image" style={styles.logoBtn} onPress={uploadCollegeLogo}>
              {settingsMap.college_logo_doc_id ? 'Update Official College Logo' : 'Upload Official College Logo'}
            </Button>
          </FormSectionCard>

          <FormSectionCard
            title="Private Admin Database Backups"
            subtitle="Stored outside public endpoints with SHA-256 verification and audit trail."
            rightElement={
              <Button mode="contained" buttonColor={colors.primary} textColor="#FFFFFF" loading={creatingBackup} disabled={creatingBackup} onPress={createBackup}>
                {t('backup.createNow')}
              </Button>
            }>
            {backups.length === 0 ? (
              <Text style={[styles.muted, { color: colors.textSecondary }]}>{t('common.noData')}</Text>
            ) : (
              backups.map(b => (
                <SubItemCard key={b.id}>
                  <Text style={[styles.bold, { color: colors.textMain }]}>{b.filename}</Text>
                  <Text style={[styles.meta, { color: colors.textSecondary }]}>Size: {b.file_size_bytes} bytes • Restores: {b.restore_count}</Text>
                  <Text style={[styles.meta, { color: colors.textSecondary }]} numberOfLines={1}>SHA-256: {b.sha256_checksum}</Text>
                  <View style={styles.rowGap}>
                    <Button mode="outlined" icon="download" onPress={() => downloadBackup(b)}>
                      {t('common.download')}
                    </Button>
                    <Button mode="contained-tonal" icon="backup-restore" onPress={() => setRestoreTarget(b)}>
                      {t('backup.restore')}
                    </Button>
                  </View>
                </SubItemCard>
              ))
            )}
          </FormSectionCard>

          <ConfirmDialog
            visible={Boolean(restoreTarget)}
            title="Confirm Database Restore"
            message={`Restore snapshot "${restoreTarget?.filename || ''}"? Archive SHA-256 checksum will be verified before restoring collections.`}
            confirmLabel="Verify & Restore"
            confirmColor={colors.error}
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
  chipRow: { flexDirection: 'row', gap: 6, flexWrap: 'wrap', marginTop: 12 },
  rowGap: { flexDirection: 'row', gap: 8, alignItems: 'center', marginTop: 10, flexWrap: 'wrap' },
  retentionInput: { flex: 1, minWidth: 160 },
  logoBtn: { marginTop: 12 },
  muted: { textAlign: 'center', marginVertical: 10 },
  bold: { fontWeight: '700' },
  meta: { fontSize: 12, marginTop: 2 },
});
