import React, { useMemo, useRef, useState } from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { NavigationContainer, NavigationContainerRef } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { ErpSidebarShell } from '../components/ErpSidebar';
import { useLayoutContext } from '../context/LayoutContext';
import { useAuthStore } from '../store/authStore';
import { useAppColors } from '../theme/theme';

// Common screens
import { AccountStatusScreen } from '../screens/common/AccountStatusScreen';
import { EmailVerificationScreen } from '../screens/common/EmailVerificationScreen';
import { FeedbackGrievanceScreen } from '../screens/common/FeedbackGrievanceScreen';
import { ForgotPasswordScreen } from '../screens/common/ForgotPasswordScreen';
import { LoginScreen } from '../screens/common/LoginScreen';
import { NotificationsScreen } from '../screens/common/NotificationsScreen';
import { OnboardingScreen } from '../screens/common/OnboardingScreen';
import { ProfessorRegisterScreen } from '../screens/common/ProfessorRegisterScreen';
import { SettingsScreen } from '../screens/common/SettingsScreen';
import { SplashScreen } from '../screens/common/SplashScreen';
import { StaffHelpdeskScreen } from '../screens/common/StaffHelpdeskScreen';
import { StaffNoticesScreen } from '../screens/common/StaffNoticesScreen';
import { StudentRegisterScreen } from '../screens/common/StudentRegisterScreen';

// Student screens
import { AddSemesterResultScreen } from '../screens/student/AddSemesterResultScreen';
import { AlumniScreen } from '../screens/student/AlumniScreen';
import { CalendarTimetableScreen } from '../screens/student/CalendarTimetableScreen';
import { CertificatesScreen } from '../screens/student/CertificatesScreen';
import { CorrectionRequestsScreen } from '../screens/student/CorrectionRequestsScreen';
import { CurriculumScreen } from '../screens/student/CurriculumScreen';
import { DigitalIdCardScreen } from '../screens/student/DigitalIdCardScreen';
import { DocumentsScreen } from '../screens/student/DocumentsScreen';
import { ExaminationsScreen } from '../screens/student/ExaminationsScreen';
import { HelpdeskScreen } from '../screens/student/HelpdeskScreen';
import { NoticesScreen } from '../screens/student/NoticesScreen';
import { PlacementsScreen } from '../screens/student/PlacementsScreen';
import { ScholarshipsScreen } from '../screens/student/ScholarshipsScreen';
import { SemesterResultsScreen } from '../screens/student/SemesterResultsScreen';
import { StudentAttendanceScreen } from '../screens/student/StudentAttendanceScreen';
import { StudentDashboardScreen } from '../screens/student/StudentDashboardScreen';
import { StudentProfileScreen } from '../screens/student/StudentProfileScreen';
import { StudentWizardScreen } from '../screens/student/StudentWizardScreen';
import { UploadDocumentScreen } from '../screens/student/UploadDocumentScreen';
import { VerificationStatusScreen } from '../screens/student/VerificationStatusScreen';

// Professor screens
import { FacultyAttendanceScreen } from '../screens/professor/FacultyAttendanceScreen';
import { ProfessorAssignmentsScreen } from '../screens/professor/ProfessorAssignmentsScreen';
import { ProfessorDashboardScreen } from '../screens/professor/ProfessorDashboardScreen';
import { ProfessorProfileScreen } from '../screens/professor/ProfessorProfileScreen';
import { ProfessorStudentDetailScreen } from '../screens/professor/ProfessorStudentDetailScreen';
import { ProfessorStudentListScreen } from '../screens/professor/ProfessorStudentListScreen';
import { VerificationHistoryScreen } from '../screens/professor/VerificationHistoryScreen';

