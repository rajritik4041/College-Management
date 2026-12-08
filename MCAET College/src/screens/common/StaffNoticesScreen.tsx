import React, { useCallback, useEffect, useState } from 'react';
import { Linking, ScrollView, StyleSheet, View } from 'react-native';
import { Button, Card, Chip, HelperText, Switch, Text, TextInput, useTheme } from 'react-native-paper';
import { AppHeader } from '../../components/AppHeader';
import { OptionSelector } from '../../components/OptionSelector';
import { ConfirmDialog, FormSectionCard, ResponsiveContainer, ResponsiveGrid } from '../../components/ResponsiveLayout';
import { documentApi, noticeApi } from '../../services/api';
import { normalizeApiError } from '../../services/apiClient';
import { useAuthStore } from '../../store/authStore';
import { PALETTE } from '../../theme/theme';
import type { NoticeItem } from '../../types';
import { pickDocumentFile, PickedFile } from '../../utils/filePicker';

export const StaffNoticesScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const theme = useTheme();
  const user = useAuthStore(s => s.user);
  const catalog = useAuthStore(s => s.catalog);
  const loadCatalog = useAuthStore(s => s.loadCatalog);

  const isAdmin = user?.role === 'admin';

  const [notices, setNotices] = useState<NoticeItem[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [category, setCategory] = useState<'general' | 'important' | 'examination' | 'academic'>('general');
  const [audience, setAudience] = useState(isAdmin ? 'all_students' : 'department');
  const [targetDept, setTargetDept] = useState('CSE');
  const [targetProg, setTargetProg] = useState('');
  const [targetSem, setTargetSem] = useState('');
  const [targetSec, setTargetSec] = useState('');
  const [isPinned, setIsPinned] = useState(false);
  const [isPublished, setIsPublished] = useState(true);
  const [publishAt, setPublishAt] = useState('');
  const [expiresAt, setExpiresAt] = useState('');
  const [pickedFile, setPickedFile] = useState<PickedFile | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<NoticeItem | null>(null);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');

  const load = useCallback(async () => {
    try {
      const res = await noticeApi.list({ page_size: 60 });
      setNotices(res.items || []);
    } catch (e) {
      setErr(normalizeApiError(e).message);
    }
  }, []);

  useEffect(() => {
    if (!catalog) loadCatalog();
    load();
  }, [catalog, loadCatalog, load]);

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setContent('');
    setCategory('general');
    setAudience(isAdmin ? 'all_students' : 'department');
    setTargetDept('CSE');
    setTargetProg('');
    setTargetSem('');
    setTargetSec('');
    setIsPinned(false);
    setIsPublished(true);
    setPublishAt('');
    setExpiresAt('');
    setPickedFile(null);
  };

  const handleSave = async () => {
    setErr('');
    setMsg('');
    if (title.trim().length < 3 || content.trim().length < 5) {
      setErr('Title and notice content are required.');
      return;
    }
    setSaving(true);
    try {
      let attachmentDocId: string | undefined;
      if (pickedFile) {
        const up = await documentApi.uploadDocument('notice_attachment', pickedFile);
        attachmentDocId = up.id;
      }

      const payload: Record<string, any> = {
        title: title.trim(),
        content: content.trim(),
        category,
        target_audience: audience,
        target_departments: targetDept.trim() ? targetDept.split(',').map(s => s.trim().toUpperCase()) : [],
        target_programmes: targetProg.trim() ? targetProg.split(',').map(s => s.trim().toUpperCase()) : [],
        target_semesters: targetSem.trim()
          ? targetSem.split(',').map(s => Number(s.trim())).filter(n => n >= 1 && n <= 8)
          : [],
        target_sections: targetSec.trim() ? targetSec.split(',').map(s => s.trim().toUpperCase()) : [],
        is_pinned: isPinned,
        is_published: isPublished,
        publish_at: publishAt.trim() || undefined,
        expires_at: expiresAt.trim() || undefined,
        ...(attachmentDocId ? { attachment_doc_id: attachmentDocId } : {}),
      };

      if (editingId) {
        await noticeApi.update(editingId, payload);
        setMsg('Notice updated successfully.');
      } else {
        await noticeApi.create(payload);
        setMsg(isPublished ? 'Notice created & targeted users notified.' : 'Draft notice saved.');
      }
      resetForm();
      await load();
    } catch (e) {
      setErr(normalizeApiError(e).message);
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (n: NoticeItem) => {
    setEditingId(n.id);
    setTitle(n.title);
    setContent(n.content);
    setCategory(n.category);
    setAudience(n.target_audience);
    setTargetDept((n.target_departments || []).join(', '));
    setTargetProg((n.target_programmes || []).join(', '));
    setTargetSem((n.target_semesters || []).join(', '));
    setTargetSec((n.target_sections || []).join(', '));
    setIsPinned(Boolean(n.is_pinned));
    setIsPublished(Boolean(n.is_published));
    setPublishAt(n.publish_at || '');
    setExpiresAt(n.expires_at || '');
  };

  const audienceOptions = isAdmin
    ? [
        { label: 'All Students', value: 'all_students' },
        { label: 'Specific Department', value: 'department' },
        { label: 'Specific Programme', value: 'programme' },
        { label: 'Specific Semester', value: 'semester' },
        { label: 'Specific Section', value: 'section' },
        { label: 'Faculty Members', value: 'faculty' },
      ]
    : [
        { label: 'Assigned Department', value: 'department' },
        { label: 'Assigned Programme', value: 'programme' },
        { label: 'Assigned Semester', value: 'semester' },
        { label: 'Assigned Section', value: 'section' },
      ];

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <AppHeader
        title={isAdmin ? 'Admin Notice Management' : 'Faculty Scoped Notices'}
        onBack={navigation.canGoBack() ? () => navigation.goBack() : undefined}
      />
      <ScrollView contentContainerStyle={{ paddingBottom: 32 }} keyboardShouldPersistTaps="handled">
        <ResponsiveContainer size="wide">
          <FormSectionCard
            title={editingId ? 'Edit Notice' : 'Create & Schedule Notice'}
            subtitle={
              isAdmin
                ? 'Target all students, faculty, or specific cohorts with optional scheduling, expiry, pinning, and PDF attachments.'
                : 'Publish circulars strictly within your assigned department, programme, year, and section scopes.'
            }>
            <ResponsiveGrid>
              <TextInput mode="outlined" label="Notice Title *" value={title} onChangeText={setTitle} />
              <OptionSelector
                label="Category"
                value={category}
                options={[
                  { label: 'General', value: 'general' },
                  { label: 'Important Announcement', value: 'important' },
                  { label: 'Examination Notification', value: 'examination' },
                  { label: 'Academic Notice', value: 'academic' },
                ]}
                onSelect={v => setCategory(v as any)}
              />
              <OptionSelector label="Target Audience" value={audience} options={audienceOptions} onSelect={setAudience} />
              {audience !== 'all_students' && audience !== 'faculty' ? (
                <TextInput
                  mode="outlined"
                  label="Departments (comma e.g. CSE, AE)"
                  value={targetDept}
                  onChangeText={setTargetDept}
                />
              ) : null}
              {audience === 'programme' || audience === 'semester' || audience === 'section' ? (
                <TextInput
                  mode="outlined"
                  label="Programmes (comma e.g. BTECH_CSE)"
                  value={targetProg}
                  onChangeText={setTargetProg}
                />
              ) : null}
              {audience === 'semester' || audience === 'section' ? (
                <TextInput
                  mode="outlined"
                  label="Semesters (comma e.g. 1, 3)"
                  value={targetSem}
                  onChangeText={setTargetSem}
                />
              ) : null}
              {audience === 'section' ? (
                <TextInput mode="outlined" label="Sections (comma e.g. A, B)" value={targetSec} onChangeText={setTargetSec} />
              ) : null}
              <TextInput
                mode="outlined"
                label="Schedule Publish (Optional YYYY-MM-DD)"
                value={publishAt}
                onChangeText={setPublishAt}
              />
              <TextInput
                mode="outlined"
                label="Expiry Date (Optional YYYY-MM-DD)"
                value={expiresAt}
                onChangeText={setExpiresAt}
              />
            </ResponsiveGrid>

            <TextInput
              mode="outlined"
              label="Notice Body Content *"
              multiline
              numberOfLines={3}
              value={content}
              onChangeText={setContent}
              style={{ marginTop: 10 }}
            />

            <View style={styles.toggleRow}>
              <View style={styles.switchItem}>
                <Text variant="bodySmall">Pin Notice</Text>
                <Switch value={isPinned} onValueChange={setIsPinned} />
              </View>
              <View style={styles.switchItem}>
                <Text variant="bodySmall">Publish Immediately</Text>
                <Switch value={isPublished} onValueChange={setIsPublished} />
              </View>
              <Button
                mode="outlined"
                icon="file-pdf-box"
                onPress={async () => {
                  const p = await pickDocumentFile();
                  if (p) setPickedFile(p);
                }}>
                {pickedFile ? `PDF: ${pickedFile.name}` : 'Attach PDF / Document'}
              </Button>
            </View>

            {err ? <HelperText type="error">{err}</HelperText> : null}
            {msg ? <Text style={{ color: PALETTE.success, fontWeight: '600', marginTop: 4 }}>{msg}</Text> : null}

            <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
              <Button mode="contained" buttonColor={PALETTE.primary} loading={saving} disabled={saving} onPress={handleSave}>
                {editingId ? 'Save Notice Changes' : 'Create Notice'}
              </Button>
              {editingId ? (
                <Button mode="outlined" onPress={resetForm}>
                  Cancel Edit
                </Button>
              ) : null}
            </View>
          </FormSectionCard>

          <FormSectionCard title={`Managed Notices (${notices.length})`}>
            {notices.map(item => (
              <Card key={item.id} style={[styles.card, { backgroundColor: theme.colors.background }]}>
                <Card.Content style={{ gap: 6 }}>
                  <View style={styles.row}>
                    <Text variant="titleSmall" style={{ fontWeight: '700', flex: 1 }}>
                      {item.is_pinned ? '📌 ' : ''}
                      {item.title}
                    </Text>
                    <View style={{ flexDirection: 'row', gap: 4 }}>
                      <Chip compact>{item.category.toUpperCase()}</Chip>
                      <Chip compact>{item.is_published ? (item.is_scheduled ? 'SCHEDULED' : 'LIVE') : 'DRAFT'}</Chip>
                    </View>
                  </View>
                  <Text variant="bodySmall">{item.content}</Text>
                  <Text variant="labelSmall" style={{ color: theme.colors.onSurfaceVariant }}>
                    Target: {item.target_audience} {(item.target_departments || []).join(',')} {(item.target_semesters || []).join(',')}
                    {item.expires_at ? ` • Expires ${item.expires_at.slice(0, 10)}` : ''}
                  </Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 }}>
                    <Button compact mode="outlined" onPress={() => startEdit(item)}>
                      Edit
                    </Button>
                    {!item.is_published && (
                      <Button compact mode="contained" buttonColor={PALETTE.success} onPress={() => noticeApi.publish(item.id).then(load)}>
                        Publish Now
                      </Button>
                    )}
                    {item.attachment_doc_id && (
                      <Button
                        compact
                        mode="text"
                        onPress={async () => {
                          const r = await noticeApi.getAttachmentUrl(item.id);
                          Linking.openURL(r.access_url);
                        }}>
                        Attachment
                      </Button>
                    )}
                    <Button compact mode="text" textColor={PALETTE.error} onPress={() => setDeleteTarget(item)}>
                      Delete
                    </Button>
                  </View>
                </Card.Content>
              </Card>
            ))}
          </FormSectionCard>
        </ResponsiveContainer>
      </ScrollView>

      <ConfirmDialog
        visible={Boolean(deleteTarget)}
        title="Delete Notice?"
        message={`Permanently delete notice "${deleteTarget?.title || ''}"?`}
        confirmColor={PALETTE.error}
        confirmLabel="Delete"
        onConfirm={async () => {
          if (deleteTarget) {
            await noticeApi.remove(deleteTarget.id);
            setDeleteTarget(null);
            load();
          }
        }}
        onDismiss={() => setDeleteTarget(null)}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  toggleRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 14, marginTop: 12 },
  switchItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  card: { borderRadius: 10, borderWidth: 1, borderColor: PALETTE.border, marginBottom: 10 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
});
