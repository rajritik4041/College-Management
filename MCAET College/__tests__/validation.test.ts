import {
  loginSchema,
  personalInfoSchema,
  professorRegisterSchema,
  schoolResultSchema,
  semesterResultSchema,
  studentRegisterSchema,
} from '../src/validation/schemas';

describe('Zod Form Validation Schemas', () => {
  test('validates login credentials', () => {
    expect(loginSchema.safeParse({ email: 'student@mcaet.in', password: 'abc' }).success).toBe(true);
    expect(loginSchema.safeParse({ email: 'bad-email', password: '' }).success).toBe(false);
  });

  test('enforces student registration password confirmation and strong password', () => {
    const valid = studentRegisterSchema.safeParse({
      full_name: 'Rohan Kumar',
      email: 'rohan@mcaet.in',
      password: 'StrongPass!1',
      confirm_password: 'StrongPass!1',
      enrollment_number: 'MCAET26AE001',
      department_code: 'AE',
      programme_code: 'BTECH_AE',
      admission_year: '2024',
      current_semester: '3',
      section_name: 'A',
    });
    expect(valid.success).toBe(true);

    const mismatch = studentRegisterSchema.safeParse({
      full_name: 'Rohan Kumar',
      email: 'rohan@mcaet.in',
      password: 'StrongPass!1',
      confirm_password: 'Different!1',
      enrollment_number: 'MCAET26AE001',
      department_code: 'AE',
      programme_code: 'BTECH_AE',
      admission_year: 2026,
      current_semester: 1,
      section_name: 'A',
    });
    expect(mismatch.success).toBe(false);
  });

  test('validates professor registration fields', () => {
    const res = professorRegisterSchema.safeParse({
      full_name: 'Dr. Test Faculty',
      official_email: 'faculty@mcaet.edu.in',
      password: 'ProfPass!1',
      confirm_password: 'ProfPass!1',
      employee_id: 'EMP001',
      designation: 'Assistant Professor',
      department_code: 'FMPE',
      mobile_number: '9876543210',
    });
    expect(res.success).toBe(true);
  });

  test('validates personal info PIN code and 10th/12th marks bounds', () => {
    expect(
      personalInfoSchema.safeParse({
        full_name: 'Rohan',
        father_name: 'Suresh',
        mother_name: 'Meena',
        date_of_birth: '2004-01-10',
        mobile_number: '9876543210',
        email: 'rohan@mcaet.in',
        permanent_address: 'Akbarpur, Ambedkar Nagar',
        current_address: 'MCAET Hostel',
        state: 'Uttar Pradesh',
        district: 'Ambedkar Nagar',
        pin_code: '224122',
      }).success,
    ).toBe(true);

    expect(
      schoolResultSchema.safeParse({
        board_name: 'CBSE',
        school_name: 'KV',
        passing_year: 2020,
        roll_number: '12345',
        total_marks: 500,
        obtained_marks: 550,
        percentage: 90,
        result_status: 'Pass',
      }).success,
    ).toBe(false);
  });

  test('validates semester SGPA/CGPA range', () => {
    expect(
      semesterResultSchema.safeParse({
        semester_number: 2,
        academic_session: '2026-27',
        examination_type: 'Regular',
        result_declaration_date: '2026-12-01',
        sgpa: 8.6,
        cgpa: 8.4,
        result_status: 'Pass',
      }).success,
    ).toBe(true);

    expect(
      semesterResultSchema.safeParse({
        semester_number: 3,
        academic_session: '2026-27',
        examination_type: 'Backlog',
        result_declaration_date: '2026-12-01',
        sgpa: 6.2,
        cgpa: 7.1,
        result_status: 'Back',
      }).success,
    ).toBe(true);

    expect(
      semesterResultSchema.safeParse({
        semester_number: 4,
        academic_session: '2026-27',
        examination_type: 'Regular',
        result_declaration_date: '2026-12-01',
        sgpa: 0,
        cgpa: 7.0,
        result_status: 'Incomplete',
      }).success,
    ).toBe(true);

    expect(
      semesterResultSchema.safeParse({
        semester_number: 2,
        academic_session: '2026-27',
        examination_type: 'Regular',
        result_declaration_date: '2026-12-01',
        sgpa: 11.2,
        cgpa: 8.4,
        result_status: 'Pass',
      }).success,
    ).toBe(false);
  });
});
