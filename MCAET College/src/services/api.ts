import { apiClient } from './apiClient';
import type {
  AcademicDocument,
  AttendanceRosterStudent,
  AuthUser,
  CalendarEventItem,
  DigitalIdCardData,
  ExportFieldDefinition,
  ExportPreviewResponse,
  NoticeItem,
  NotificationItem,
  NotificationPreferences,
  ProfileCompletionData,
  PublicCatalog,
  SemesterHistoryItem,
  SemesterResult,
  StudentAttendanceSummary,
  StudentFullBundle,
  SupportTicketItem,
  TimetableSlotItem,
} from '../types';

export const authApi = {
  async registerStudent(payload: Record<string, any>) {
    const res = await apiClient.post('/auth/register/student', payload);
    return res.data.data;
  },
  async registerProfessor(payload: Record<string, any>) {
    const res = await apiClient.post('/auth/register/professor', payload);
    return res.data.data;
  },
  async resubmitProfessor(payload: Record<string, any>) {
    const res = await apiClient.post('/auth/register/professor/resubmit', payload);
    return res.data.data;
  },
  async verifyEmail(payload: { email: string; otp?: string; token?: string }) {
    const res = await apiClient.post('/auth/verify-email', payload);
    return res.data.data;
  },
  async resendVerification(email: string) {
    const res = await apiClient.post('/auth/resend-verification', { email });
    return res.data.data;
  },
  async login(payload: { email: string; password: string }): Promise<{
    access_token: string;
    refresh_token: string;
    user: AuthUser;
  }> {
    const res = await apiClient.post('/auth/login', payload);
    return res.data.data;
  },
  async logout(refreshToken?: string) {
    const res = await apiClient.post('/auth/logout', { refresh_token: refreshToken });
    return res.data.data;
  },
  async forgotPassword(email: string) {
    const res = await apiClient.post('/auth/forgot-password', { email });
    return res.data.data;
  },
  async resetPassword(payload: {
    email: string;
    otp: string;
    new_password: string;
    confirm_password: string;
  }) {
    const res = await apiClient.post('/auth/reset-password', payload);
    return res.data.data;
  },
  async getStatus() {
    const res = await apiClient.get('/auth/status');
    return res.data.data;
  },
};

export const academicApi = {
  async getCatalog(): Promise<PublicCatalog> {
    const res = await apiClient.get('/academic/catalog');
    return res.data.data;
  },
  async listMySemesters(): Promise<SemesterResult[]> {
    const res = await apiClient.get('/academic/semesters');
    return res.data.data;
  },
  async submitSemesterResult(payload: Record<string, any>): Promise<SemesterResult> {
    const res = await apiClient.post('/academic/semesters', payload);
    return res.data.data;
  },
};

export const studentApi = {
  async getMyRecord(): Promise<StudentFullBundle> {
    const res = await apiClient.get('/students/me');
    return res.data.data;
  },
  async savePersonal(payload: Record<string, any>) {
    const res = await apiClient.put('/students/me/personal', payload);
    return res.data.data;
  },
  async saveAdmission(payload: Record<string, any>) {
    const res = await apiClient.put('/students/me/admission', payload);
    return res.data.data;
  },
  async saveTenth(payload: Record<string, any>) {
    const res = await apiClient.put('/students/me/tenth', payload);
    return res.data.data;
  },
  async saveTwelfth(payload: Record<string, any>) {
    const res = await apiClient.put('/students/me/twelfth', payload);
    return res.data.data;
  },
  async addQualification(payload: Record<string, any>) {
    const res = await apiClient.post('/students/me/qualifications', payload);
    return res.data.data;
  },
  async deleteQualification(id: string) {
    const res = await apiClient.delete(`/students/me/qualifications/${id}`);
    return res.data.data;
  },
  async savePhdProfile(payload: Record<string, any>) {
    const res = await apiClient.put('/students/me/phd-profile', payload);
    return res.data.data;
  },
  async updatePermittedProfile(payload: Record<string, any>) {
    const res = await apiClient.patch('/students/me/permitted-profile', payload);
    return res.data.data;
  },
  async submitApplication() {
    const res = await apiClient.post('/students/me/submit');
    return res.data.data;
  },
  async createCorrectionRequest(payload: Record<string, any>) {
    const res = await apiClient.post('/students/me/correction-requests', payload);
    return res.data.data;
  },
  async advanceSemester(remarks = ''): Promise<StudentFullBundle> {
    const res = await apiClient.post('/students/me/semester/advance', { remarks });
    return res.data.data;
  },
  async updateSemester(payload: {
    new_semester: number;
    academic_session?: string;
    reason?: string;
  }): Promise<StudentFullBundle> {
    const res = await apiClient.patch('/students/me/semester', payload);
    return res.data.data;
  },
  async getSemesterHistory(): Promise<SemesterHistoryItem[]> {
    const res = await apiClient.get('/students/me/semester-history');
    return res.data.data;
  },
  async getMyCompletion(): Promise<ProfileCompletionData> {
    const res = await apiClient.get('/students/me/completion');
    return res.data.data;
  },
};

