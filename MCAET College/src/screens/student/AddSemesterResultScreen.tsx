import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, Card, Divider, HelperText, Text, TextInput, useTheme } from 'react-native-paper';
import { AppHeader } from '../../components/AppHeader';
import { OptionSelector } from '../../components/OptionSelector';
import { academicApi } from '../../services/api';
import { normalizeApiError } from '../../services/apiClient';
import { PALETTE } from '../../theme/theme';

interface SubjectDraft {
  subject_name: string;
  subject_code: string;
  credits: string;
  max_marks: string;
  obtained_marks: string;
  grade: string;
}

export const AddSemesterResultScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const theme = useTheme();
  const [semesterNumber, setSemesterNumber] = useState('1');
  const [session, setSession] = useState('2026-27');
  const [examType, setExamType] = useState('Regular');
  const [declDate, setDeclDate] = useState('2026-12-01');
  const [sgpa, setSgpa] = useState('');
  const [cgpa, setCgpa] = useState('');
  const [resultStatus, setResultStatus] = useState('Pass');
  const [subjects, setSubjects] = useState<SubjectDraft[]>([
    { subject_name: '', subject_code: '', credits: '4', max_marks: '100', obtained_marks: '', grade: 'A' },
  ]);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');

  const updateSubject = (idx: number, key: keyof SubjectDraft, val: string) => {
    setSubjects(prev => prev.map((s, i) => (i === idx ? { ...s, [key]: val } : s)));
  };

  const handleSubmit = async () => {
    setErr('');
    setSaving(true);
    try {
      await academicApi.submitSemesterResult({
        semester_number: Number(semesterNumber),
        academic_session: session.trim(),
        examination_type: examType,
        result_declaration_date: declDate.trim(),
        sgpa: Number(sgpa),
        cgpa: Number(cgpa),
        result_status: resultStatus,
        subjects: subjects.map(s => ({
          subject_name: s.subject_name.trim(),
          subject_code: s.subject_code.trim(),
          credits: Number(s.credits),
          max_marks: Number(s.max_marks),
          obtained_marks: Number(s.obtained_marks),
          grade: s.grade.trim(),
        })),
      });
      navigation.goBack();
    } catch (e) {
      setErr(normalizeApiError(e).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <AppHeader title="Submit Semester Result" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Card style={[styles.card, { backgroundColor: theme.colors.surface }]}>
          <Card.Content>
            <TextInput mode="outlined" label="Semester Number (1-8)" value={semesterNumber} onChangeText={setSemesterNumber} keyboardType="numeric" style={styles.inp} />
            <TextInput mode="outlined" label="Academic Session (e.g. 2026-27)" value={session} onChangeText={setSession} style={styles.inp} />
            <OptionSelector
              label="Examination Type"
              value={examType}
              options={[
                { label: 'Regular', value: 'Regular' },
                { label: 'Backlog', value: 'Backlog' },
                { label: 'Special', value: 'Special' },
                { label: 'Improvement', value: 'Improvement' },
              ]}
              onSelect={setExamType}
            />
            <TextInput mode="outlined" label="Result Declaration Date (YYYY-MM-DD)" value={declDate} onChangeText={setDeclDate} style={styles.inp} />
            <View style={styles.row}>
              <TextInput mode="outlined" label="SGPA" value={sgpa} onChangeText={setSgpa} keyboardType="decimal-pad" style={[styles.inp, styles.half]} />
              <TextInput mode="outlined" label="CGPA" value={cgpa} onChangeText={setCgpa} keyboardType="decimal-pad" style={[styles.inp, styles.half]} />
            </View>
            <OptionSelector
              label="Result Status"
              value={resultStatus}
              options={[
                { label: 'Pass', value: 'Pass' },
                { label: 'Promoted', value: 'Promoted' },
                { label: 'Fail', value: 'Fail' },
                { label: 'Result Awaited', value: 'Result Awaited' },
              ]}
              onSelect={setResultStatus}
            />

            <Divider style={{ marginVertical: 12 }} />
            <Text variant="titleSmall" style={{ fontWeight: '700', color: PALETTE.primary, marginBottom: 8 }}>
              Subjects ({subjects.length})
            </Text>
            {subjects.map((sub, idx) => (
              <View key={idx} style={styles.subBox}>
                <TextInput mode="outlined" label={`Subject ${idx + 1} Name`} value={sub.subject_name} onChangeText={v => updateSubject(idx, 'subject_name', v)} style={styles.inp} />
                <View style={styles.row}>
                  <TextInput mode="outlined" label="Code" value={sub.subject_code} onChangeText={v => updateSubject(idx, 'subject_code', v)} style={[styles.inp, styles.half]} />
                  <TextInput mode="outlined" label="Credits" value={sub.credits} onChangeText={v => updateSubject(idx, 'credits', v)} keyboardType="decimal-pad" style={[styles.inp, styles.half]} />
                </View>
                <View style={styles.row}>
                  <TextInput mode="outlined" label="Max Marks" value={sub.max_marks} onChangeText={v => updateSubject(idx, 'max_marks', v)} keyboardType="numeric" style={[styles.inp, { flex: 1 }]} />
                  <TextInput mode="outlined" label="Obtained" value={sub.obtained_marks} onChangeText={v => updateSubject(idx, 'obtained_marks', v)} keyboardType="numeric" style={[styles.inp, { flex: 1 }]} />
                  <TextInput mode="outlined" label="Grade" value={sub.grade} onChangeText={v => updateSubject(idx, 'grade', v)} style={[styles.inp, { flex: 0.8 }]} />
                </View>
              </View>
            ))}
            <Button
              mode="outlined"
              icon="plus"
              onPress={() =>
                setSubjects(prev => [
                  ...prev,
                  { subject_name: '', subject_code: '', credits: '3', max_marks: '100', obtained_marks: '', grade: 'A' },
                ])
              }>
              Add Another Subject
            </Button>

            {err ? <HelperText type="error">{err}</HelperText> : null}

            <Button mode="contained" buttonColor={PALETTE.primary} loading={saving} disabled={saving} onPress={handleSubmit} style={styles.btn}>
              Submit Semester Result
            </Button>
          </Card.Content>
        </Card>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: 16, paddingBottom: 32 },
  card: { borderRadius: 14 },
  inp: { marginBottom: 10 },
  row: { flexDirection: 'row', gap: 8 },
  half: { flex: 1 },
  subBox: { padding: 10, borderRadius: 10, borderWidth: 1, borderColor: '#CBD5E1', marginBottom: 10 },
  btn: { marginTop: 14, borderRadius: 10 },
});
