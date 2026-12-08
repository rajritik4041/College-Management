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

// Phase 3 Interfaces
export interface ExaminationSlot {
  subject_code: string;
  subject_name: string;
  exam_date: string;
  start_time: string;
  end_time: string;
  exam_centre: string;
}

export interface ExaminationEligibility {
  eligible: boolean;
  reasons: string[];
  attendance_pct?: number;
  marked_classes?: number;
}

export interface ExaminationItem {
  id: string;
  academic_session: string;
  exam_session_name: string;
  programme_code: string;
  department_code: string;
  semester_number: number;
  exam_type: 'Regular' | 'Back' | 'Special' | 'Improvement';
  exam_centre: string;
  application_deadline: string;
  form_published: boolean;
  admit_cards_published: boolean;
  results_published: boolean;
  eligibility_rules: {
    min_attendance_pct: number;
    require_profile_approved: boolean;
    require_minimum_marked_classes: number;
    max_allowed_backlogs: number;
  };
  schedules: ExaminationSlot[];
  eligibility?: ExaminationEligibility;
  my_application?: ExamApplicationItem | null;
}

export interface ExamApplicationItem {
  id: string;
  examination_id: string;
  student_id: string;
  student_name?: string;
  enrollment_number?: string;
  subjects_applied: string[];
  status: string;
  roll_number?: string | null;
  remarks?: string | null;
  result_published?: boolean;
  results?: {
    sgpa?: number;
    cgpa?: number;
    result_status?: string;
    remarks?: string;
  } | null;
  created_at: string;
}

export interface CertificateRequestItem {
  id: string;
  application_number: string;
  certificate_type: string;
  purpose: string;
  student_name?: string;
  enrollment_number?: string;
  status: 'Submitted' | 'Under Review' | 'Approved' | 'Issued' | 'Rejected';
  official_ref_no?: string | null;
  issued_certificate_id?: string | null;
  remarks?: string | null;
  rejection_reason?: string | null;
  created_at: string;
}

export interface SubjectItem {
  id: string;
  subject_code: string;
  subject_name: string;
  academic_session: string;
  department_code: string;
  programme_code: string;
  semester_number: number;
  credits: number;
  subject_type: 'Theory' | 'Practical' | 'Theory+Practical';
  syllabus: string;
  is_elective: boolean;
  prerequisite_codes: string[];
}

export interface ScholarshipItem {
  id: string;
  title: string;
  provider: string;
  description: string;
  eligibility_criteria: string;
  required_documents: string[];
  opening_date: string;
  closing_date: string;
  min_cgpa: number;
  status: 'Draft' | 'Published' | 'Closed';
  eligibility_advisory?: {
    profile_verified_complete: boolean;
    current_cgpa?: number | null;
    advisory_notes: string[];
    requires_manual_verification: boolean;
  };
  my_application?: Record<string, any> | null;
}

export interface PlacementProfile {
  student_id: string;
  skills: string[];
  career_summary?: string;
  preferred_roles: string[];
  linkedin_url?: string | null;
  github_url?: string | null;
  portfolio_url?: string | null;
  resume_doc_id?: string | null;
  resume_document?: { id: string; file_name?: string; status?: string } | null;
  projects: Array<{ title: string; description: string; tech_stack?: string; link?: string }>;
  certifications: Array<{ name: string; issuer: string; issue_date?: string; credential_url?: string }>;
}

export interface PlacementOpportunity {
  id: string;
  title: string;
  company_name: string;
  opportunity_type: 'Placement' | 'Internship' | 'Apprenticeship';
  description: string;
  location: string;
  stipend_or_ctc: string;
  eligible_departments: string[];
  eligible_programmes: string[];
  eligible_semesters: number[];
  required_skills: string[];
  min_cgpa: number;
  deadline: string;
  status: 'Open' | 'Closed' | 'Archived';
  application_count?: number;
  eligible?: boolean;
  eligibility_reasons?: string[];
  my_application_id?: string | null;
  my_application_status?: string | null;
}

export interface AlumniItem {
  id: string;
  full_name: string;
  department_code: string;
  programme_code: string;
  graduation_year: number;
  current_company?: string | null;
  job_title?: string | null;
  location?: string | null;
  linkedin_url?: string | null;
  email?: string | null;
  phone?: string | null;
  enrollment_number?: string | null;
  achievements?: string | null;
  mentorship_available: boolean;
  historical_match_found?: boolean;
  verification_status: string;
  public_consent: {
    show_in_directory: boolean;
    share_email: boolean;
    share_phone: boolean;
    share_company_role: boolean;
    share_location: boolean;
    share_linkedin: boolean;
  };
}

export interface GrievanceTicketItem {
  id: string;
  ticket_id: string;
  category: string;
  subject: string;
  description?: string;
  priority: string;
  assigned_department: string;
  is_anonymous: boolean;
  status: string;
  submitter_name?: string;
  resolution_history: Array<{
    status: string;
    response_message: string;
    responder_name: string;
    responder_role: string;
    updated_at: string;
  }>;
  created_at?: string;
}

export interface BackupLogItem {
  id: string;
  backup_code: string;
  filename: string;
  file_size_bytes: number;
  sha256_checksum: string;
  restore_count: number;
  last_restored_at?: string | null;
  file_present_on_disk?: boolean;
  created_at: string;
}
