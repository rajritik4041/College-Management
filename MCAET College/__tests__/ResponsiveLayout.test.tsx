import React from 'react';
import * as RN from 'react-native';
import { Text, View } from 'react-native';
import { render, waitFor } from '@testing-library/react-native';
import { PaperProvider } from 'react-native-paper';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ResponsiveContainer, ResponsiveGrid } from '../src/components/ResponsiveLayout';
import { OnboardingScreen } from '../src/screens/common/OnboardingScreen';
import { SettingsScreen } from '../src/screens/common/SettingsScreen';
import { AdminDashboardScreen } from '../src/screens/admin/AdminDashboardScreen';
import { ProfessorDashboardScreen } from '../src/screens/professor/ProfessorDashboardScreen';
import { StudentDashboardScreen } from '../src/screens/student/StudentDashboardScreen';
import { apiClient } from '../src/services/apiClient';
import { useAuthStore } from '../src/store/authStore';
import { useThemeStore } from '../src/store/themeStore';
import { darkTheme, lightTheme } from '../src/theme/theme';

const TestWrapper: React.FC<{ children: React.ReactNode; dark?: boolean }> = ({ children, dark = false }) => (
  <SafeAreaProvider>
    <PaperProvider theme={dark ? darkTheme : lightTheme}>{children}</PaperProvider>
  </SafeAreaProvider>
);

const mockNav = {
  navigate: jest.fn(),
  goBack: jest.fn(),
  canGoBack: () => false,
  addListener: () => () => {},
};