export const documentApi = {
  async uploadDocument(
    documentType: string,
    file: { uri: string; name: string; type: string; webFile?: any },
    onProgress?: (pct: number) => void,
    replaceDocumentId?: string,
    metadata?: {
      document_title?: string;
      document_category?: string;
      document_description?: string;
      upload_date?: string;
    },
  ): Promise<AcademicDocument> {
    const form = new FormData();
    form.append('document_type', documentType);
    if (replaceDocumentId) {
      form.append('replace_document_id', replaceDocumentId);
    }
    if (metadata?.document_title) {
      form.append('document_title', metadata.document_title);
    }
    if (metadata?.document_category) {
      form.append('document_category', metadata.document_category);
    }
    if (metadata?.document_description) {
      form.append('document_description', metadata.document_description);
    }
    if (metadata?.upload_date) {
      form.append('upload_date', metadata.upload_date);
    }
    if (file.webFile) {
      form.append('file', file.webFile, file.name);
    } else {
      form.append('file', {
        uri: file.uri,
        name: file.name,
        type: file.type,
      } as any);
    }

    const res = await apiClient.post('/documents/upload', form, {
      timeout: 60000,
      onUploadProgress: evt => {
        if (onProgress && evt.total) {
          onProgress(Math.round((evt.loaded * 100) / evt.total));
        }
      },
    });
    return res.data.data;
  },
  async listMyDocuments(): Promise<AcademicDocument[]> {
    const res = await apiClient.get('/documents/my');
    return res.data.data;
  },
  async getAccessUrl(documentId: string): Promise<{ access_url: string; document: AcademicDocument }> {
    const res = await apiClient.get(`/documents/${documentId}/access-url`);
    return res.data.data;
  },
};

export const professorApi = {
  async getDashboard() {
    const res = await apiClient.get('/professors/dashboard');
    return res.data.data;
  },
  async getAssignments() {
    const res = await apiClient.get('/professors/assignments');
    return res.data.data;
  },
  async listStudents(params: Record<string, any>) {
    const res = await apiClient.get('/professors/students', { params });
    return res.data.data;
  },
  async getStudentDetail(studentId: string): Promise<StudentFullBundle> {
    const res = await apiClient.get(`/professors/students/${studentId}`);
    return res.data.data;
  },
  async verifyStudent(studentId: string, payload: Record<string, any>): Promise<StudentFullBundle> {
    const res = await apiClient.post(`/professors/students/${studentId}/verify`, payload);
    return res.data.data;
  },
  async decideStudentRegistration(studentId: string, decision: 'approved' | 'rejected', remarks = '') {
    const res = await apiClient.post(`/professors/students/${studentId}/registration-decision`, {
      decision,
      remarks,
    });
    return res.data.data;
  },
  async getVerificationHistory() {
    const res = await apiClient.get('/professors/verification-history');
    return res.data.data;
  },
  async updateProfile(payload: Record<string, any>) {
    const res = await apiClient.patch('/professors/me', payload);
    return res.data.data;
  },
};

