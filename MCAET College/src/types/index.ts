export type UserRole = 'student' | 'professor' | 'admin';

export type ApplicationStatus =
  | 'email_verification_pending'
  | 'profile_incomplete'
  | 'submitted'
  | 'professor_review_pending'
  | 'correction_required'
  | 'professor_approved'
  | 'admin_review_pending'
  | 'approved'
  | 'rejected'
  | 'suspended';

export interface AuthUser {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
  status: string;
  email_verified: boolean;
  student_id?: string;
  professor_id?: string;
  enrollment_number?: string;
  employee_id?: string;
  department_code?: string;
  programme_code?: string;
  programme_level?: 'UG' | 'PG' | 'PHD';
  application_status?: ApplicationStatus;
  approval_status?: string;
  designation?: string;
}

export interface Department {
  id: string;
  code: string;
  name: string;
  short_description: string;
  established_year?: string;
  is_active: boolean;
}

export interface Programme {
  id: string;
  code: string;
  name: string;
  degree_type: 'B.Tech' | 'M.Tech' | 'Ph.D.';
  level: 'UG' | 'PG' | 'PHD';
  department_code: string;
  total_semesters: number;
  duration_years: number;
  is_active: boolean;
}

export interface AcademicSession {
  id: string;
  name: string;
  start_year: number;
  end_year: number;
  is_current: boolean;
  is_active: boolean;
}

export interface SectionItem {
  id: string;
  name: string;
  department_code: string;
  programme_code: string;
  academic_year: number;
  is_active: boolean;
}

export interface PublicCatalog {
  institution: Record<string, any>;
  administration_reference: Array<{ position: string; name: string; email?: string; source?: string }>;
  faculty_directory_reference: Array<{ name: string; designation: string; department_code: string }>;
  departments: Department[];
  programmes: Programme[];
  academic_sessions: AcademicSession[];
  sections: SectionItem[];
}

export interface SemesterSubject {
  id?: string;
  subject_name: string;
  subject_code: string;
  credits: number;
  max_marks: number;
  obtained_marks: number;
  grade: string;
}

export interface SemesterResult {
  id: string;
  student_id: string;
  programme_code: string;
  semester_number: number;
  academic_session: string;
  examination_type: 'Regular' | 'Backlog' | 'Special' | 'Improvement';
  result_declaration_date: string;
  sgpa: number;
  cgpa: number;
  result_status: 'Pass' | 'Fail' | 'Back' | 'Incomplete' | 'Promoted' | 'Result Awaited';
  marksheet_doc_id?: string | null;
  verification_status: string;
  is_locked: boolean;
  remarks?: string | null;
  subjects: SemesterSubject[];
}

export interface SemesterHistoryItem {
  id: string;
  student_id: string;
  from_semester: number;
  to_semester: number;
  action: string;
  academic_session?: string;
  remarks?: string;
  created_at: string;
}

export interface AcademicDocument {
  id: string;
  document_type: string;
  original_filename: string;
  mime_type: string;
  file_size_bytes: number;
  unique_file_id: string;
  verification_status: string;
  verification_remarks?: string | null;
  document_title?: string | null;
  document_category?: string | null;
  document_description?: string | null;
  upload_date?: string | null;
  student_name?: string;
  enrollment_number?: string;
  department_code?: string;
  created_at: string;
}

export interface StudentRecord {
  id: string;
  user_id: string;
  full_name: string;
  email: string;
  enrollment_number: string;
  registration_number?: string | null;
  department_code: string;
  programme_code: string;
  programme_level: 'UG' | 'PG' | 'PHD';
  admission_year: number;
  academic_session: string;
  current_academic_year: number;
  current_semester: number;
  section_name: string;
  application_status: ApplicationStatus;
  approval_status?: string;
  personal_info?: Record<string, any> | null;
  admission_info?: Record<string, any> | null;
  tenth_info?: Record<string, any> | null;
  twelfth_info?: Record<string, any> | null;
  phd_profile?: Record<string, any> | null;
  verification_summary?: Record<string, string>;
  professor_remarks?: string | null;
  admin_remarks?: string | null;
}

export interface StudentFullBundle {
  student: StudentRecord;
  previous_qualifications: Array<Record<string, any>>;
  semester_results: SemesterResult[];
  documents: AcademicDocument[];
  semester_history?: SemesterHistoryItem[];
  approval_history?: Array<Record<string, any>>;
  correction_requests?: Array<Record<string, any>>;
  verification_records?: Array<Record<string, any>>;
}

export interface ExportFieldDefinition {
  key: string;
  label: string;
}

export interface ExportPreviewResponse {
  total: number;
  selected_fields: string[];
  column_labels: Record<string, string>;
  page: number;
  page_size: number;
  rows: Array<Record<string, any>>;
}

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  category: string;
  is_read: boolean;
  created_at: string;
}