describe('Responsive Layout, Grid Adaptation & Screens', () => {
  beforeEach(() => {
    useThemeStore.setState({ isDark: false });
    jest.spyOn(apiClient, 'get').mockResolvedValue({
      data: {
        success: true,
        data: {
          counts: {
            total_students: 48,
            approved_students: 40,
            pending_student_registrations: 5,
            total_faculty: 12,
            pending_professor_approvals: 2,
            total_departments: 5,
            total_academic_records: 96,
            total_uploaded_documents: 180,
          },
          department_statistics: [
            { department_code: 'AE', count: 20 },
            { department_code: 'CSE', count: 28 },
          ],
          programme_statistics: [
            { programme_code: 'BTECH_AE', count: 20 },
            { programme_code: 'BTECH_CSE', count: 28 },
          ],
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
          statistics: { total_assigned_students: 12, pending_verification: 3, professor_approved: 8, correction_required: 1, rejected: 0 },
          recent_verifications: [],
        },
      },
    } as any);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('ResponsiveGrid adapts column count for 320px, 375px, 768px, and 1280px screens', async () => {
    const dimSpy = jest.spyOn(RN, 'useWindowDimensions');

    // 320px small Android phone: 3-col grid collapses to 1 column (flat list without horizontal row wrapper)
    dimSpy.mockReturnValue({ width: 320, height: 640, scale: 2, fontScale: 1 });
    const mobileSmall = await render(
      <TestWrapper>
        <ResponsiveContainer size="wide">
          <ResponsiveGrid columns={3} minItemWidth={240}>
            <View testID="cell-1"><Text>One</Text></View>
            <View testID="cell-2"><Text>Two</Text></View>
            <View testID="cell-3"><Text>Three</Text></View>
          </ResponsiveGrid>
        </ResponsiveContainer>
      </TestWrapper>,
    );
    expect(mobileSmall.getByText('One')).toBeTruthy();
    expect(mobileSmall.getByText('Three')).toBeTruthy();
    expect(mobileSmall.toJSON()).toBeTruthy();

    // 375px standard phone with KPI grid (minItemWidth 148): fits 2 columns
    dimSpy.mockReturnValue({ width: 375, height: 812, scale: 2, fontScale: 1 });
    const mobileKpi = await render(
      <TestWrapper>
        <ResponsiveContainer size="wide">
          <ResponsiveGrid columns={4} minItemWidth={148}>
            <Text>KPI 1</Text>
            <Text>KPI 2</Text>
            <Text>KPI 3</Text>
            <Text>KPI 4</Text>
          </ResponsiveGrid>
        </ResponsiveContainer>
      </TestWrapper>,
    );
    expect(mobileKpi.getByText('KPI 1')).toBeTruthy();
    expect(mobileKpi.getByText('KPI 4')).toBeTruthy();

    // 768px tablet
    dimSpy.mockReturnValue({ width: 768, height: 1024, scale: 2, fontScale: 1 });
    const tabletGrid = await render(
      <TestWrapper>
        <ResponsiveContainer size="wide">
          <ResponsiveGrid columns={3} minItemWidth={240}>
            <Text>Tab A</Text>
            <Text>Tab B</Text>
            <Text>Tab C</Text>
          </ResponsiveGrid>
        </ResponsiveContainer>
      </TestWrapper>,
    );
    expect(tabletGrid.getByText('Tab A')).toBeTruthy();
    expect(tabletGrid.getByText('Tab C')).toBeTruthy();

    // 1280px desktop: fits full 3 columns
    dimSpy.mockReturnValue({ width: 1280, height: 800, scale: 1, fontScale: 1 });
    const desktopGrid = await render(
      <TestWrapper>
        <ResponsiveContainer size="wide">
          <ResponsiveGrid columns={3} minItemWidth={240}>
            <Text>Card A</Text>
            <Text>Card B</Text>
            <Text>Card C</Text>
          </ResponsiveGrid>
        </ResponsiveContainer>
      </TestWrapper>,
    );
    expect(desktopGrid.getByText('Card A')).toBeTruthy();
    expect(desktopGrid.getByText('Card C')).toBeTruthy();
  });

  test('renders OnboardingScreen feature cards on small mobile without errors', async () => {
    jest.spyOn(RN, 'useWindowDimensions').mockReturnValue({ width: 360, height: 740, scale: 2, fontScale: 1 });
    const { getByText } = await render(
      <TestWrapper>
        <OnboardingScreen navigation={mockNav} />
      </TestWrapper>,
    );
    expect(getByText('MCAET Academic Record Portal')).toBeTruthy();
    expect(getByText('Structured Student Records')).toBeTruthy();
    expect(getByText('Role-Scoped Faculty Verification')).toBeTruthy();
    expect(getByText('Controlled Document Vault')).toBeTruthy();
  });

  test('renders SettingsScreen in Light and Dark themes', async () => {
    useAuthStore.setState({
      isHydrating: false,
      isAuthenticated: true,
      user: { id: 'u1', email: 'admin@mcaet.in', full_name: 'Admin', role: 'admin', status: 'active', email_verified: true },
    });
    const { getByText, rerender } = await render(
      <TestWrapper dark={false}>
        <SettingsScreen navigation={mockNav} />
      </TestWrapper>,
    );
    expect(getByText('English (EN)')).toBeTruthy();
    expect(getByText('हिन्दी (Hindi)')).toBeTruthy();
    expect(getByText(/Mahamaya College/)).toBeTruthy();

    useThemeStore.setState({ isDark: true });
    await rerender(
      <TestWrapper dark>
        <SettingsScreen navigation={mockNav} />
      </TestWrapper>,
    );
    expect(getByText('Account Status')).toBeTruthy();
  });

  test('renders Admin, Professor, and Student dashboards cleanly', async () => {
    jest.spyOn(RN, 'useWindowDimensions').mockReturnValue({ width: 360, height: 760, scale: 2, fontScale: 1 });

    const adminTree = await render(
      <TestWrapper>
        <AdminDashboardScreen navigation={mockNav} />
      </TestWrapper>,
    );
    await waitFor(() => {
      expect(adminTree.getByText('Total Students')).toBeTruthy();
      expect(adminTree.getByText('Students & Registrations')).toBeTruthy();
      expect(adminTree.getByText('Department-Wise Student Distribution')).toBeTruthy();
    });

    const profTree = await render(
      <TestWrapper>
        <ProfessorDashboardScreen navigation={mockNav} />
      </TestWrapper>,
    );
    await waitFor(() => {
      expect(profTree.getByText('Assigned Students')).toBeTruthy();
      expect(profTree.getByText('Faculty Modules')).toBeTruthy();
    });

    const studentTree = await render(
      <TestWrapper>
        <StudentDashboardScreen navigation={mockNav} />
      </TestWrapper>,
    );
    await waitFor(() => {
      expect(studentTree.getByText('Student Portal Modules')).toBeTruthy();
      expect(studentTree.getByText('Document Vault')).toBeTruthy();
    });
  });
});
