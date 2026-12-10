import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, Card, Divider, HelperText, Text, TextInput } from 'react-native-paper';
import { AppHeader } from '../../components/AppHeader';
import { OptionSelector } from '../../components/OptionSelector';
import { ResponsiveContainer, ResponsiveGrid, useScrollBottomPadding } from '../../components/ResponsiveLayout';
import { SkeletonCard } from '../../components/SkeletonCard';
import { StepIndicator } from '../../components/StepIndicator';
import { studentApi } from '../../services/api';
import { normalizeApiError } from '../../services/apiClient';
import { useAuthStore } from '../../store/authStore';
import { CARD_SHADOW, RADII, useAppColors } from '../../theme/theme';
import type { StudentFullBundle } from '../../types';

const WIZARD_STEPS = [
  'Personal Information',
  'Admission Information',
  'Class 10th Details',
  'Class 12th Details',
  'Qualifications / PhD',
];

export const StudentWizardScreen: React.FC<{ navigation: any; route: any }> = ({ navigation, route }) => {
  const colors = useAppColors();
  const bottomPadding = useScrollBottomPadding();
  const catalog = useAuthStore(s => s.catalog);
  const [step, setStep] = useState<number>(route.params?.initialStep ?? 0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [bundle, setBundle] = useState<StudentFullBundle | null>(null);

  const [personal, setPersonal] = useState({
    full_name: '',
    father_name: '',
    mother_name: '',
    date_of_birth: '',
    gender: '',
    mobile_number: '',
    alternate_mobile_number: '',
    email: '',
    permanent_address: '',
    current_address: '',
    state: 'Uttar Pradesh',
    district: 'Ambedkar Nagar',
    pin_code: '224122',
  });

  const [admission, setAdmission] = useState({
    enrollment_number: '',
    registration_number: '',
    department_code: 'AE',
    programme_code: 'BTECH_AE',
    admission_year: '2026',
    academic_session: '2026-27',
    current_academic_year: '1',
    current_semester: '1',
    section_name: 'A',
    admission_category: '',
    hostel_status: '',
  });

  const [tenth, setTenth] = useState({
    board_name: '',
    school_name: '',
    passing_year: '2020',
    roll_number: '',
    total_marks: '500',
    obtained_marks: '',
    percentage: '',
    result_status: 'Pass',
  });

  const [twelfth, setTwelfth] = useState({
    board_name: '',
    school_name: '',
    stream: 'PCM',
    passing_year: '2022',
    roll_number: '',
    total_marks: '500',
    obtained_marks: '',
    percentage: '',
    result_status: 'Pass',
  });

  const [qual, setQual] = useState({
    qualification_type: 'B.Tech',
    university_name: '',
    college_name: '',
    passing_year: '2025',
    total_marks: '',
    obtained_marks: '',
    cgpa: '',
    percentage: '',
  });

  const [phd, setPhd] = useState({
    research_topic: '',
    research_registration_number: '',
    registration_date: '',
    supervisor_name: '',
    co_supervisor_name: '',
    comprehensive_exam_status: 'Pending',
    thesis_submission_status: 'Not Submitted',
  });

  const loadData = async () => {
    try {
      const data = await studentApi.getMyRecord();
      setBundle(data);
      const s = data.student;
      if (s.personal_info) {
        setPersonal(prev => ({ ...prev, ...s.personal_info }));
      }
      if (s.admission_info) {
        setAdmission(prev => ({
          ...prev,
          ...s.admission_info,
          admission_year: String(s.admission_info?.admission_year ?? s.admission_year),
          current_academic_year: String(s.admission_info?.current_academic_year ?? s.current_academic_year),
          current_semester: String(s.admission_info?.current_semester ?? s.current_semester),
        }));
      }
      if (s.tenth_info) {
        setTenth(prev => ({
          ...prev,
          ...s.tenth_info,
          passing_year: String(s.tenth_info?.passing_year ?? ''),
          total_marks: String(s.tenth_info?.total_marks ?? ''),
          obtained_marks: String(s.tenth_info?.obtained_marks ?? ''),
          percentage: String(s.tenth_info?.percentage ?? ''),
        }));
      }
      if (s.twelfth_info) {
        setTwelfth(prev => ({
          ...prev,
          ...s.twelfth_info,
          passing_year: String(s.twelfth_info?.passing_year ?? ''),
          total_marks: String(s.twelfth_info?.total_marks ?? ''),
          obtained_marks: String(s.twelfth_info?.obtained_marks ?? ''),
          percentage: String(s.twelfth_info?.percentage ?? ''),
        }));
      }
      if (s.phd_profile) {
        setPhd(prev => ({ ...prev, ...s.phd_profile }));
      }
    } catch (e) {
      setErr(normalizeApiError(e).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const saveStep = async (nextStep?: number) => {
    setErr('');
    setMsg('');
    setSaving(true);
    try {
      if (step === 0) {
        await studentApi.savePersonal(personal);
      } else if (step === 1) {
        await studentApi.saveAdmission({
          ...admission,
          admission_year: Number(admission.admission_year),
          current_academic_year: Number(admission.current_academic_year),
          current_semester: Number(admission.current_semester),
        });
      } else if (step === 2) {
        await studentApi.saveTenth({
          ...tenth,
          passing_year: Number(tenth.passing_year),
          total_marks: Number(tenth.total_marks),
          obtained_marks: Number(tenth.obtained_marks),
          percentage: Number(tenth.percentage),
        });
      } else if (step === 3) {
        await studentApi.saveTwelfth({
          ...twelfth,
          passing_year: Number(twelfth.passing_year),
          total_marks: Number(twelfth.total_marks),
          obtained_marks: Number(twelfth.obtained_marks),
          percentage: Number(twelfth.percentage),
        });
      } else if (step === 4) {
        if (bundle?.student.programme_level === 'PHD') {
          await studentApi.savePhdProfile(phd);
        } else if (qual.university_name.trim()) {
          await studentApi.addQualification({
            qualification_type: qual.qualification_type,
            university_name: qual.university_name,
            college_name: qual.college_name,
            passing_year: Number(qual.passing_year),
            total_marks: qual.total_marks ? Number(qual.total_marks) : undefined,
            obtained_marks: qual.obtained_marks ? Number(qual.obtained_marks) : undefined,
            cgpa: qual.cgpa ? Number(qual.cgpa) : undefined,
            percentage: qual.percentage ? Number(qual.percentage) : undefined,
          });
          setQual(prev => ({ ...prev, university_name: '', college_name: '' }));
          await loadData();
        }
      }
      setMsg('Draft saved to server.');
      if (typeof nextStep === 'number') {
        setStep(nextStep);
      }
    } catch (e) {
      setErr(normalizeApiError(e).message);
    } finally {
      setSaving(false);
    }
  };

  const deptOptions = (catalog?.departments || []).map(d => ({ label: d.name, value: d.code }));
  const progOptions = (catalog?.programmes || []).map(p => ({ label: p.name, value: p.code }));

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <AppHeader title="Student Information Wizard" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={{ paddingBottom: bottomPadding }} keyboardShouldPersistTaps="handled">
        <ResponsiveContainer size="medium">
          <StepIndicator currentStep={step} steps={WIZARD_STEPS} />
          {loading ? (
            <SkeletonCard lines={5} />
          ) : (
            <Card style={[styles.card, CARD_SHADOW, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <Card.Content style={styles.cardBody}>
                {step === 0 && (
                  <>
                    <ResponsiveGrid minItemWidth={230}>
                      <TextInput mode="outlined" label="Student Full Name" value={personal.full_name} onChangeText={v => setPersonal({ ...personal, full_name: v })} />
                      <TextInput mode="outlined" label="Father's Name" value={personal.father_name} onChangeText={v => setPersonal({ ...personal, father_name: v })} />
                      <TextInput mode="outlined" label="Mother's Name" value={personal.mother_name} onChangeText={v => setPersonal({ ...personal, mother_name: v })} />
                      <TextInput mode="outlined" label="Date of Birth (YYYY-MM-DD)" value={personal.date_of_birth} onChangeText={v => setPersonal({ ...personal, date_of_birth: v })} />
                      <TextInput mode="outlined" label="Gender (Optional)" value={personal.gender} onChangeText={v => setPersonal({ ...personal, gender: v })} />
                      <TextInput mode="outlined" label="Mobile Number" value={personal.mobile_number} onChangeText={v => setPersonal({ ...personal, mobile_number: v })} keyboardType="phone-pad" />
                      <TextInput mode="outlined" label="Alternate Mobile (Optional)" value={personal.alternate_mobile_number} onChangeText={v => setPersonal({ ...personal, alternate_mobile_number: v })} keyboardType="phone-pad" />
                      <TextInput mode="outlined" label="Email Address" value={personal.email} editable={false} />
                      <TextInput mode="outlined" label="State" value={personal.state} onChangeText={v => setPersonal({ ...personal, state: v })} />
                      <TextInput mode="outlined" label="District" value={personal.district} onChangeText={v => setPersonal({ ...personal, district: v })} />
                      <TextInput mode="outlined" label="PIN Code (6 digits)" value={personal.pin_code} onChangeText={v => setPersonal({ ...personal, pin_code: v })} keyboardType="number-pad" />
                    </ResponsiveGrid>
                    <TextInput mode="outlined" label="Permanent Address" value={personal.permanent_address} onChangeText={v => setPersonal({ ...personal, permanent_address: v })} multiline style={styles.inp} />
                    <TextInput mode="outlined" label="Current Address" value={personal.current_address} onChangeText={v => setPersonal({ ...personal, current_address: v })} multiline style={styles.inp} />
                    <Button mode="outlined" icon="camera" onPress={() => navigation.navigate('UploadDocument', { defaultType: 'profile_photo' })}>
                      Upload Profile Photograph
                    </Button>
                  </>
                )}

                {step === 1 && (
                  <ResponsiveGrid minItemWidth={230}>
                    <TextInput mode="outlined" label="Enrollment Number" value={admission.enrollment_number} onChangeText={v => setAdmission({ ...admission, enrollment_number: v })} />
                    <TextInput mode="outlined" label="Registration Number" value={admission.registration_number} onChangeText={v => setAdmission({ ...admission, registration_number: v })} />
                    <OptionSelector label="Department" value={admission.department_code} options={deptOptions} onSelect={v => setAdmission({ ...admission, department_code: v })} />
                    <OptionSelector label="Programme" value={admission.programme_code} options={progOptions} onSelect={v => setAdmission({ ...admission, programme_code: v })} />
                    <TextInput mode="outlined" label="Admission Year" value={admission.admission_year} onChangeText={v => setAdmission({ ...admission, admission_year: v })} keyboardType="numeric" />
                    <TextInput mode="outlined" label="Academic Session (e.g. 2026-27)" value={admission.academic_session} onChangeText={v => setAdmission({ ...admission, academic_session: v })} />
                    <TextInput mode="outlined" label="Current Academic Year (1-4)" value={admission.current_academic_year} onChangeText={v => setAdmission({ ...admission, current_academic_year: v })} keyboardType="numeric" />
                    <TextInput mode="outlined" label="Current Semester" value={admission.current_semester} onChangeText={v => setAdmission({ ...admission, current_semester: v })} keyboardType="numeric" />
                    <TextInput mode="outlined" label="Section" value={admission.section_name} onChangeText={v => setAdmission({ ...admission, section_name: v })} />
                    <TextInput mode="outlined" label="Admission Category (Optional)" value={admission.admission_category} onChangeText={v => setAdmission({ ...admission, admission_category: v })} />
                    <TextInput mode="outlined" label="Hostel Status (Godavari / Kaveri / Girls / Day Scholar)" value={admission.hostel_status} onChangeText={v => setAdmission({ ...admission, hostel_status: v })} />
                  </ResponsiveGrid>
                )}

                {step === 2 && (
                  <>
                    <ResponsiveGrid minItemWidth={230}>
                      <TextInput mode="outlined" label="10th Board Name" value={tenth.board_name} onChangeText={v => setTenth({ ...tenth, board_name: v })} />
                      <TextInput mode="outlined" label="School Name" value={tenth.school_name} onChangeText={v => setTenth({ ...tenth, school_name: v })} />
                      <TextInput mode="outlined" label="Passing Year" value={tenth.passing_year} onChangeText={v => setTenth({ ...tenth, passing_year: v })} keyboardType="numeric" />
                      <TextInput mode="outlined" label="Roll Number" value={tenth.roll_number} onChangeText={v => setTenth({ ...tenth, roll_number: v })} />
                      <TextInput mode="outlined" label="Total Marks" value={tenth.total_marks} onChangeText={v => setTenth({ ...tenth, total_marks: v })} keyboardType="numeric" />
                      <TextInput mode="outlined" label="Obtained Marks" value={tenth.obtained_marks} onChangeText={v => setTenth({ ...tenth, obtained_marks: v })} keyboardType="numeric" />
                      <TextInput mode="outlined" label="Percentage (%)" value={tenth.percentage} onChangeText={v => setTenth({ ...tenth, percentage: v })} keyboardType="decimal-pad" />
                      <TextInput mode="outlined" label="Result Status" value={tenth.result_status} onChangeText={v => setTenth({ ...tenth, result_status: v })} />
                    </ResponsiveGrid>
                    <Button mode="outlined" icon="file-upload" style={styles.uploadBtn} onPress={() => navigation.navigate('UploadDocument', { defaultType: 'tenth_marksheet' })}>
                      Upload 10th Marksheet
                    </Button>
                  </>
                )}

                {step === 3 && (
                  <>
                    <ResponsiveGrid minItemWidth={230}>
                      <TextInput mode="outlined" label="12th Board Name" value={twelfth.board_name} onChangeText={v => setTwelfth({ ...twelfth, board_name: v })} />
                      <TextInput mode="outlined" label="School Name" value={twelfth.school_name} onChangeText={v => setTwelfth({ ...twelfth, school_name: v })} />
                      <TextInput mode="outlined" label="Stream (PCM / PCB / Agriculture)" value={twelfth.stream} onChangeText={v => setTwelfth({ ...twelfth, stream: v })} />
                      <TextInput mode="outlined" label="Passing Year" value={twelfth.passing_year} onChangeText={v => setTwelfth({ ...twelfth, passing_year: v })} keyboardType="numeric" />
                      <TextInput mode="outlined" label="Roll Number" value={twelfth.roll_number} onChangeText={v => setTwelfth({ ...twelfth, roll_number: v })} />
                      <TextInput mode="outlined" label="Total Marks" value={twelfth.total_marks} onChangeText={v => setTwelfth({ ...twelfth, total_marks: v })} keyboardType="numeric" />
                      <TextInput mode="outlined" label="Obtained Marks" value={twelfth.obtained_marks} onChangeText={v => setTwelfth({ ...twelfth, obtained_marks: v })} keyboardType="numeric" />
                      <TextInput mode="outlined" label="Percentage (%)" value={twelfth.percentage} onChangeText={v => setTwelfth({ ...twelfth, percentage: v })} keyboardType="decimal-pad" />
                      <TextInput mode="outlined" label="Result Status" value={twelfth.result_status} onChangeText={v => setTwelfth({ ...twelfth, result_status: v })} />
                    </ResponsiveGrid>
                    <Button mode="outlined" icon="file-upload" style={styles.uploadBtn} onPress={() => navigation.navigate('UploadDocument', { defaultType: 'twelfth_marksheet' })}>
                      Upload 12th Marksheet
                    </Button>
                  </>
                )}

                {step === 4 && bundle?.student.programme_level === 'PHD' && (
                  <>
                    <Text variant="titleSmall" style={[styles.subHeading, { color: colors.primary }]}>
                      PhD Research Academic Profile
                    </Text>
                    <TextInput mode="outlined" label="Research Topic" value={phd.research_topic} onChangeText={v => setPhd({ ...phd, research_topic: v })} multiline style={styles.inp} />
                    <ResponsiveGrid minItemWidth={230}>
                      <TextInput mode="outlined" label="Research Registration Number" value={phd.research_registration_number} onChangeText={v => setPhd({ ...phd, research_registration_number: v })} />
                      <TextInput mode="outlined" label="Supervisor Name" value={phd.supervisor_name} onChangeText={v => setPhd({ ...phd, supervisor_name: v })} />
                      <TextInput mode="outlined" label="Comprehensive Exam Status" value={phd.comprehensive_exam_status} onChangeText={v => setPhd({ ...phd, comprehensive_exam_status: v })} />
                      <TextInput mode="outlined" label="Thesis Submission Status" value={phd.thesis_submission_status} onChangeText={v => setPhd({ ...phd, thesis_submission_status: v })} />
                    </ResponsiveGrid>
                    <Button mode="outlined" icon="file-upload" style={styles.uploadBtn} onPress={() => navigation.navigate('UploadDocument', { defaultType: 'phd_certificate' })}>
                      Upload PhD Certificates
                    </Button>
                  </>
                )}

                {step === 4 && bundle?.student.programme_level !== 'PHD' && (
                  <>
                    <Text variant="titleSmall" style={[styles.subHeading, { color: colors.primary }]}>
                      Previous Academic Qualifications (PG / Lateral / Diploma)
                    </Text>
                    {(bundle?.previous_qualifications || []).map(q => (
                      <Card key={q.id} style={[styles.qualCard, { backgroundColor: colors.surfaceMuted, borderColor: colors.border }]}>
                        <Card.Content>
                          <Text variant="labelLarge" style={{ color: colors.textMain }}>{q.qualification_type} • {q.university_name}</Text>
                          <Text variant="bodySmall" style={{ color: colors.textSecondary }}>{q.college_name} ({q.passing_year}) • CGPA/Pct: {q.cgpa || q.percentage || 'N/A'}</Text>
                        </Card.Content>
                      </Card>
                    ))}
                    <Divider style={styles.divider} />
                    <ResponsiveGrid minItemWidth={230}>
                      <TextInput mode="outlined" label="Qualification (e.g. B.Tech / Diploma)" value={qual.qualification_type} onChangeText={v => setQual({ ...qual, qualification_type: v })} />
                      <TextInput mode="outlined" label="University Name" value={qual.university_name} onChangeText={v => setQual({ ...qual, university_name: v })} />
                      <TextInput mode="outlined" label="College Name" value={qual.college_name} onChangeText={v => setQual({ ...qual, college_name: v })} />
                      <TextInput mode="outlined" label="Passing Year" value={qual.passing_year} onChangeText={v => setQual({ ...qual, passing_year: v })} keyboardType="numeric" />
                      <TextInput mode="outlined" label="CGPA" value={qual.cgpa} onChangeText={v => setQual({ ...qual, cgpa: v })} keyboardType="decimal-pad" />
                      <TextInput mode="outlined" label="Percentage" value={qual.percentage} onChangeText={v => setQual({ ...qual, percentage: v })} keyboardType="decimal-pad" />
                    </ResponsiveGrid>
                  </>
                )}

                {err ? <HelperText type="error">{err}</HelperText> : null}
                {msg ? <Text style={[styles.successMsg, { color: colors.success }]}>{msg}</Text> : null}

                <View style={styles.navRow}>
                  {step > 0 && (
                    <Button mode="outlined" onPress={() => setStep(step - 1)} style={styles.flexBtn}>
                      Previous
                    </Button>
                  )}
                  <Button
                    mode="contained"
                    buttonColor={colors.primary}
                    textColor="#FFFFFF"
                    loading={saving}
                    disabled={saving}
                    onPress={() => saveStep(step < 4 ? step + 1 : undefined)}
                    style={styles.flexBtn}>
                    {step < 4 ? 'Save & Next' : 'Save Draft'}
                  </Button>
                </View>
              </Card.Content>
            </Card>
          )}
        </ResponsiveContainer>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  card: { borderRadius: RADII.lg, borderWidth: 1 },
  cardBody: { gap: 8 },
  inp: { marginTop: 4 },
  uploadBtn: { marginTop: 8 },
  subHeading: { fontWeight: '700', marginBottom: 4 },
  qualCard: { marginBottom: 8, borderWidth: 1, borderRadius: RADII.sm + 2 },
  divider: { marginVertical: 8 },
  successMsg: { fontWeight: '600', marginTop: 6 },
  navRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 12 },
  flexBtn: { flex: 1, minWidth: 130 },
});
