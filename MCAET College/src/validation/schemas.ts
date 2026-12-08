import { z } from 'zod';

const numericIntField = (label: string, min: number, max: number) =>
  z.preprocess(
    val => {
      if (typeof val === 'number') {
        return val;
      }
      if (typeof val === 'string') {
        const trimmed = val.trim();
        if (!trimmed) {
          return undefined;
        }
        const parsed = Number(trimmed);
        return Number.isNaN(parsed) ? val : parsed;
      }
      return val;
    },
    z
      .number({ message: `Enter a valid number for ${label}` })
      .int(`${label} must be a whole number`)
      .min(min, `${label} must be between ${min} and ${max}`)
      .max(max, `${label} must be between ${min} and ${max}`),
  );

const numericFloatField = (label: string, min: number, max: number, gtZero = false) =>
  z.preprocess(
    val => {
      if (typeof val === 'number') {
        return val;
      }
      if (typeof val === 'string') {
        const trimmed = val.trim();
        if (!trimmed) {
          return undefined;
        }
        const parsed = Number(trimmed);
        return Number.isNaN(parsed) ? val : parsed;
      }
      return val;
    },
    (gtZero
      ? z.number({ message: `Enter a valid number for ${label}` }).positive(`${label} must be > 0`)
      : z.number({ message: `Enter a valid number for ${label}` }).min(min, `${label} must be between ${min} and ${max}`)
    ).max(max, `${label} must be <= ${max}`),
  );

const strongPassword = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .regex(/[A-Z]/, 'Include at least one uppercase letter')
  .regex(/[a-z]/, 'Include at least one lowercase letter')
  .regex(/\d/, 'Include at least one digit');

export const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

export const studentRegisterSchema = z
  .object({
    full_name: z.string().trim().min(2, 'Full name is required'),
    email: z.string().trim().email('Enter a valid email address'),
    password: strongPassword,
    confirm_password: z.string(),
    enrollment_number: z.string().trim().min(3, 'Enrollment number is required'),
    department_code: z.string().min(2, 'Select department'),
    programme_code: z.string().min(2, 'Select programme'),
    admission_year: numericIntField('Admission Year', 2000, 2035),
    current_semester: numericIntField('Current Semester', 0, 8),
    section_name: z.string().trim().min(1, 'Section is required'),
  })
  .refine(d => d.password === d.confirm_password, {
    message: 'Passwords do not match',
    path: ['confirm_password'],
  });

export const professorRegisterSchema = z
  .object({
    full_name: z.string().trim().min(2, 'Full name is required'),
    official_email: z.string().trim().email('Enter a valid official email'),
    password: strongPassword,
    confirm_password: z.string(),
    employee_id: z.string().trim().min(2, 'Employee ID is required'),
    designation: z.string().trim().min(2, 'Designation is required'),
    department_code: z.string().min(2, 'Select department'),
    mobile_number: z.string().trim().min(10, 'Enter 10-15 digit mobile number').max(15),
    authorization_details: z.string().max(500).optional(),
  })
  .refine(d => d.password === d.confirm_password, {
    message: 'Passwords do not match',
    path: ['confirm_password'],
  });

export const personalInfoSchema = z.object({
  full_name: z.string().trim().min(2, 'Required'),
  father_name: z.string().trim().min(2, "Father's name is required"),
  mother_name: z.string().trim().min(2, "Mother's name is required"),
  date_of_birth: z.string().trim().min(8, 'Use YYYY-MM-DD format'),
  gender: z.string().optional(),
  mobile_number: z.string().trim().min(10, 'Valid mobile required').max(15),
  alternate_mobile_number: z.string().optional(),
  email: z.string().trim().email('Valid email required'),
  permanent_address: z.string().trim().min(5, 'Permanent address required'),
  current_address: z.string().trim().min(5, 'Current address required'),
  state: z.string().trim().min(2, 'State is required'),
  district: z.string().trim().min(2, 'District is required'),
  pin_code: z.string().regex(/^\d{6}$/, 'Enter 6-digit PIN code'),
});

export const schoolResultSchema = z
  .object({
    board_name: z.string().trim().min(2, 'Board name required'),
    school_name: z.string().trim().min(2, 'School name required'),
    stream: z.string().optional(),
    passing_year: numericIntField('Passing Year', 1990, 2035),
    roll_number: z.string().trim().min(2, 'Roll number required'),
    total_marks: numericFloatField('Total Marks', 1, 5000, true),
    obtained_marks: numericFloatField('Obtained Marks', 0, 5000),
    percentage: numericFloatField('Percentage', 0, 100),
    result_status: z.string().trim().min(2, 'Status required'),
  })
  .refine(d => d.obtained_marks <= d.total_marks, {
    message: 'Obtained marks cannot exceed total marks',
    path: ['obtained_marks'],
  });

export const semesterResultSchema = z.object({
  semester_number: numericIntField('Semester Number', 1, 8),
  academic_session: z.string().trim().min(4, 'Academic session required'),
  examination_type: z.enum(['Regular', 'Backlog', 'Special', 'Improvement']),
  result_declaration_date: z.string().trim().min(8, 'YYYY-MM-DD required'),
  sgpa: numericFloatField('SGPA', 0, 10),
  cgpa: numericFloatField('CGPA', 0, 10),
  result_status: z.enum(['Pass', 'Fail', 'Back', 'Incomplete', 'Promoted', 'Result Awaited']),
});
