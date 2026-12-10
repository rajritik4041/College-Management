import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { Button, Chip, HelperText, Text, TextInput } from 'react-native-paper';
import { AppHeader } from '../../components/AppHeader';
import { OptionSelector } from '../../components/OptionSelector';
import {
  FormSectionCard,
  ResponsiveContainer,
  ResponsiveGrid,
  SubItemCard,
  SwitchRow,
  useScrollBottomPadding,
} from '../../components/ResponsiveLayout';
import { adminApi, curriculumApi } from '../../services/api';
import { normalizeApiError } from '../../services/apiClient';
import { useAuthStore } from '../../store/authStore';
import { useT } from '../../store/i18nStore';
import { useAppColors } from '../../theme/theme';
import type { SubjectItem } from '../../types';

const SUBJ_TYPES = [
  { label: 'Theory', value: 'Theory' },
  { label: 'Practical', value: 'Practical' },
  { label: 'Theory+Practical', value: 'Theory+Practical' },
];

export const AdminCurriculumScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const colors = useAppColors();
  const bottomPadding = useScrollBottomPadding();
  const user = useAuthStore(s => s.user);
  const isAdmin = user?.role === 'admin';
  const { t, tErr } = useT();

  const [subjects, setSubjects] = useState<SubjectItem[]>([]);
  const [workload, setWorkload] = useState<any[]>([]);
  const [professors, setProfessors] = useState<any[]>([]);

  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [session, setSession] = useState('2026-27');
  const [dept, setDept] = useState('CSE');
  const [prog, setProg] = useState('BTECH_CSE');
  const [sem, setSem] = useState('1');
  const [credits, setCredits] = useState('4');
  const [subjType, setSubjType] = useState('Theory');
  const [isElective, setIsElective] = useState(false);
  const [syllabus, setSyllabus] = useState('');

  const [allocFacId, setAllocFacId] = useState('');
  const [allocSubjId, setAllocSubjId] = useState('');
  const [allocSection, setAllocSection] = useState('A');
  const [allocHours, setAllocHours] = useState('4');

  const [refreshing, setRefreshing] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const loadData = useCallback(async () => {
    setErr('');
    try {
      const subList = await curriculumApi.listSubjects();
      setSubjects(subList || []);
      if (isAdmin) {
        const [wk, profList] = await Promise.all([curriculumApi.getFacultyWorkload(), adminApi.listProfessors()]);
        setWorkload(wk || []);
        setProfessors((profList || []).filter((p: any) => p.approval_status === 'approved'));
      } else {
        const mine = await curriculumApi.getMyCurriculum();
        setWorkload(mine?.allocations || []);
      }
    } catch (e) {
      setErr(tErr(normalizeApiError(e).message));
    } finally {
      setRefreshing(false);
    }
  }, [isAdmin, tErr]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const createSubject = async () => {
    if (!code.trim() || !name.trim()) {
      setErr('Subject code and name are required.');
      return;
    }
    setErr('');
    setMsg('');
    try {
      await curriculumApi.createSubject({
        subject_code: code.trim().toUpperCase(),
        subject_name: name.trim(),
        academic_session: session.trim(),
        department_code: dept.trim().toUpperCase(),
        programme_code: prog.trim().toUpperCase(),
        semester_number: Number(sem) || 1,
        credits: Number(credits) || 4,
        subject_type: subjType,
        syllabus: syllabus.trim(),
        is_elective: isElective,
      });
      setMsg(`Created ${code.trim().toUpperCase()} for session ${session.trim()}.`);
      setCode('');
      setName('');
      setSyllabus('');
      await loadData();
    } catch (e) {
      setErr(tErr(normalizeApiError(e).message));
    }
  };

  const allocateFaculty = async () => {
    const subj = subjects.find(s => s.id === allocSubjId);
    if (!allocFacId || !subj) {
      setErr('Select both an approved faculty member and a subject.');
      return;
    }
    setErr('');
    setMsg('');
    try {
      await curriculumApi.allocateFaculty({
        faculty_id: allocFacId,
        subject_id: subj.id,
        department_code: subj.department_code,
        programme_code: subj.programme_code,
        semester_number: subj.semester_number,
        section_name: allocSection.trim() || 'A',
        academic_session: subj.academic_session,
        weekly_hours: Number(allocHours) || 4,
      });
      setMsg(`Allocated ${subj.subject_code} to selected faculty.`);
      await loadData();
    } catch (e) {
      setErr(tErr(normalizeApiError(e).message));
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <AppHeader
        title={isAdmin ? t('curr.title') : t('nav.facultyCurriculum')}
        onBack={navigation.canGoBack() ? () => navigation.goBack() : undefined}
        rightActionIcon="refresh"
        onRightAction={loadData}
      />
      <ScrollView
        contentContainerStyle={{ paddingBottom: bottomPadding }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadData(); }} />}>
        <ResponsiveContainer size="medium">
          {err ? <HelperText type="error" visible>{err}</HelperText> : null}
          {msg ? <HelperText type="info" visible style={{ color: colors.success }}>{msg}</HelperText> : null}

          {isAdmin ? (
            <>
              <FormSectionCard title={t('curr.addSubject')} subtitle="Historical sessions remain isolated — editing 2027-28 never alters 2026-27.">
                <ResponsiveGrid minItemWidth={225}>
                  <TextInput mode="outlined" label="Academic Session (e.g. 2026-27)" value={session} onChangeText={setSession} />
                  <TextInput mode="outlined" label="Subject Code (e.g. CS101)" value={code} onChangeText={setCode} />
                  <TextInput mode="outlined" label="Subject Name" value={name} onChangeText={setName} />
                  <TextInput mode="outlined" label="Department Code" value={dept} onChangeText={setDept} />
                  <TextInput mode="outlined" label="Programme Code" value={prog} onChangeText={setProg} />
                  <TextInput mode="outlined" label="Semester" keyboardType="numeric" value={sem} onChangeText={setSem} />
                  <TextInput mode="outlined" label="Credits" keyboardType="numeric" value={credits} onChangeText={setCredits} />
                  <OptionSelector label="Subject Type" value={subjType} options={SUBJ_TYPES} onSelect={setSubjType} />
                </ResponsiveGrid>
                <SwitchRow label="Elective Course" value={isElective} onValueChange={setIsElective} style={styles.switchWrap} />
                <TextInput mode="outlined" label="Syllabus Overview" value={syllabus} onChangeText={setSyllabus} multiline numberOfLines={3} style={styles.input} />
                <Button mode="contained" buttonColor={colors.primary} textColor="#FFFFFF" onPress={createSubject}>{t('curr.addSubject')}</Button>
              </FormSectionCard>

              <FormSectionCard title={t('curr.allocateFaculty')}>
                <ResponsiveGrid minItemWidth={225}>
                  <OptionSelector
                    label="Select Approved Faculty"
                    value={allocFacId}
                    options={professors.map(p => ({ label: `${p.full_name} (${p.department_code})`, value: p.id }))}
                    onSelect={setAllocFacId}
                  />
                  <OptionSelector
                    label="Select Session Subject"
                    value={allocSubjId}
                    options={subjects.map(s => ({ label: `${s.subject_code} • ${s.subject_name} (${s.academic_session})`, value: s.id }))}
                    onSelect={setAllocSubjId}
                  />
                  <TextInput mode="outlined" label="Section (e.g. A)" value={allocSection} onChangeText={setAllocSection} />
                  <TextInput mode="outlined" label="Weekly Hours" keyboardType="numeric" value={allocHours} onChangeText={setAllocHours} />
                </ResponsiveGrid>
                <Button mode="contained" buttonColor={colors.primary} textColor="#FFFFFF" onPress={allocateFaculty} style={styles.allocBtn}>{t('curr.allocateFaculty')}</Button>
              </FormSectionCard>
            </>
          ) : null}

          <FormSectionCard title={t('curr.workload')}>
            {workload.length === 0 ? (
              <Text style={[styles.muted, { color: colors.textSecondary }]}>{t('common.noData')}</Text>
            ) : (
              workload.map((w, idx) => (
                <SubItemCard key={idx}>
                  <Text style={[styles.bold, { color: colors.textMain }]}>
                    {w.faculty_name || w.subject_code} {w.total_weekly_hours != null ? `— ${w.total_weekly_hours} hrs/week` : ''}
                  </Text>
                  <Text style={[styles.meta, { color: colors.textSecondary }]}>
                    {w.subject_count != null ? `Allocated Subjects: ${w.subject_count}` : `${w.programme_code} • Sem ${w.semester_number} • Sec ${w.section_name} (${w.weekly_hours}h)`}
                  </Text>
                </SubItemCard>
              ))
            )}
          </FormSectionCard>

          <FormSectionCard title="Configured Subjects">
            {subjects.map(s => (
              <SubItemCard key={s.id}>
                <View style={styles.rowBetween}>
                  <Text style={[styles.bold, { color: colors.textMain }]}>{s.subject_code} — {s.subject_name}</Text>
                  <Chip compact>{s.academic_session}</Chip>
                </View>
                <Text style={[styles.meta, { color: colors.textSecondary }]}>
                  {s.department_code} • {s.programme_code} • Sem {s.semester_number} • {s.credits} Cr ({s.subject_type})
                </Text>
              </SubItemCard>
            ))}
          </FormSectionCard>
        </ResponsiveContainer>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  switchWrap: { marginTop: 8 },
  input: { marginBottom: 10 },
  allocBtn: { marginTop: 10 },
  muted: { textAlign: 'center', marginVertical: 10 },
  rowBetween: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  bold: { fontWeight: '700', flex: 1, minWidth: 160 },
  meta: { fontSize: 12.5, marginTop: 3 },
});
