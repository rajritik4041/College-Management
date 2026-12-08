import { apiClient } from './apiClient';
import type {
  AcademicDocument,
  AuthUser,
  NotificationItem,
  PublicCatalog,
  SemesterResult,
  StudentFullBundle,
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
};

export const documentApi = {
  async uploadDocument(
    documentType: string,
    file: { uri: string; name: string; type: string; webFile?: any },
    onProgress?: (pct: number) => void,
    replaceDocumentId?: string,
  ): Promise<AcademicDocument> {
    const form = new FormData();
    form.append('document_type', documentType);
    if (replaceDocumentId) {
      form.append('replace_document_id', replaceDocumentId);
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
      headers: { 'Content-Type': 'multipart/form-data' },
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
};

export const notificationApi = {
  async list(unreadOnly = false): Promise<{ items: NotificationItem[]; unread_count: number }> {
    const res = await apiClient.get('/notifications', { params: { unread_only: unreadOnly } });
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
