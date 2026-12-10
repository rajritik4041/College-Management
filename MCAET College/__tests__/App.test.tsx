import React from 'react';
import { render, waitFor } from '@testing-library/react-native';
import App from '../App';
import { apiClient } from '../src/services/apiClient';
import { useAuthStore } from '../src/store/authStore';

describe('Role-Based Navigation & App Rendering', () => {
  beforeEach(() => {
    jest.spyOn(apiClient, 'get').mockResolvedValue({
      data: {
        success: true,
        data: {
          institution: {},
          administration_reference: [],
          faculty_directory_reference: [],
          departments: [],
          programmes: [],
          academic_sessions: [],
          sections: [],
          counts: { total_students: 0, approved_students: 0, pending_registrations: 0, pending_professor_approvals: 0 },
          department_statistics: [],
          student: {
            id: 's1',
            user_id: 'u1',
            full_name: 'Ananya Verma',
            email: 'ananya@mcaet.in',
            enrollment_number: 'MCAET26AE001',
            department_code: 'AE',
            programme_code: 'BTECH_AE',
            programme_level: 'UG',
            admission_year: 2026,
            academic_session: '2026-27',
            current_academic_year: 1,
            current_semester: 1,
            section_name: 'A',
            application_status: 'profile_incomplete',
          },
          previous_qualifications: [],
          semester_results: [],
          documents: [],
          professor: { full_name: 'Dr. Faculty', designation: 'Asst Prof', department_code: 'FMPE', employee_id: 'EMP1' },
          assignments: [],
          statistics: { total_assigned_students: 0, pending_verification: 0, professor_approved: 0, correction_required: 0, rejected: 0 },
          recent_verifications: [],
        },
      },
    } as any);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('renders Onboarding when unauthenticated', async () => {
    useAuthStore.setState({ isHydrating: false, isAuthenticated: false, user: null });
    const { getByText } = await render(<App />);
    await waitFor(() => {
      expect(getByText('Sign In (Student / Faculty / Admin)')).toBeTruthy();
      expect(getByText('New Student Registration')).toBeTruthy();
    });
  });

  test('renders Student Portal when authenticated as student', async () => {
    useAuthStore.setState({
      isHydrating: false,
      isAuthenticated: true,
      user: {
        id: 'u1',
        email: 'ananya@mcaet.in',
        full_name: 'Ananya Verma',
        role: 'student',
        status: 'active',
        email_verified: true,
      },
    });
    const { getByText } = await render(<App />);
    await waitFor(() => {
      expect(getByText('Student Portal')).toBeTruthy();
    });
  });

  test('renders Faculty Verification Portal when authenticated as professor', async () => {
    useAuthStore.setState({
      isHydrating: false,
      isAuthenticated: true,
      user: {
        id: 'u2',
        email: 'prof@mcaet.in',
        full_name: 'Dr. Faculty',
        role: 'professor',
        status: 'active',
        email_verified: true,
      },
    });
    const { getByText } = await render(<App />);
    await waitFor(() => {
      expect(getByText('Faculty Verification Portal')).toBeTruthy();
    });
  });

  test('renders Admin Control Center when authenticated as admin', async () => {
    useAuthStore.setState({
      isHydrating: false,
      isAuthenticated: true,
      user: {
        id: 'u3',
        email: 'admin@mcaet.in',
        full_name: 'MCAET Admin',
        role: 'admin',
        status: 'active',
        email_verified: true,
      },
    });
    const { getByText } = await render(<App />);
    await waitFor(() => {
      expect(getByText('Admin Control Center')).toBeTruthy();
    });
  });
});
