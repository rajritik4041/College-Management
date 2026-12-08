import React, { useCallback, useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, Card, Chip, HelperText, SegmentedButtons, Text, TextInput, useTheme } from 'react-native-paper';
import { AppHeader } from '../../components/AppHeader';
import { OptionSelector } from '../../components/OptionSelector';
import { FormSectionCard, ResponsiveContainer, ResponsiveGrid } from '../../components/ResponsiveLayout';
import { calendarApi, timetableApi } from '../../services/api';
import { normalizeApiError } from '../../services/apiClient';
import { useAuthStore } from '../../store/authStore';
import { PALETTE } from '../../theme/theme';
import type { CalendarEventItem, TimetableSlotItem } from '../../types';

export const AdminCalendarTimetableScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const theme = useTheme();
  const catalog = useAuthStore(s => s.catalog);
  const loadCatalog = useAuthStore(s => s.loadCatalog);
  const [tab, setTab] = useState<'calendar' | 'timetable'>('calendar');

  // Calendar state
  const [events, setEvents] = useState<CalendarEventItem[]>([]);
  const [evTitle, setEvTitle] = useState('');
  const [evType, setEvType] = useState('examination');
  const [evSession, setEvSession] = useState('2026-27');
  const [evStart, setEvStart] = useState('2026-12-20');
  const [evEnd, setEvEnd] = useState('2026-12-30');
  const [evDept, setEvDept] = useState('');
  const [evSem, setEvSem] = useState('');
  const [evDesc, setEvDesc] = useState('');

  // Timetable state
  const [slots, setSlots] = useState<TimetableSlotItem[]>([]);
  const [facultyList, setFacultyList] = useState<any[]>([]);
  const [ttDept, setTtDept] = useState('CSE');
  const [ttProg, setTtProg] = useState('BTECH_CSE');
  const [ttSem, setTtSem] = useState('1');
  const [ttSec, setTtSec] = useState('A');
  const [ttSession, setTtSession] = useState('2026-27');
  const [ttSubCode, setTtSubCode] = useState('');
  const [ttSubName, setTtSubName] = useState('');
  const [ttFacultyId, setTtFacultyId] = useState('');
  const [ttRoom, setTtRoom] = useState('Room-101');
  const [ttDay, setTtDay] = useState('Monday');
  const [ttStart, setTtStart] = useState('09:00');
  const [ttEnd, setTtEnd] = useState('10:00');

  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');

  const loadAll = useCallback(async () => {
    try {
      const [cals, tts, facs] = await Promise.all([
        calendarApi.list(),
        timetableApi.listAdmin(),
        timetableApi.getFacultyOptions(),
      ]);
      setEvents(cals);
      setSlots(tts);
      setFacultyList(facs);
      if (facs.length > 0 && !ttFacultyId) {
        setTtFacultyId(facs[0].id);
      }
    } catch (e) {
      setErr(normalizeApiError(e).message);
    }
  }, [ttFacultyId]);

  useEffect(() => {
    if (!catalog) loadCatalog();
    loadAll();
  }, [catalog, loadCatalog, loadAll]);

  const handleAddEvent = async () => {
    setErr('');
    setMsg('');
    try {
      await calendarApi.create({
        title: evTitle.trim(),
        description: evDesc.trim(),
        event_type: evType,
        academic_session: evSession.trim(),
        start_date: evStart.trim(),
        end_date: evEnd.trim() || evStart.trim(),
        department_code: evDept || undefined,
        semester_number: evSem ? Number(evSem) : undefined,
        notify_users: true,
      });
      setEvTitle('');
      setEvDesc('');
      setMsg('Academic calendar event added.');
      await loadAll();
    } catch (e) {
      setErr(normalizeApiError(e).message);
    }
  };

  const handleAddSlot = async () => {
    setErr('');
    setMsg('');
    try {
      await timetableApi.create({
        department_code: ttDept,
        programme_code: ttProg,
        semester_number: Number(ttSem),
        section_name: ttSec,
        academic_session: ttSession.trim(),
        subject_code: ttSubCode.trim(),
        subject_name: ttSubName.trim(),
        faculty_id: ttFacultyId,
        classroom: ttRoom.trim(),
        day_of_week: ttDay,
        start_time: ttStart.trim(),
        end_time: ttEnd.trim(),
      });
      setTtSubCode('');
      setTtSubName('');
      setMsg('Timetable slot created (verified conflict-free).');
      await loadAll();
    } catch (e) {
      setErr(normalizeApiError(e).message);
    }
  };

  const deptOptions = [{ label: 'All Departments', value: '' }, ...(catalog?.departments || []).map(d => ({ label: d.name, value: d.code }))];
  const ttDeptOpts = (catalog?.departments || []).map(d => ({ label: `${d.name} (${d.code})`, value: d.code }));
  const ttProgOpts = (catalog?.programmes || []).filter(p => p.department_code === ttDept).map(p => ({ label: p.name, value: p.code }));
  const facOptions = facultyList.map(f => ({ label: `${f.full_name} (${f.department_code})`, value: f.id }));

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <AppHeader title="Calendar & Conflict-Free Timetable" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={{ paddingBottom: 32 }} keyboardShouldPersistTaps="handled">
        <ResponsiveContainer size="wide">
          <SegmentedButtons
            value={tab}
            onValueChange={v => {
              setErr('');
              setMsg('');
              setTab(v as 'calendar' | 'timetable');
            }}
            buttons={[
              { value: 'calendar', label: 'Academic Calendar' },
              { value: 'timetable', label: 'Timetable Builder' },
            ]}
            style={{ marginBottom: 14 }}
          />
          {err ? <HelperText type="error">{err}</HelperText> : null}
          {msg ? <Text style={{ color: PALETTE.success, fontWeight: '600', marginBottom: 8 }}>{msg}</Text> : null}

          {tab === 'calendar' ? (
            <>
              <FormSectionCard title="Add Calendar Event" subtitle="Manage semester dates, exam schedules, practicals, holidays, and deadlines.">
                <ResponsiveGrid columns={3}>
                  <TextInput mode="outlined" label="Event Title *" value={evTitle} onChangeText={setEvTitle} />
                  <OptionSelector
                    label="Event Type"
                    value={evType}
                    options={[
                      { label: 'Examination', value: 'examination' },
                      { label: 'Practical Examination', value: 'practical_exam' },
                      { label: 'Semester Start', value: 'semester_start' },
                      { label: 'Semester End', value: 'semester_end' },
                      { label: 'Holiday', value: 'holiday' },
                      { label: 'College Event', value: 'college_event' },
                      { label: 'Assignment Deadline', value: 'assignment_deadline' },
                    ]}
                    onSelect={setEvType}
                  />
                  <TextInput mode="outlined" label="Academic Session" value={evSession} onChangeText={setEvSession} />
                  <TextInput mode="outlined" label="Start Date (YYYY-MM-DD)" value={evStart} onChangeText={setEvStart} />
                  <TextInput mode="outlined" label="End Date (YYYY-MM-DD)" value={evEnd} onChangeText={setEvEnd} />
                  <OptionSelector label="Department (Optional)" value={evDept} options={deptOptions} onSelect={setEvDept} />
                  <TextInput mode="outlined" label="Semester (Optional 1-8)" value={evSem} onChangeText={setEvSem} keyboardType="numeric" />
                </ResponsiveGrid>
                <TextInput mode="outlined" label="Description" value={evDesc} onChangeText={setEvDesc} multiline style={{ marginTop: 10 }} />
                <Button mode="contained" buttonColor={PALETTE.primary} onPress={handleAddEvent} style={{ marginTop: 12 }}>
                  Add Calendar Event
                </Button>
              </FormSectionCard>

              <FormSectionCard title={`Scheduled Events (${events.length})`}>
                {events.map(ev => (
                  <Card key={ev.id} style={[styles.card, { backgroundColor: theme.colors.background }]}>
                    <Card.Content style={styles.row}>
                      <View style={{ flex: 1 }}>
                        <Text variant="titleSmall" style={{ fontWeight: '700' }}>{ev.title}</Text>
                        <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
                          {ev.event_type.replace(/_/g, ' ').toUpperCase()} • {ev.start_date} → {ev.end_date} ({ev.academic_session})
                        </Text>
                      </View>
                      <Button compact textColor={PALETTE.error} onPress={() => calendarApi.remove(ev.id).then(loadAll)}>
                        Delete
                      </Button>
                    </Card.Content>
                  </Card>
                ))}
              </FormSectionCard>
            </>
          ) : (
            <>
              <FormSectionCard
                title="Schedule Timetable Slot"
                subtitle="System enforces strict Faculty, Classroom, and Student Section overlap prevention.">
                <ResponsiveGrid columns={3}>
                  <OptionSelector label="Department" value={ttDept} options={ttDeptOpts} onSelect={setTtDept} />
                  <OptionSelector label="Programme" value={ttProg} options={ttProgOpts} onSelect={setTtProg} />
                  <OptionSelector
                    label="Semester"
                    value={ttSem}
                    options={[1, 2, 3, 4, 5, 6, 7, 8].map(n => ({ label: `Semester ${n}`, value: String(n) }))}
                    onSelect={setTtSem}
                  />
                  <OptionSelector
                    label="Section"
                    value={ttSec}
                    options={['A', 'B', 'C'].map(s => ({ label: `Section ${s}`, value: s }))}
                    onSelect={setTtSec}
                  />
                  <TextInput mode="outlined" label="Academic Session" value={ttSession} onChangeText={setTtSession} />
                  <TextInput mode="outlined" label="Subject Code" value={ttSubCode} onChangeText={setTtSubCode} />
                  <TextInput mode="outlined" label="Subject Name" value={ttSubName} onChangeText={setTtSubName} />
                  <OptionSelector label="Assigned Faculty" value={ttFacultyId} options={facOptions} onSelect={setTtFacultyId} />
                  <TextInput mode="outlined" label="Classroom" value={ttRoom} onChangeText={setTtRoom} />
                  <OptionSelector
                    label="Day of Week"
                    value={ttDay}
                    options={['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'].map(d => ({ label: d, value: d }))}
                    onSelect={setTtDay}
                  />
                  <TextInput mode="outlined" label="Start Time (HH:MM)" value={ttStart} onChangeText={setTtStart} />
                  <TextInput mode="outlined" label="End Time (HH:MM)" value={ttEnd} onChangeText={setTtEnd} />
                </ResponsiveGrid>
                <Button mode="contained" buttonColor={PALETTE.primary} onPress={handleAddSlot} style={{ marginTop: 12 }}>
                  Add Timetable Slot
                </Button>
              </FormSectionCard>

              <FormSectionCard title={`Active Timetable Slots (${slots.length})`}>
                {slots.map(s => (
                  <Card key={s.id} style={[styles.card, { backgroundColor: theme.colors.background }]}>
                    <Card.Content style={styles.row}>
                      <View style={{ flex: 1 }}>
                        <Text variant="titleSmall" style={{ fontWeight: '700' }}>
                          {s.day_of_week} {s.start_time}-{s.end_time} • {s.subject_code}: {s.subject_name}
                        </Text>
                        <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
                          {s.department_code} • Sem {s.semester_number} • Sec {s.section_name} • Room {s.classroom} • {s.faculty_name}
                        </Text>
                      </View>
                      <Button compact textColor={PALETTE.error} onPress={() => timetableApi.remove(s.id).then(loadAll)}>
                        Remove
                      </Button>
                    </Card.Content>
                  </Card>
                ))}
              </FormSectionCard>
            </>
          )}
        </ResponsiveContainer>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  card: { borderRadius: 10, borderWidth: 1, borderColor: PALETTE.border, marginBottom: 8 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
});