export const adminApi = {
  async getDashboard() {
    const res = await apiClient.get('/admin/dashboard');
    return res.data.data;
  },
  async listProfessors(params?: Record<string, any>) {
    const res = await apiClient.get('/admin/professors', { params });
    return res.data.data;
  },
  async decideProfessor(professorId: string, decision: string, remarks: string) {
    const res = await apiClient.post(`/admin/professors/${professorId}/decision`, { decision, remarks });
    return res.data.data;
  },
  async assignProfessor(payload: Record<string, any>) {
    const res = await apiClient.post('/admin/professor-assignments', payload);
    return res.data.data;
  },
  async removeAssignment(assignmentId: string) {
    const res = await apiClient.delete(`/admin/professor-assignments/${assignmentId}`);
    return res.data.data;
  },
  async listStudents(params?: Record<string, any>) {
    const res = await apiClient.get('/admin/students', { params });
    return res.data.data;
  },
  async getStudentDetail(studentId: string): Promise<StudentFullBundle> {
    const res = await apiClient.get(`/admin/students/${studentId}`);
    return res.data.data;
  },
  async decideStudent(studentId: string, decision: string, remarks: string) {
    const res = await apiClient.post(`/admin/students/${studentId}/decision`, { decision, remarks });
    return res.data.data;
  },
  async decideStudentRegistration(studentId: string, decision: 'approved' | 'rejected', remarks = '') {
    const res = await apiClient.post(`/admin/students/${studentId}/registration-decision`, {
      decision,
      remarks,
    });
    return res.data.data;
  },
  async createAdmin(payload: { full_name: string; email: string; password: string }) {
    const res = await apiClient.post('/admin/admins', payload);
    return res.data.data;
  },
  async listDocuments(params?: Record<string, any>) {
    const res = await apiClient.get('/admin/documents', { params });
    return res.data.data;
  },
  async verifyDocument(
    documentId: string,
    decision: 'approved' | 'rejected' | 'correction_required',
    remarks = '',
  ) {
    const res = await apiClient.post(`/admin/documents/${documentId}/verify`, { decision, remarks });
    return res.data.data;
  },
  async updateUserStatus(userId: string, status: 'active' | 'suspended', reason: string) {
    const res = await apiClient.patch(`/admin/users/${userId}/status`, { status, reason });
    return res.data.data;
  },
  async upsertDepartment(payload: Record<string, any>) {
    const res = await apiClient.put('/admin/departments', payload);
    return res.data.data;
  },
  async upsertProgramme(payload: Record<string, any>) {
    const res = await apiClient.put('/admin/programmes', payload);
    return res.data.data;
  },
  async upsertSession(payload: Record<string, any>) {
    const res = await apiClient.put('/admin/sessions', payload);
    return res.data.data;
  },
  async upsertSection(payload: Record<string, any>) {
    const res = await apiClient.put('/admin/sections', payload);
    return res.data.data;
  },
  async listCorrectionRequests(status?: string) {
    const res = await apiClient.get('/admin/correction-requests', { params: status ? { status } : {} });
    return res.data.data;
  },
  async resolveCorrectionRequest(requestId: string, decision: 'approved' | 'rejected', remarks: string) {
    const res = await apiClient.post(`/admin/correction-requests/${requestId}/resolve`, null, {
      params: { decision, remarks },
    });
    return res.data.data;
  },
  async listAuditLogs(params?: Record<string, any>) {
    const res = await apiClient.get('/admin/audit-logs', { params });
    return res.data.data;
  },
  async getSettings() {
    const res = await apiClient.get('/admin/settings');
    return res.data.data;
  },
  async updateSetting(key: string, value: any) {
    const res = await apiClient.put(`/admin/settings/${key}`, { value });
    return res.data.data;
  },
  async exportStudentsReport(format: 'json' | 'csv' = 'json', params?: Record<string, any>) {
    const res = await apiClient.get('/reports/students', {
      params: { format, ...params },
      responseType: format === 'csv' ? 'text' : 'json',
    });
    return res.data;
  },
  async getExportFields(): Promise<ExportFieldDefinition[]> {
    const res = await apiClient.get('/reports/students/fields');
    return res.data.data;
  },
  async previewStudentsExport(payload: Record<string, any>): Promise<ExportPreviewResponse> {
    const res = await apiClient.post('/reports/students/export', { ...payload, format: 'preview' });
    return res.data.data;
  },
  async downloadStudentsExport(
    payload: Record<string, any>,
    format: 'csv' | 'xlsx' | 'pdf',
  ): Promise<{ buffer: ArrayBuffer; contentType: string; filename: string }> {
    const res = await apiClient.post(
      '/reports/students/export',
      { ...payload, format },
      { responseType: 'arraybuffer', timeout: 60000 },
    );
    const ext = format;
    return {
      buffer: res.data,
      contentType: String(res.headers?.['content-type'] || 'application/octet-stream'),
      filename: `mcaet_students_report.${ext}`,
    };
  },
};

