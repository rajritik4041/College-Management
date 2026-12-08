import { AxiosError } from 'axios';
import { apiClient, normalizeApiError } from '../src/services/apiClient';
import { adminApi, documentApi, studentApi } from '../src/services/api';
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
});