// Admin screens
import { AdminAcademicConfigScreen } from '../screens/admin/AdminAcademicConfigScreen';
import { AdminAlumniGrievanceScreen } from '../screens/admin/AdminAlumniGrievanceScreen';
import { AdminAnalyticsScreen } from '../screens/admin/AdminAnalyticsScreen';
import { AdminAttendanceReportsScreen } from '../screens/admin/AdminAttendanceReportsScreen';
import { AdminAuditLogsScreen } from '../screens/admin/AdminAuditLogsScreen';
import { AdminBulkImportScreen } from '../screens/admin/AdminBulkImportScreen';
import { AdminCalendarTimetableScreen } from '../screens/admin/AdminCalendarTimetableScreen';
import { AdminCertificatesScreen } from '../screens/admin/AdminCertificatesScreen';
import { AdminCorrectionsScreen } from '../screens/admin/AdminCorrectionsScreen';
import { AdminCurriculumScreen } from '../screens/admin/AdminCurriculumScreen';
import { AdminDashboardScreen } from '../screens/admin/AdminDashboardScreen';
import { AdminDocumentsScreen } from '../screens/admin/AdminDocumentsScreen';
import { AdminExaminationsScreen } from '../screens/admin/AdminExaminationsScreen';
import { AdminGlobalSearchScreen } from '../screens/admin/AdminGlobalSearchScreen';
import { AdminPlacementsScreen } from '../screens/admin/AdminPlacementsScreen';
import { AdminProfessorManagementScreen } from '../screens/admin/AdminProfessorManagementScreen';
import { AdminReportsScreen } from '../screens/admin/AdminReportsScreen';
import { AdminScholarshipsScreen } from '../screens/admin/AdminScholarshipsScreen';
import { AdminStudentDetailScreen } from '../screens/admin/AdminStudentDetailScreen';
import { AdminStudentManagementScreen } from '../screens/admin/AdminStudentManagementScreen';
import { AdminSystemBackupScreen } from '../screens/admin/AdminSystemBackupScreen';

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

const renderTabIcon =
  (name: string) =>
  ({ color, size }: { color: string; size: number }) =>
    <Icon name={name} color={color} size={size} />;

function useTabBarScreenOptions() {
  const colors = useAppColors();
  const insets = useSafeAreaInsets();
  const { isSidebarPinned } = useLayoutContext();

  return useMemo(
    () => ({
      tabBarActiveTintColor: colors.primary,
      tabBarInactiveTintColor: colors.textSecondary,
      headerShown: false,
      tabBarHideOnKeyboard: true,
      tabBarLabelStyle: {
        fontSize: 11,
        fontWeight: '600' as const,
        lineHeight: 14,
      },
      tabBarItemStyle: {
        paddingVertical: 4,
      },
      tabBarStyle: isSidebarPinned
        ? { display: 'none' as const }
        : {
            backgroundColor: colors.card,
            borderTopColor: colors.border,
            borderTopWidth: 1,
            height: 62 + insets.bottom,
            paddingTop: 0,
            paddingBottom: insets.bottom,
          },
    }),
    [colors.card, colors.border, colors.primary, colors.textSecondary, insets.bottom, isSidebarPinned],
  );
}

const StudentTabs = () => {
  const screenOptions = useTabBarScreenOptions();
  return (
    <Tab.Navigator screenOptions={screenOptions}>
      <Tab.Screen
        name="DashboardTab"
        component={StudentDashboardScreen}
        options={{ title: 'Dashboard', tabBarIcon: renderTabIcon('view-dashboard') }}
      />
      <Tab.Screen
        name="Semesters"
        component={SemesterResultsScreen}
        options={{ title: 'Academics', tabBarIcon: renderTabIcon('school') }}
      />
      <Tab.Screen
        name="Documents"
        component={DocumentsScreen}
        options={{ title: 'Documents', tabBarIcon: renderTabIcon('folder-lock') }}
      />
      <Tab.Screen
        name="ProfileTab"
        component={StudentProfileScreen}
        options={{ title: 'Profile', tabBarIcon: renderTabIcon('account') }}
      />
      <Tab.Screen
        name="SettingsTab"
        component={SettingsScreen}
        options={{ title: 'Settings', tabBarIcon: renderTabIcon('cog') }}
      />
    </Tab.Navigator>
  );
};

