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
  profile_completion?: ProfileCompletionData;
}

export interface ProfileCompletionItem {
  key: string;
  label: string;
  status: string;
  required: boolean;
  remarks?: string | null;
}

export interface ProfileCompletionData {
  completion_percentage: number;
  verification_percentage: number;
  items: ProfileCompletionItem[];
  action_required: string[];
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

export interface NotificationPreferences {
  in_app_enabled: boolean;
  email_enabled: boolean;
  categories: Record<string, boolean>;
}

export interface NoticeItem {
  id: string;
  title: string;
  content: string;
  category: 'general' | 'important' | 'examination' | 'academic';
  target_audience: string;
  target_departments: string[];
  target_programmes: string[];
  target_semesters: number[];
  target_sections: string[];
  is_pinned: boolean;
  is_published: boolean;
  is_expired?: boolean;
  is_scheduled?: boolean;
  is_previous?: boolean;
  publish_at?: string | null;
  expires_at?: string | null;
  attachment_doc_id?: string | null;
  attachment_filename?: string | null;
  created_by_name?: string;
  created_by_role?: string;
  created_at: string;
}

export interface CalendarEventItem {
  id: string;
  title: string;
  description: string;
  event_type: string;
  academic_session: string;
  start_date: string;
  end_date: string;
  department_code?: string | null;
  programme_code?: string | null;
  semester_number?: number | null;
}

export interface TimetableSlotItem {
  id: string;
  department_code: string;
  programme_code: string;
  semester_number: number;
  section_name: string;
  academic_session: string;
  subject_name: string;
  subject_code: string;
  faculty_id: string;
  faculty_name: string;
  classroom: string;
  day_of_week: string;
  start_time: string;
  end_time: string;
}

export interface AttendanceRosterStudent {
  student_id: string;
  full_name: string;
  enrollment_number: string;
  existing_record_id?: string | null;
  existing_status?: 'present' | 'absent' | null;
}

export interface StudentAttendanceSummary {
  overall: {
    total_classes: number;
    attended_classes: number;
    absent_classes: number;
    percentage: number;
  };
  subject_wise: Array<{
    subject_code: string;
    subject_name: string;
    semester_number: number;
    total_classes: number;
    attended_classes: number;
    absent_classes: number;
    percentage: number;
  }>;
  history: Array<Record<string, any>>;
}

export interface SupportTicketItem {
  id: string;
  ticket_id: string;
  student_id: string;
  student_name: string;
  enrollment_number: string;
  department_code: string;
  programme_code: string;
  category: string;
  subject: string;
  description: string;
  requested_value?: string | null;
  supporting_doc_id?: string | null;
  supporting_doc_filename?: string | null;
  status: string;
  assigned_authority: string;
  response_text?: string | null;
  applied_change?: Record<string, any> | null;
  history: Array<Record<string, any>>;
  created_at: string;
  updated_at: string;
}

export interface DigitalIdCardData {
  id: string;
  card_number: string;
  verification_token: string;
  verification_url: string;
  qr_data_uri: string;
  college_name: string;
  university_name: string;
  full_name: string;
  enrollment_number: string;
  department_code: string;
  department_name: string;
  programme_code: string;
  programme_name: string;
  admission_year: number;
  current_semester: number;
  section_name: string;
  photo_url?: string | null;
  is_active: boolean;
  issued_at: string;
}
