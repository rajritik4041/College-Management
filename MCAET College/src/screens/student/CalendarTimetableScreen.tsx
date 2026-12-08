import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { Card, Chip, SegmentedButtons, Text, useTheme } from 'react-native-paper';
import { AppHeader } from '../../components/AppHeader';
import { EmptyState } from '../../components/EmptyState';
import { FormSectionCard, ResponsiveContainer, ResponsiveGrid } from '../../components/ResponsiveLayout';
import { SkeletonCard } from '../../components/SkeletonCard';
import { calendarApi, timetableApi } from '../../services/api';
import { useAuthStore } from '../../store/authStore';
import { PALETTE } from '../../theme/theme';
import type { CalendarEventItem, TimetableSlotItem } from '../../types';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export const CalendarTimetableScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const theme = useTheme();
  const user = useAuthStore(s => s.user);
  const [tab, setTab] = useState<'timetable' | 'calendar'>('timetable');
  const [slots, setSlots] = useState<TimetableSlotItem[]>([]);
  const [events, setEvents] = useState<CalendarEventItem[]>([]);
  const [eventFilter, setEventFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const [tt, cal] = await Promise.all([
        timetableApi.getMy(),
        calendarApi.list(eventFilter ? { event_type: eventFilter } : undefined),
      ]);
      setSlots(tt);
      setEvents(cal);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [eventFilter]);

  useEffect(() => {
    const unsub = navigation.addListener('focus', load);
    load();
    return unsub;
  }, [navigation, load]);

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <AppHeader
        title={user?.role === 'professor' ? 'Faculty Timetable & Calendar' : 'Class Timetable & Calendar'}
        onBack={navigation.canGoBack() ? () => navigation.goBack() : undefined}
      />
      <ScrollView
        contentContainerStyle={{ paddingBottom: 32 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}>
        <ResponsiveContainer size="wide">
          <SegmentedButtons
            value={tab}
            onValueChange={v => setTab(v as 'timetable' | 'calendar')}
            buttons={[
              { value: 'timetable', label: user?.role === 'professor' ? 'Teaching Timetable' : 'My Class Timetable' },
              { value: 'calendar', label: 'Academic Calendar' },
            ]}
            style={{ marginBottom: 14 }}
          />

          {loading ? (
            <SkeletonCard lines={4} />
          ) : tab === 'timetable' ? (
            slots.length === 0 ? (
              <EmptyState
                icon="calendar-clock"
                title="No Timetable Scheduled"
                description="Class schedules created by the Administrator for your class or faculty profile will appear here."
              />
            ) : (
              <ResponsiveGrid columns={2}>
                {DAYS.map(day => {
                  const daySlots = slots.filter(s => s.day_of_week === day);
                  if (daySlots.length === 0) return null;
                  return (
                    <FormSectionCard key={day} title={day} subtitle={`${daySlots.length} class slot(s)`}>
                      {daySlots.map(slot => (
                        <Card key={slot.id} style={[styles.slotCard, { backgroundColor: theme.colors.background }]}>
                          <Card.Content style={{ gap: 2 }}>
                            <View style={styles.row}>
                              <Text variant="titleSmall" style={{ fontWeight: '700', color: PALETTE.primary }}>
                                {slot.subject_code}: {slot.subject_name}
                              </Text>
                              <Chip compact>{`${slot.start_time} - ${slot.end_time}`}</Chip>
                            </View>
                            <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
                              Room: {slot.classroom} • Faculty: {slot.faculty_name}
                            </Text>
                            <Text variant="labelSmall" style={{ color: theme.colors.onSurfaceVariant }}>
                              {slot.department_code} • {slot.programme_code} • Sem {slot.semester_number} • Sec {slot.section_name}
                            </Text>
                          </Card.Content>
                        </Card>
                      ))}
                    </FormSectionCard>
                  );
                })}
              </ResponsiveGrid>
            )
          ) : (
            <>
              <View style={styles.chipRow}>
                {[
                  { label: 'All Events', val: '' },
                  { label: 'Examinations', val: 'examination' },
                  { label: 'Practical', val: 'practical_exam' },
                  { label: 'Holidays', val: 'holiday' },
                  { label: 'Deadlines', val: 'assignment_deadline' },
                  { label: 'Events', val: 'college_event' },
                ].map(opt => (
                  <Chip key={opt.label} selected={eventFilter === opt.val} onPress={() => setEventFilter(opt.val)}>
                    {opt.label}
                  </Chip>
                ))}
              </View>
              {events.length === 0 ? (
                <EmptyState icon="calendar-blank-outline" title="No Calendar Events" description="No upcoming academic calendar events match the filter." />
              ) : (
                <ResponsiveGrid columns={2}>
                  {events.map(ev => (
                    <Card key={ev.id} style={[styles.card, { backgroundColor: theme.colors.surface }]}>
                      <Card.Content style={{ gap: 4 }}>
                        <View style={styles.row}>
                          <Text variant="titleSmall" style={{ fontWeight: '700', flex: 1, color: PALETTE.primary }}>
                            {ev.title}
                          </Text>
                          <Chip compact>{ev.event_type.replace(/_/g, ' ').toUpperCase()}</Chip>
                        </View>
                        <Text variant="bodySmall" style={{ fontWeight: '600' }}>
                          {ev.start_date} {ev.end_date && ev.end_date !== ev.start_date ? `→ ${ev.end_date}` : ''} • Session {ev.academic_session}
                        </Text>
                        {ev.description ? <Text variant="bodySmall">{ev.description}</Text> : null}
                        <Text variant="labelSmall" style={{ color: theme.colors.onSurfaceVariant }}>
                          Scope: {ev.department_code || 'All Departments'} {ev.semester_number ? `• Sem ${ev.semester_number}` : ''}
                        </Text>
                      </Card.Content>
                    </Card>
                  ))}
                </ResponsiveGrid>
              )}
            </>
          )}
        </ResponsiveContainer>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  slotCard: { borderRadius: 10, borderWidth: 1, borderColor: PALETTE.border, marginBottom: 8 },
  card: { borderRadius: 12, borderWidth: 1, borderColor: PALETTE.border },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 12 },
});
