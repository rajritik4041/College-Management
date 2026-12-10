import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, Card, Dialog, HelperText, Portal, SegmentedButtons, Text, TextInput } from 'react-native-paper';
import { AppHeader } from '../../components/AppHeader';
import { OptionSelector } from '../../components/OptionSelector';
import {
  FormSectionCard,
  ResponsiveContainer,
  ResponsiveGrid,
  ResponsiveTabBar,
  useScrollBottomPadding,
} from '../../components/ResponsiveLayout';
import { StatusBadge } from '../../components/StatusBadge';
import { attendanceApi } from '../../services/api';
import { normalizeApiError } from '../../services/apiClient';
import { useAuthStore } from '../../store/authStore';
import { RADII, useAppColors } from '../../theme/theme';
import type { AttendanceRosterStudent } from '../../types';

export const FacultyAttendanceScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const colors = useAppColors();
  const bottomPadding = useScrollBottomPadding();
  const catalog = useAuthStore(s => s.catalog);
  const loadCatalog = useAuthStore(s => s.loadCatalog);

  const [dept, setDept] = useState('CSE');
  const [prog, setProg] = useState('BTECH_CSE');
  const [semester, setSemester] = useState('1');
  const [section, setSection] = useState('A');
  const [subjectCode, setSubjectCode] = useState('CS101');
  const [subjectName, setSubjectName] = useState('Programming in Python');
  const [attDate, setAttDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [sessionLabel, setSessionLabel] = useState('Regular');

  const [roster, setRoster] = useState<AttendanceRosterStudent[]>([]);
  const [marks, setMarks] = useState<Record<string, 'present' | 'absent'>>({});
  const [loadingRoster, setLoadingRoster] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [editStudent, setEditStudent] = useState<AttendanceRosterStudent | null>(null);
  const [editStatus, setEditStatus] = useState<'present' | 'absent'>('present');
  const [editReason, setEditReason] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');

  useEffect(() => {
    if (!catalog) loadCatalog();
  }, [catalog, loadCatalog]);

  const loadRoster = async () => {
    setErr('');
    setMsg('');
    setLoadingRoster(true);
    try {
      const list = await attendanceApi.getRoster({
        department_code: dept,
        programme_code: prog,
        semester_number: Number(semester),
        section_name: section,
        subject_code: subjectCode.trim(),
        attendance_date: attDate.trim(),
        session_label: sessionLabel.trim() || 'Regular',
      });
      setRoster(list);
      const initial: Record<string, 'present' | 'absent'> = {};
      list.forEach(st => {
        if (!st.existing_record_id) {
          initial[st.student_id] = 'present';
        }
      });
      setMarks(initial);
    } catch (e) {
      setErr(normalizeApiError(e).message);
      setRoster([]);
    } finally {
      setLoadingRoster(false);
    }
  };

  const handleMarkAllUnrecorded = async () => {
    const unmarked = roster.filter(st => !st.existing_record_id);
    if (unmarked.length === 0) {
      setErr('All students in this roster already have attendance marked for this session.');
      return;
    }
    setSubmitting(true);
    setErr('');
    setMsg('');
    try {
      const res = await attendanceApi.mark({
        department_code: dept,
        programme_code: prog,
        semester_number: Number(semester),
        section_name: section,
        subject_code: subjectCode.trim(),
        subject_name: subjectName.trim(),
        attendance_date: attDate.trim(),
        session_label: sessionLabel.trim() || 'Regular',
        entries: unmarked.map(st => ({
          student_id: st.student_id,
          status: marks[st.student_id] || 'present',
        })),
      });
      setMsg(`Attendance recorded cleanly for ${res.marked_count} student(s).`);
      await loadRoster();
    } catch (e) {
      setErr(normalizeApiError(e).message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveEdit = async () => {
    if (!editStudent?.existing_record_id) return;
    if (editReason.trim().length < 3) {
      setErr('Please provide an audit reason (min 3 chars) to modify attendance.');
      return;
    }
    setSavingEdit(true);
    setErr('');
    try {
      await attendanceApi.update(editStudent.existing_record_id, {
        status: editStatus,
        reason: editReason.trim(),
      });
      setMsg(`Updated attendance for ${editStudent.full_name} with audit trail.`);
      setEditStudent(null);
      await loadRoster();
    } catch (e) {
      setErr(normalizeApiError(e).message);
    } finally {
      setSavingEdit(false);
    }
  };

  const deptOptions = (catalog?.departments || []).map(d => ({ label: `${d.name} (${d.code})`, value: d.code }));
  const progOptions = (catalog?.programmes || [])
    .filter(p => !dept || p.department_code === dept)
    .map(p => ({ label: p.name, value: p.code }));

  const unmarkedCount = roster.filter(s => !s.existing_record_id).length;

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <AppHeader title="Mark Subject Attendance" onBack={navigation.canGoBack() ? () => navigation.goBack() : undefined} />
      <ScrollView contentContainerStyle={{ paddingBottom: bottomPadding }} keyboardShouldPersistTaps="handled">
        <ResponsiveContainer size="wide">
          <FormSectionCard
            title="1. Select Assigned Class & Subject"
            subtitle="Only approved students within your assigned department, programme, and section load here.">
            <ResponsiveGrid columns={3} minItemWidth={225}>
              <OptionSelector label="Department" value={dept} options={deptOptions} onSelect={setDept} />
              <OptionSelector label="Programme" value={prog} options={progOptions} onSelect={setProg} />
              <OptionSelector
                label="Semester"
                value={semester}
                options={[1, 2, 3, 4, 5, 6, 7, 8].map(n => ({ label: `Semester ${n}`, value: String(n) }))}
                onSelect={setSemester}
              />
              <OptionSelector
                label="Section"
                value={section}
                options={['A', 'B', 'C'].map(s => ({ label: `Section ${s}`, value: s }))}
                onSelect={setSection}
              />
              <TextInput mode="outlined" label="Subject Code" value={subjectCode} onChangeText={setSubjectCode} />
              <TextInput mode="outlined" label="Subject Name" value={subjectName} onChangeText={setSubjectName} />
              <TextInput mode="outlined" label="Date (YYYY-MM-DD)" value={attDate} onChangeText={setAttDate} />
              <TextInput mode="outlined" label="Session Label (e.g. Regular / Lab)" value={sessionLabel} onChangeText={setSessionLabel} />
            </ResponsiveGrid>
            <Button
              mode="contained"
              icon="account-search"
              buttonColor={colors.primary}
              textColor="#FFFFFF"
              loading={loadingRoster}
              onPress={loadRoster}
              style={styles.loadBtn}>
              Load Class Roster
            </Button>
            {err ? <HelperText type="error">{err}</HelperText> : null}
            {msg ? <Text style={[styles.successMsg, { color: colors.success }]}>{msg}</Text> : null}
          </FormSectionCard>

          {roster.length > 0 && (
            <FormSectionCard
              title={`2. Class Roster (${roster.length} Students)`}
              subtitle="Toggle Present / Absent for unmarked students, or audit-edit existing entries.">
              {roster.map(st => (
                <Card key={st.student_id} style={[styles.rowCard, { backgroundColor: colors.surfaceMuted, borderColor: colors.border }]}>
                  <Card.Content style={styles.stRow}>
                    <View style={styles.stInfo}>
                      <Text variant="titleSmall" style={[styles.stName, { color: colors.textMain }]}>{st.full_name}</Text>
                      <Text variant="bodySmall" style={{ color: colors.textSecondary }}>{st.enrollment_number}</Text>
                    </View>
                    {st.existing_record_id ? (
                      <View style={styles.existingActions}>
                        <StatusBadge status={st.existing_status === 'present' ? 'approved' : 'rejected'} />
                        <Button
                          compact
                          mode="outlined"
                          onPress={() => {
                            setEditStudent(st);
                            setEditStatus(st.existing_status || 'present');
                            setEditReason('');
                          }}>
                          Edit
                        </Button>
                      </View>
                    ) : (
                      <ResponsiveTabBar
                        value={marks[st.student_id] || 'present'}
                        onValueChange={v => setMarks(prev => ({ ...prev, [st.student_id]: v as 'present' | 'absent' }))}
                        options={[
                          { value: 'present', label: 'Present' },
                          { value: 'absent', label: 'Absent' },
                        ]}
                        style={styles.attToggle}
                      />
                    )}
                  </Card.Content>
                </Card>
              ))}

              {unmarkedCount > 0 && (
                <Button
                  mode="contained"
                  icon="check-circle-outline"
                  buttonColor={colors.success}
                  textColor="#FFFFFF"
                  loading={submitting}
                  disabled={submitting}
                  onPress={handleMarkAllUnrecorded}
                  style={styles.submitBtn}>
                  Submit Attendance ({unmarkedCount} Student{unmarkedCount === 1 ? '' : 's'})
                </Button>
              )}
            </FormSectionCard>
          )}
        </ResponsiveContainer>
      </ScrollView>

      <Portal>
        <Dialog visible={Boolean(editStudent)} onDismiss={() => setEditStudent(null)} style={styles.dialog}>
          <Dialog.Title style={{ color: colors.primary, fontWeight: '700' }}>Update Attendance (Audit Logged)</Dialog.Title>
          <Dialog.Content style={styles.dialogBody}>
            <Text variant="bodyMedium" style={{ color: colors.textMain }}>{editStudent?.full_name} ({editStudent?.enrollment_number})</Text>
            <SegmentedButtons
              value={editStatus}
              onValueChange={v => setEditStatus(v as 'present' | 'absent')}
              buttons={[
                { value: 'present', label: 'Present' },
                { value: 'absent', label: 'Absent' },
              ]}
            />
            <TextInput
              mode="outlined"
              label="Reason for Update *"
              placeholder="e.g. Medical leave verified"
              value={editReason}
              onChangeText={setEditReason}
            />
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setEditStudent(null)}>Cancel</Button>
            <Button mode="contained" buttonColor={colors.primary} textColor="#FFFFFF" loading={savingEdit} onPress={handleSaveEdit}>
              Save Audit Update
            </Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  loadBtn: { marginTop: 12 },
  successMsg: { fontWeight: '600', marginTop: 6 },
  rowCard: { borderRadius: RADII.sm + 2, borderWidth: 1, marginBottom: 8 },
  stRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' },
  stInfo: { flex: 1, minWidth: 160 },
  stName: { fontWeight: '700' },
  existingActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  attToggle: { minWidth: 170, marginBottom: 0 },
  submitBtn: { marginTop: 10 },
  dialog: { maxWidth: 460, alignSelf: 'center', width: '92%' },
  dialogBody: { gap: 10 },
});