const ProfessorTabs = () => {
  const screenOptions = useTabBarScreenOptions();
  return (
    <Tab.Navigator screenOptions={screenOptions}>
      <Tab.Screen
        name="ProfDashboardTab"
        component={ProfessorDashboardScreen}
        options={{ title: 'Dashboard', tabBarIcon: renderTabIcon('view-dashboard') }}
      />
      <Tab.Screen
        name="AssignedStudents"
        component={ProfessorStudentListScreen}
        options={{ title: 'Students', tabBarIcon: renderTabIcon('account-group') }}
      />
      <Tab.Screen
        name="AssignmentsTab"
        component={ProfessorAssignmentsScreen}
        options={{ title: 'Scopes', tabBarIcon: renderTabIcon('domain') }}
      />
      <Tab.Screen
        name="ProfProfileTab"
        component={ProfessorProfileScreen}
        options={{ title: 'Profile', tabBarIcon: renderTabIcon('account-tie') }}
      />
      <Tab.Screen
        name="SettingsTab"
        component={SettingsScreen}
        options={{ title: 'Settings', tabBarIcon: renderTabIcon('cog') }}
      />
    </Tab.Navigator>
  );
};

const AdminTabs = () => {
  const screenOptions = useTabBarScreenOptions();
  return (
    <Tab.Navigator screenOptions={screenOptions}>
      <Tab.Screen
        name="AdminDashboardTab"
        component={AdminDashboardScreen}
        options={{ title: 'Overview', tabBarIcon: renderTabIcon('view-dashboard') }}
      />
      <Tab.Screen
        name="AdminStudents"
        component={AdminStudentManagementScreen}
        options={{ title: 'Students', tabBarIcon: renderTabIcon('account-group') }}
      />
      <Tab.Screen
        name="AdminProfessors"
        component={AdminProfessorManagementScreen}
        options={{ title: 'Faculty', tabBarIcon: renderTabIcon('account-tie') }}
      />
      <Tab.Screen
        name="SettingsTab"
        component={SettingsScreen}
        options={{ title: 'Settings', tabBarIcon: renderTabIcon('cog') }}
      />
    </Tab.Navigator>
  );
};