export const notificationApi = {
  async list(
    unreadOnly = false,
    category?: string,
    page = 1,
  ): Promise<{ items: NotificationItem[]; total: number; unread_count: number }> {
    const res = await apiClient.get('/notifications', {
      params: {
        unread_only: unreadOnly,
        ...(category ? { category } : {}),
        page,
      },
    });
    return res.data.data;
  },
  async getPreferences(): Promise<NotificationPreferences> {
    const res = await apiClient.get('/notifications/preferences');
    return res.data.data;
  },
  async updatePreferences(payload: Partial<NotificationPreferences>): Promise<NotificationPreferences> {
    const res = await apiClient.put('/notifications/preferences', payload);
    return res.data.data;
  },
  async markRead(id: string) {
    const res = await apiClient.patch(`/notifications/${id}/read`);
    return res.data.data;
  },
  async markAllRead() {
    const res = await apiClient.post('/notifications/read-all');
    return res.data.data;
  },
};

export const noticeApi = {
  async list(params?: Record<string, any>): Promise<{ items: NoticeItem[]; total: number }> {
    const res = await apiClient.get('/notices', { params });
    return res.data.data;
  },
  async create(payload: Record<string, any>): Promise<NoticeItem> {
    const res = await apiClient.post('/notices', payload);
    return res.data.data;
  },
  async update(id: string, payload: Record<string, any>): Promise<NoticeItem> {
    const res = await apiClient.put(`/notices/${id}`, payload);
    return res.data.data;
  },
  async publish(id: string): Promise<NoticeItem> {
    const res = await apiClient.post(`/notices/${id}/publish`);
    return res.data.data;
  },
  async remove(id: string) {
    const res = await apiClient.delete(`/notices/${id}`);
    return res.data.data;
  },
  async getAttachmentUrl(id: string): Promise<{ access_url: string; filename?: string }> {
    const res = await apiClient.get(`/notices/${id}/attachment-url`);
    return res.data.data;
  },
};

export const calendarApi = {
  async list(params?: Record<string, any>): Promise<CalendarEventItem[]> {
    const res = await apiClient.get('/calendar', { params });
    return res.data.data;
  },
  async create(payload: Record<string, any>): Promise<CalendarEventItem> {
    const res = await apiClient.post('/calendar', payload);
    return res.data.data;
  },
  async update(id: string, payload: Record<string, any>): Promise<CalendarEventItem> {
    const res = await apiClient.put(`/calendar/${id}`, payload);
    return res.data.data;
  },
  async remove(id: string) {
    const res = await apiClient.delete(`/calendar/${id}`);
    return res.data.data;
  },
};

export const timetableApi = {
  async getMy(academicSession?: string): Promise<TimetableSlotItem[]> {
    const res = await apiClient.get('/timetables/my', {
      params: academicSession ? { academic_session: academicSession } : {},
    });
    return res.data.data;
  },
  async listAdmin(params?: Record<string, any>): Promise<TimetableSlotItem[]> {
    const res = await apiClient.get('/timetables', { params });
    return res.data.data;
  },
  async getFacultyOptions(departmentCode?: string) {
    const res = await apiClient.get('/timetables/faculty-options', {
      params: departmentCode ? { department_code: departmentCode } : {},
    });
    return res.data.data;
  },
  async create(payload: Record<string, any>): Promise<TimetableSlotItem> {
    const res = await apiClient.post('/timetables', payload);
    return res.data.data;
  },
  async remove(id: string) {
    const res = await apiClient.delete(`/timetables/${id}`);
    return res.data.data;
  },
};

export const attendanceApi = {
  async getRoster(params: {
    department_code: string;
    programme_code: string;
    semester_number: number;
    section_name: string;
    subject_code: string;
    attendance_date: string;
    session_label?: string;
  }): Promise<AttendanceRosterStudent[]> {
    const res = await apiClient.get('/attendance/roster', { params });
    return res.data.data;
  },
  async mark(payload: Record<string, any>) {
    const res = await apiClient.post('/attendance/mark', payload);
    return res.data.data;
  },
  async update(recordId: string, payload: { status: 'present' | 'absent'; reason: string }) {
    const res = await apiClient.patch(`/attendance/${recordId}`, payload);
    return res.data.data;
  },
  async getMy(params?: Record<string, any>): Promise<StudentAttendanceSummary> {
    const res = await apiClient.get('/attendance/my', { params });
    return res.data.data;
  },
  async getAdminReports(params?: Record<string, any>) {
    const res = await apiClient.get('/attendance/reports', { params });
    return res.data.data;
  },
};

