import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, Card, HelperText, Text, TextInput, useTheme } from 'react-native-paper';
import { AppHeader } from '../../components/AppHeader';
import { FormSectionCard, ResponsiveContainer, ResponsiveGrid } from '../../components/ResponsiveLayout';
import { StatusBadge } from '../../components/StatusBadge';
import { studentApi } from '../../services/api';
import { normalizeApiError } from '../../services/apiClient';
import { PALETTE } from '../../theme/theme';
import type { StudentRecord } from '../../types';

export const StudentProfileScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const theme = useTheme();
  const [student, setStudent] = useState<StudentRecord | null>(null);
  const [mobile, setMobile] = useState('');
  const [altMobile, setAltMobile] = useState('');
  const [currentAddress, setCurrentAddress] = useState('');
  const [hostelStatus, setHostelStatus] = useState('');
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  useEffect(() => {
    studentApi
      .getMyRecord()
      .then(bundle => {
        setStudent(bundle.student);
        setMobile(bundle.student.personal_info?.mobile_number || '');
        setAltMobile(bundle.student.personal_info?.alternate_mobile_number || '');
        setCurrentAddress(bundle.student.personal_info?.current_address || '');
        setHostelStatus(bundle.student.admission_info?.hostel_status || '');
      })
      .catch(e => setErr(normalizeApiError(e).message));
  }, []);

  const savePermitted = async () => {
    setSaving(true);
    setErr('');
    setMsg('');
    try {
      const updated = await studentApi.updatePermittedProfile({
        mobile_number: mobile || undefined,
        alternate_mobile_number: altMobile || undefined,
        current_address: currentAddress || undefined,
        hostel_status: hostelStatus || undefined,
      });
      setStudent(updated);
      setMsg('Permitted contact fields updated.');
    } catch (e) {
      setErr(normalizeApiError(e).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <AppHeader title="Student Profile" onBack={navigation.canGoBack() ? () => navigation.goBack() : undefined} />
      <ScrollView contentContainerStyle={styles.content}>
        <ResponsiveContainer size="medium">
          {student && (
            <>
              <Card style={[styles.card, { backgroundColor: theme.colors.surface }]}>
                <Card.Content style={{ gap: 6 }}>
                  <View style={styles.row}>
                    <Text variant="titleLarge" style={{ fontWeight: '700' }}>{student.full_name}</Text>
                    <StatusBadge status={student.application_status} />
                  </View>
                  <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
                    Enrollment: {student.enrollment_number} • {student.email}
                  </Text>
                  <Text variant="bodySmall">
                    Department: {student.department_code} • Programme: {student.programme_code}
                  </Text>
                  <Text variant="bodySmall">
                    Year {student.current_academic_year} • Semester {student.current_semester} • Section {student.section_name}
                  </Text>
                </Card.Content>
              </Card>

              <FormSectionCard title="Edit Permitted Contact Details">
                <ResponsiveGrid>
                  <TextInput mode="outlined" label="Mobile Number" value={mobile} onChangeText={setMobile} style={styles.inp} />
                  <TextInput mode="outlined" label="Alternate Mobile" value={altMobile} onChangeText={setAltMobile} style={styles.inp} />
                  <TextInput mode="outlined" label="Hostel Status" value={hostelStatus} onChangeText={setHostelStatus} style={styles.inp} />
                </ResponsiveGrid>
                <TextInput mode="outlined" label="Current Address" value={currentAddress} onChangeText={setCurrentAddress} multiline style={styles.inp} />
                {err ? <HelperText type="error">{err}</HelperText> : null}
                {msg ? <Text style={{ color: PALETTE.success, marginBottom: 8 }}>{msg}</Text> : null}
                <Button mode="contained" buttonColor={PALETTE.primary} loading={saving} onPress={savePermitted}>
                  Update Contact Info
                </Button>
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
  content: { padding: 16 },
  card: { borderRadius: 14, marginBottom: 14 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  inp: { marginBottom: 10 },
});
