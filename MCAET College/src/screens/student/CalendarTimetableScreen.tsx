import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { Card, Chip, HelperText, Text } from 'react-native-paper';
import { AppHeader } from '../../components/AppHeader';
import { EmptyState } from '../../components/EmptyState';
import {
  FormSectionCard,
  ResponsiveContainer,
  ResponsiveGrid,
  ResponsiveTabBar,
  useScrollBottomPadding,
} from '../../components/ResponsiveLayout';
import { SkeletonCard } from '../../components/SkeletonCard';
import { calendarApi, timetableApi } from '../../services/api';
import { normalizeApiError } from '../../services/apiClient';
import { useAuthStore } from '../../store/authStore';
import { CARD_SHADOW, RADII, useAppColors } from '../../theme/theme';
import type { CalendarEventItem, TimetableSlotItem } from '../../types';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export const CalendarTimetableScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const colors = useAppColors();
  const bottomPadding = useScrollBottomPadding();
  const user = useAuthStore(s => s.user);
  const [tab, setTab] = useState<'timetable' | 'calendar'>('timetable');
  const [slots, setSlots] = useState<TimetableSlotItem[]>([]);
  const [events, setEvents] = useState<CalendarEventItem[]>([]);
  const [eventFilter, setEventFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [err, setErr] = useState('');

  const load = useCallback(async () => {
    setErr('');
    try {
      const [tt, cal] = await Promise.all([
        timetableApi.getMy(),
        calendarApi.list(eventFilter ? { event_type: eventFilter } : undefined),
      ]);
      setSlots(tt);
      setEvents(cal);
    } catch (e) {
      setErr(normalizeApiError(e).message);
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
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <AppHeader
        title={user?.role === 'professor' ? 'Faculty Timetable & Calendar' : 'Class Timetable & Calendar'}
        onBack={navigation.canGoBack() ? () => navigation.goBack() : undefined}
      />
      <ScrollView
        contentContainerStyle={{ paddingBottom: bottomPadding }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}>
        <ResponsiveContainer size="wide">
          <ResponsiveTabBar
            value={tab}
            onValueChange={v => setTab(v as 'timetable' | 'calendar')}
            options={[
              { value: 'timetable', label: user?.role === 'professor' ? 'Teaching Timetable' : 'Class Timetable' },
              { value: 'calendar', label: 'Academic Calendar' },
            ]}
          />
          {err ? <HelperText type="error">{err}</HelperText> : null}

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
              <ResponsiveGrid columns={2} minItemWidth={270}>
                {DAYS.map(day => {
                  const daySlots = slots.filter(s => s.day_of_week === day);
                  if (daySlots.length === 0) return null;
                  return (
                    <FormSectionCard key={day} title={day} subtitle={`${daySlots.length} class slot(s)`}>
                      {daySlots.map(slot => (
                        <Card key={slot.id} style={[styles.slotCard, { backgroundColor: colors.surfaceMuted, borderColor: colors.border }]}>
                          <Card.Content style={styles.slotBody}>
                            <View style={styles.row}>
                              <Text variant="titleSmall" style={[styles.slotTitle, { color: colors.primary }]}>
                                {slot.subject_code}: {slot.subject_name}
                              </Text>
                              <Chip compact>{`${slot.start_time} - ${slot.end_time}`}</Chip>
                            </View>
                            <Text variant="bodySmall" style={{ color: colors.textSecondary }}>
                              Room: {slot.classroom} • Faculty: {slot.faculty_name}
                            </Text>
                            <Text variant="labelSmall" style={{ color: colors.textSecondary }}>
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
                <ResponsiveGrid columns={2} minItemWidth={260}>
                  {events.map(ev => (
                    <Card key={ev.id} style={[styles.card, CARD_SHADOW, { backgroundColor: colors.card, borderColor: colors.border }]}>
                      <Card.Content style={styles.cardBody}>
                        <View style={styles.row}>
                          <Text variant="titleSmall" style={[styles.evTitle, { color: colors.primary }]}>
                            {ev.title}
                          </Text>
                          <Chip compact>{ev.event_type.replace(/_/g, ' ').toUpperCase()}</Chip>
                        </View>
                        <Text variant="bodySmall" style={[styles.evDates, { color: colors.textMain }]}>
                          {ev.start_date} {ev.end_date && ev.end_date !== ev.start_date ? `→ ${ev.end_date}` : ''} • Session {ev.academic_session}
                        </Text>
                        {ev.description ? <Text variant="bodySmall" style={{ color: colors.textMain }}>{ev.description}</Text> : null}
                        <Text variant="labelSmall" style={{ color: colors.textSecondary }}>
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
  slotCard: { borderRadius: RADII.sm + 2, borderWidth: 1, marginBottom: 8 },
  slotBody: { gap: 4 },
  slotTitle: { fontWeight: '700', flex: 1, minWidth: 150 },
  card: { flex: 1, borderRadius: RADII.md, borderWidth: 1 },
  cardBody: { gap: 4 },
  evTitle: { fontWeight: '700', flex: 1, minWidth: 150 },
  evDates: { fontWeight: '600' },
  row: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 12 },
});