export const helpdeskApi = {
  async createTicket(payload: Record<string, any>): Promise<SupportTicketItem> {
    const res = await apiClient.post('/helpdesk/tickets', payload);
    return res.data.data;
  },
  async listMyTickets(): Promise<SupportTicketItem[]> {
    const res = await apiClient.get('/helpdesk/tickets/my');
    return res.data.data;
  },
  async listStaffTickets(params?: Record<string, any>): Promise<{ items: SupportTicketItem[]; total: number }> {
    const res = await apiClient.get('/helpdesk/tickets', { params });
    return res.data.data;
  },
  async reviewTicket(ticketId: string, payload: Record<string, any>): Promise<SupportTicketItem> {
    const res = await apiClient.post(`/helpdesk/tickets/${ticketId}/review`, payload);
    return res.data.data;
  },
};

export const idCardApi = {
  async getMyCard(): Promise<DigitalIdCardData> {
    const res = await apiClient.get('/id-cards/my');
    return res.data.data;
  },
  async downloadMyCardPdf(): Promise<{ buffer: ArrayBuffer; contentType: string; filename: string }> {
    const res = await apiClient.get('/id-cards/my/pdf', { responseType: 'arraybuffer', timeout: 60000 });
    return {
      buffer: res.data,
      contentType: String(res.headers?.['content-type'] || 'application/pdf'),
      filename: 'MCAET_Student_ID_Card.pdf',
    };
  },
};

export const erpReportsApi = {
  async getMyAcademicSummary() {
    const res = await apiClient.get('/reports/students/me/academic-summary');
    return res.data.data;
  },
  async downloadMyAcademicSummaryPdf(): Promise<{ buffer: ArrayBuffer; contentType: string; filename: string }> {
    const res = await apiClient.get('/reports/students/me/academic-summary/pdf', {
      responseType: 'arraybuffer',
      timeout: 60000,
    });
    return {
      buffer: res.data,
      contentType: String(res.headers?.['content-type'] || 'application/pdf'),
      filename: 'MCAET_Consolidated_Academic_Summary.pdf',
    };
  },
  async downloadStudentAcademicSummaryPdf(studentId: string): Promise<{ buffer: ArrayBuffer; contentType: string; filename: string }> {
    const res = await apiClient.get(`/reports/students/${studentId}/academic-summary/pdf`, {
      responseType: 'arraybuffer',
      timeout: 60000,
    });
    return {
      buffer: res.data,
      contentType: String(res.headers?.['content-type'] || 'application/pdf'),
      filename: `MCAET_Academic_Summary_${studentId}.pdf`,
    };
  },
};

export const analyticsApi = {
  async getAdminAnalytics(params?: Record<string, any>) {
    const res = await apiClient.get('/admin/analytics', { params });
    return res.data.data;
  },
};

export const bulkImportApi = {
  async downloadTemplate(format: 'xlsx' | 'csv' = 'xlsx'): Promise<{ buffer: ArrayBuffer; contentType: string; filename: string }> {
    const res = await apiClient.get('/admin/bulk-import/template', {
      params: { format },
      responseType: 'arraybuffer',
    });
    return {
      buffer: res.data,
      contentType: String(res.headers?.['content-type'] || 'application/octet-stream'),
      filename: `mcaet_student_import_template.${format}`,
    };
  },
  async previewFile(file: { uri: string; name: string; type: string; webFile?: any }) {
    const form = new FormData();
    if (file.webFile) {
      form.append('file', file.webFile, file.name);
    } else {
      form.append('file', { uri: file.uri, name: file.name, type: file.type } as any);
    }
    const res = await apiClient.post('/admin/bulk-import/preview', form, { timeout: 60000 });
    return res.data.data;
  },
  async downloadErrorsCsv(invalidRows: Array<Record<string, any>>) {
    const res = await apiClient.post('/admin/bulk-import/errors-csv', invalidRows, { responseType: 'arraybuffer' });
    return {
      buffer: res.data,
      contentType: 'text/csv',
      filename: 'mcaet_import_errors.csv',
    };
  },
  async commitImport(payload: { csv_or_xlsx_filename: string; auto_approve: boolean; rows: Array<Record<string, any>> }) {
    const res = await apiClient.post('/admin/bulk-import/commit', payload, { timeout: 60000 });
    return res.data.data;
  },
  async getHistory() {
    const res = await apiClient.get('/admin/bulk-import/history');
    return res.data.data;
  },
};
