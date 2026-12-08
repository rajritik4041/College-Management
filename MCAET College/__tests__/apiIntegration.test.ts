import { AxiosError } from 'axios';
import { apiClient, normalizeApiError } from '../src/services/apiClient';
import {
  adminApi,
  alumniApi,
  analyticsApi,
  attendanceApi,
  certificateApi,
  curriculumApi,
  documentApi,
  examinationApi,
  grievanceApi,
  helpdeskApi,
  idCardApi,
  noticeApi,
  placementApi,
  scholarshipApi,
  studentApi,
  systemOpsApi,
  timetableApi,
} from '../src/services/api';
import { useAuthStore } from '../src/store/authStore';

describe('API Integration, Upload Progress, Error Handling & Auth Store', () => {
  test('normalizes offline network errors cleanly', () => {
    const err = new AxiosError('Network Error');
    const normalized = normalizeApiError(err);
    expect(normalized.isOffline).toBe(true);
    expect(normalized.code).toBe('NETWORK_ERROR');
  });

  test('uploads custom other document with metadata and reports progress', async () => {
    const postSpy = jest.spyOn(apiClient, 'post').mockImplementation(async (_url, body, config) => {
      if (config?.onUploadProgress) {
        config.onUploadProgress({ loaded: 50, total: 100 } as any);
        config.onUploadProgress({ loaded: 100, total: 100 } as any);
      }
      expect(body).toBeInstanceOf(FormData);
      return {
        data: {
          success: true,
          data: {
            id: 'doc-other-1',
            document_type: 'other',
            document_title: 'Income Certificate 2026',
            document_category: 'Scholarship',
            original_filename: 'income.pdf',
            mime_type: 'application/pdf',
            file_size_bytes: 2048,
            unique_file_id: 'uuid-other-1',
            verification_status: 'pending',
            created_at: '2026-12-08T00:00:00Z',
          },
        },
      } as any;
    });

    const progressUpdates: number[] = [];
    const doc = await documentApi.uploadDocument(
      'other',
      { uri: 'file:///income.pdf', name: 'income.pdf', type: 'application/pdf' },
      pct => progressUpdates.push(pct),
      undefined,
      {
        document_title: 'Income Certificate 2026',
        document_category: 'Scholarship',
        document_description: 'UP Tehsildar Certificate',
        upload_date: '2026-12-08',
      },
    );

    expect(doc.id).toBe('doc-other-1');
    expect(doc.document_title).toBe('Income Certificate 2026');
    expect(progressUpdates).toEqual([50, 100]);
    postSpy.mockRestore();
  });

  test('calls semester advance and custom student export preview endpoints cleanly', async () => {
    const postSpy = jest.spyOn(apiClient, 'post').mockResolvedValueOnce({
      data: { success: true, data: { student: { current_semester: 4 } } },
    } as any);
    const advRes = await studentApi.advanceSemester('Promoted to next term');
    expect(advRes.student.current_semester).toBe(4);
    expect(postSpy).toHaveBeenCalledWith('/students/me/semester/advance', { remarks: 'Promoted to next term' });
    postSpy.mockRestore();

    const exportSpy = jest.spyOn(apiClient, 'post').mockResolvedValueOnce({
      data: {
        success: true,
        data: {
          total: 1,
          selected_fields: ['enrollment_number', 'full_name', 'study_year'],
          column_labels: { enrollment_number: 'Enrollment Number', full_name: 'Full Name', study_year: 'Study Year' },
          page: 1,
          page_size: 25,
          rows: [{ enrollment_number: 'MCAET24CSE01', full_name: 'Sakshi', study_year: '3rd Year' }],
        },
      },
    } as any);
    const preview = await adminApi.previewStudentsExport({
      department_code: 'CSE',
      study_year: 3,
      fields: ['enrollment_number', 'full_name', 'study_year'],
    });
    expect(preview.total).toBe(1);
    expect(preview.rows[0].study_year).toBe('3rd Year');
    exportSpy.mockRestore();
  });

  test('updates Zustand session state for role-based navigation', async () => {
    await useAuthStore.getState().setSession('acc', 'ref', {
      id: 'u1',
      email: 'prof@mcaet.edu.in',
      full_name: 'Dr. Test',
      role: 'professor',
      status: 'active',
      email_verified: true,
    });
    expect(useAuthStore.getState().isAuthenticated).toBe(true);
    expect(useAuthStore.getState().user?.role).toBe('professor');

    await useAuthStore.getState().logout();
    expect(useAuthStore.getState().isAuthenticated).toBe(false);
    expect(useAuthStore.getState().user).toBeNull();
  });

  test('calls ERP modules (notices, timetable, attendance, helpdesk, ID card, analytics)', async () => {
    const getSpy = jest.spyOn(apiClient, 'get').mockImplementation(async (url: string) => {
      if (url === '/notices') return { data: { success: true, data: { items: [{ id: 'n1', title: 'Exam Circular' }], total: 1 } } } as any;
      if (url === '/timetables/my') return { data: { success: true, data: [{ id: 't1', subject_code: 'CS101' }] } } as any;
      if (url === '/attendance/my') return { data: { success: true, data: { overall: { percentage: 90 }, subject_wise: [], history: [] } } } as any;
      if (url === '/id-cards/my') return { data: { success: true, data: { card_number: 'MCAET-2026-01', enrollment_number: 'MCAET26CSE10' } } } as any;
      if (url === '/admin/analytics') return { data: { success: true, data: { student_analytics: { total_students: 42 } } } } as any;
      return { data: { success: true, data: {} } } as any;
    });
    const postSpy = jest.spyOn(apiClient, 'post').mockResolvedValueOnce({
      data: { success: true, data: { ticket_id: 'MCAET-TKT-ABC123', status: 'Pending' } },
    } as any);

    const n = await noticeApi.list();
    expect(n.total).toBe(1);
    const tt = await timetableApi.getMy();
    expect(tt[0].subject_code).toBe('CS101');
    const att = await attendanceApi.getMy();
    expect(att.overall.percentage).toBe(90);
    const card = await idCardApi.getMyCard();
    expect(card.card_number).toBe('MCAET-2026-01');
    const an = await analyticsApi.getAdminAnalytics();
    expect(an.student_analytics.total_students).toBe(42);
    const tkt = await helpdeskApi.createTicket({ category: 'Name correction', subject: 'Test', description: 'Fix spelling' });
    expect(tkt.ticket_id).toBe('MCAET-TKT-ABC123');

    getSpy.mockRestore();
    postSpy.mockRestore();
  });

  test('calls Phase 3 modules (exams, certificates, curriculum, scholarships, placements, alumni, grievances, systemOps)', async () => {
    const getSpy = jest.spyOn(apiClient, 'get').mockImplementation(async (url: string) => {
      if (url === '/examinations/my') return { data: { success: true, data: [{ id: 'ex1', exam_session_name: 'End Sem' }] } } as any;
      if (url === '/certificates/my') return { data: { success: true, data: [{ id: 'c1', application_number: 'MCAET-CERT-111' }] } } as any;
      if (url === '/curriculum/my') return { data: { success: true, data: { subjects: [{ subject_code: 'CS101' }] } } } as any;
      if (url === '/scholarships') return { data: { success: true, data: [{ id: 'sch1', title: 'UP Merit' }] } } as any;
      if (url === '/placements/stats') return { data: { success: true, data: { open_opportunities: 3 } } } as any;
      if (url === '/alumni/directory') return { data: { success: true, data: [{ id: 'a1', full_name: 'Alumni 1' }] } } as any;
      if (url === '/admin/global-search') return { data: { success: true, data: { total_students: 5, students: [], faculty: [] } } } as any;
      if (url === '/admin/system/health-metrics') return { data: { success: true, data: { database_connected: true } } } as any;
      return { data: { success: true, data: {} } } as any;
    });
    const postSpy = jest.spyOn(apiClient, 'post').mockResolvedValueOnce({
      data: { success: true, data: { ticket_id: 'MCAET-GRV-ABC123' } },
    } as any);

    expect((await examinationApi.listMyExams())[0].id).toBe('ex1');
    expect((await certificateApi.listMyRequests())[0].application_number).toBe('MCAET-CERT-111');
    expect((await curriculumApi.getMyCurriculum()).subjects[0].subject_code).toBe('CS101');
    expect((await scholarshipApi.listScholarships())[0].id).toBe('sch1');
    expect((await placementApi.getStats()).open_opportunities).toBe(3);
    expect((await alumniApi.listDirectory())[0].full_name).toBe('Alumni 1');
    expect((await systemOpsApi.globalSearch({ q: 'Aarav' })).total_students).toBe(5);
    expect((await systemOpsApi.getHealthMetrics()).database_connected).toBe(true);
    expect((await grievanceApi.createGrievance({ category: 'Academic Issues', subject: 'S', description: 'Long desc' })).ticket_id).toBe('MCAET-GRV-ABC123');

    getSpy.mockRestore();
    postSpy.mockRestore();
  });
});