export const RootNavigator: React.FC = () => {
  const { isHydrating, isAuthenticated, user } = useAuthStore();
  const navigationRef = useRef<NavigationContainerRef<any> | null>(null);
  const [currentRoute, setCurrentRoute] = useState('');

  if (isHydrating) {
    return <SplashScreen />;
  }

  const handleSidebarNavigate = (screen: string, tabTarget?: string, params?: Record<string, any>) => {
    const nav = navigationRef.current;
    if (!nav) return;
    if (tabTarget) {
      nav.navigate(screen, { screen: tabTarget, params });
    } else {
      nav.navigate(screen, params);
    }
  };

  const navContent = (
    <NavigationContainer
      ref={navigationRef}
      onReady={() => {
        const active = navigationRef.current?.getCurrentRoute()?.name || '';
        setCurrentRoute(active);
      }}
      onStateChange={() => {
        const active = navigationRef.current?.getCurrentRoute()?.name || '';
        setCurrentRoute(active);
      }}>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        {!isAuthenticated || !user ? (
          <>
            <Stack.Screen name="Onboarding" component={OnboardingScreen} />
            <Stack.Screen name="Login" component={LoginScreen} />
            <Stack.Screen name="StudentRegister" component={StudentRegisterScreen} />
            <Stack.Screen name="ProfessorRegister" component={ProfessorRegisterScreen} />
            <Stack.Screen name="EmailVerification" component={EmailVerificationScreen} />
            <Stack.Screen name="ForgotPassword" component={ForgotPasswordScreen} />
          </>
        ) : user.role === 'student' ? (
          <>
            <Stack.Screen name="StudentHome" component={StudentTabs} />
            <Stack.Screen name="StudentWizard" component={StudentWizardScreen} />
            <Stack.Screen name="AddSemesterResult" component={AddSemesterResultScreen} />
            <Stack.Screen name="UploadDocument" component={UploadDocumentScreen} />
            <Stack.Screen name="VerificationStatus" component={VerificationStatusScreen} />
            <Stack.Screen name="CorrectionRequests" component={CorrectionRequestsScreen} />
            <Stack.Screen name="StudentAttendance" component={StudentAttendanceScreen} />
            <Stack.Screen name="CalendarTimetable" component={CalendarTimetableScreen} />
            <Stack.Screen name="StudentNotices" component={NoticesScreen} />
            <Stack.Screen name="DigitalIdCard" component={DigitalIdCardScreen} />
            <Stack.Screen name="StudentHelpdesk" component={HelpdeskScreen} />
            <Stack.Screen name="Examinations" component={ExaminationsScreen} />
            <Stack.Screen name="Certificates" component={CertificatesScreen} />
            <Stack.Screen name="Curriculum" component={CurriculumScreen} />
            <Stack.Screen name="Scholarships" component={ScholarshipsScreen} />
            <Stack.Screen name="Placements" component={PlacementsScreen} />
            <Stack.Screen name="Alumni" component={AlumniScreen} />
            <Stack.Screen name="FeedbackGrievance" component={FeedbackGrievanceScreen} />
            <Stack.Screen name="Notifications" component={NotificationsScreen} />
            <Stack.Screen name="AccountStatus" component={AccountStatusScreen} />
          </>
        ) : user.role === 'professor' ? (
          <>
            <Stack.Screen name="ProfessorHome" component={ProfessorTabs} />
            <Stack.Screen name="ProfessorStudentDetail" component={ProfessorStudentDetailScreen} />
            <Stack.Screen name="VerificationHistory" component={VerificationHistoryScreen} />
            <Stack.Screen name="FacultyAttendance" component={FacultyAttendanceScreen} />
            <Stack.Screen name="FacultyNotices" component={StaffNoticesScreen} />
            <Stack.Screen name="CalendarTimetable" component={CalendarTimetableScreen} />
            <Stack.Screen name="FacultyHelpdesk" component={StaffHelpdeskScreen} />
            <Stack.Screen name="FacultyExaminations" component={AdminExaminationsScreen} />
            <Stack.Screen name="FacultyCurriculum" component={AdminCurriculumScreen} />
            <Stack.Screen name="FacultyGrievances" component={AdminAlumniGrievanceScreen} />
            <Stack.Screen name="FeedbackGrievance" component={FeedbackGrievanceScreen} />
            <Stack.Screen name="Notifications" component={NotificationsScreen} />
            <Stack.Screen name="AccountStatus" component={AccountStatusScreen} />
          </>
        ) : (
          <>
            <Stack.Screen name="AdminHome" component={AdminTabs} />
            <Stack.Screen name="AdminStudentDetail" component={AdminStudentDetailScreen} />
            <Stack.Screen name="AdminAcademicConfig" component={AdminAcademicConfigScreen} />
            <Stack.Screen name="AdminCorrections" component={AdminCorrectionsScreen} />
            <Stack.Screen name="AdminDocuments" component={AdminDocumentsScreen} />
            <Stack.Screen name="AdminNotices" component={StaffNoticesScreen} />
            <Stack.Screen name="AdminCalendarTimetable" component={AdminCalendarTimetableScreen} />
            <Stack.Screen name="AdminAttendanceReports" component={AdminAttendanceReportsScreen} />
            <Stack.Screen name="AdminHelpdesk" component={StaffHelpdeskScreen} />
            <Stack.Screen name="AdminAnalytics" component={AdminAnalyticsScreen} />
            <Stack.Screen name="AdminBulkImport" component={AdminBulkImportScreen} />
            <Stack.Screen name="AdminReports" component={AdminReportsScreen} />
            <Stack.Screen name="AdminAuditLogs" component={AdminAuditLogsScreen} />
            <Stack.Screen name="AdminExaminations" component={AdminExaminationsScreen} />
            <Stack.Screen name="AdminCertificates" component={AdminCertificatesScreen} />
            <Stack.Screen name="AdminCurriculum" component={AdminCurriculumScreen} />
            <Stack.Screen name="AdminScholarships" component={AdminScholarshipsScreen} />
            <Stack.Screen name="AdminPlacements" component={AdminPlacementsScreen} />
            <Stack.Screen name="AdminAlumniGrievance" component={AdminAlumniGrievanceScreen} />
            <Stack.Screen name="AdminGlobalSearch" component={AdminGlobalSearchScreen} />
            <Stack.Screen name="AdminSystemBackup" component={AdminSystemBackupScreen} />
            <Stack.Screen name="Notifications" component={NotificationsScreen} />
            <Stack.Screen name="AccountStatus" component={AccountStatusScreen} />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );

  if (isAuthenticated && user) {
    return (
      <ErpSidebarShell
        role={user.role}
        userName={user.full_name}
        currentRouteName={currentRoute}
        onNavigate={handleSidebarNavigate}>
        {navContent}
      </ErpSidebarShell>
    );
  }

  return navContent;
};
