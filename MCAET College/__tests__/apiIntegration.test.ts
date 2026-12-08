import { AxiosError } from 'axios';
import { apiClient, normalizeApiError } from '../src/services/apiClient';
import { documentApi } from '../src/services/api';
import { useAuthStore } from '../src/store/authStore';

describe('API Integration, Upload Progress, Error Handling & Auth Store', () => {
  test('normalizes offline network errors cleanly', () => {
    const err = new AxiosError('Network Error');
    const normalized = normalizeApiError(err);
    expect(normalized.isOffline).toBe(true);
    expect(normalized.code).toBe('NETWORK_ERROR');
  });

  test('uploads document and reports progress percentage', async () => {
    const postSpy = jest.spyOn(apiClient, 'post').mockImplementation(async (_url, _body, config) => {
      if (config?.onUploadProgress) {
        config.onUploadProgress({ loaded: 50, total: 100 } as any);
        config.onUploadProgress({ loaded: 100, total: 100 } as any);
      }
      return {
        data: {
          success: true,
          data: {
            id: 'doc-1',
            document_type: 'tenth_marksheet',
            original_filename: '10th.pdf',
            mime_type: 'application/pdf',
            file_size_bytes: 1024,
            unique_file_id: 'uuid-1',
            verification_status: 'pending',
            created_at: '2026-12-08T00:00:00Z',
          },
        },
      } as any;
    });

    const progressUpdates: number[] = [];
    const doc = await documentApi.uploadDocument(
      'tenth_marksheet',
      { uri: 'file:///10th.pdf', name: '10th.pdf', type: 'application/pdf' },
      pct => progressUpdates.push(pct),
    );

    expect(doc.id).toBe('doc-1');
    expect(progressUpdates).toEqual([50, 100]);
    postSpy.mockRestore();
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
