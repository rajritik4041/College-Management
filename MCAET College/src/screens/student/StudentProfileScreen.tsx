import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, Card, HelperText, Text, TextInput } from 'react-native-paper';
import { AppHeader } from '../../components/AppHeader';
import {
  FormSectionCard,
  ResponsiveContainer,
  ResponsiveGrid,
  useScrollBottomPadding,
} from '../../components/ResponsiveLayout';
import { StatusBadge } from '../../components/StatusBadge';
import { studentApi } from '../../services/api';
import { normalizeApiError } from '../../services/apiClient';
import { CARD_SHADOW, RADII, useAppColors } from '../../theme/theme';
import type { StudentRecord } from '../../types';

export const StudentProfileScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const colors = useAppColors();
  const bottomPadding = useScrollBottomPadding();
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
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <AppHeader title="Student Profile" onBack={navigation.canGoBack() ? () => navigation.goBack() : undefined} />
      <ScrollView contentContainerStyle={{ paddingBottom: bottomPadding }} keyboardShouldPersistTaps="handled">
        <ResponsiveContainer size="medium">
          {student ? (
            <>
              <Card style={[styles.card, CARD_SHADOW, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <Card.Content style={styles.cardBody}>
                  <View style={styles.row}>
                    <Text variant="titleLarge" style={[styles.name, { color: colors.textMain }]}>{student.full_name}</Text>
                    <StatusBadge status={student.application_status} />
                  </View>
                  <Text variant="bodySmall" style={{ color: colors.textSecondary }}>
                    Enrollment: {student.enrollment_number} • {student.email}
                  </Text>
                  <Text variant="bodySmall" style={{ color: colors.textMain }}>
                    Department: {student.department_code} • Programme: {student.programme_code}
                  </Text>
                  <Text variant="bodySmall" style={{ color: colors.textMain }}>
                    Year {student.current_academic_year} • Semester {student.current_semester} • Section {student.section_name}
                  </Text>
                </Card.Content>
              </Card>

              <FormSectionCard title="Edit Permitted Contact Details">
                <ResponsiveGrid minItemWidth={225}>
                  <TextInput mode="outlined" label="Mobile Number" value={mobile} onChangeText={setMobile} keyboardType="phone-pad" />
                  <TextInput mode="outlined" label="Alternate Mobile" value={altMobile} onChangeText={setAltMobile} keyboardType="phone-pad" />
                  <TextInput mode="outlined" label="Hostel Status" value={hostelStatus} onChangeText={setHostelStatus} />
                </ResponsiveGrid>
                <TextInput mode="outlined" label="Current Address" value={currentAddress} onChangeText={setCurrentAddress} multiline style={styles.addrInput} />
                {err ? <HelperText type="error">{err}</HelperText> : null}
                {msg ? <Text style={[styles.successMsg, { color: colors.success }]}>{msg}</Text> : null}
                <Button mode="contained" buttonColor={colors.primary} textColor="#FFFFFF" loading={saving} onPress={savePermitted} style={styles.saveBtn}>
                  Update Contact Info
                </Button>
              </FormSectionCard>
            </>
          ) : err ? (
            <HelperText type="error">{err}</HelperText>
          ) : null}
        </ResponsiveContainer>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  card: { borderRadius: RADII.lg, marginBottom: 14, borderWidth: 1 },
  cardBody: { gap: 6 },
  row: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  name: { fontWeight: '700', flex: 1, minWidth: 160 },
  addrInput: { marginTop: 10, marginBottom: 10 },
  successMsg: { fontWeight: '600', marginBottom: 8 },
  saveBtn: { marginTop: 4 },
});
