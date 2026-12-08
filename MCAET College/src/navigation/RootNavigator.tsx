import React, { useRef, useState } from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { NavigationContainer, NavigationContainerRef } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { ErpSidebarShell } from '../components/ErpSidebar';
import { useAuthStore } from '../store/authStore';
import { PALETTE } from '../theme/theme';

// Common screens
import { AccountStatusScreen } from '../screens/common/AccountStatusScreen';
import { EmailVerificationScreen } from '../screens/common/EmailVerificationScreen';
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
import { CalendarTimetableScreen } from '../screens/student/CalendarTimetableScreen';
import { CorrectionRequestsScreen } from '../screens/student/CorrectionRequestsScreen';
import { DigitalIdCardScreen } from '../screens/student/DigitalIdCardScreen';
import { DocumentsScreen } from '../screens/student/DocumentsScreen';
import { HelpdeskScreen } from '../screens/student/HelpdeskScreen';
import { NoticesScreen } from '../screens/student/NoticesScreen';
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
import { AdminAnalyticsScreen } from '../screens/admin/AdminAnalyticsScreen';
import { AdminAttendanceReportsScreen } from '../screens/admin/AdminAttendanceReportsScreen';
import { AdminAuditLogsScreen } from '../screens/admin/AdminAuditLogsScreen';
import { AdminBulkImportScreen } from '../screens/admin/AdminBulkImportScreen';
import { AdminCalendarTimetableScreen } from '../screens/admin/AdminCalendarTimetableScreen';
import { AdminCorrectionsScreen } from '../screens/admin/AdminCorrectionsScreen';
import { AdminDashboardScreen } from '../screens/admin/AdminDashboardScreen';
import { AdminDocumentsScreen } from '../screens/admin/AdminDocumentsScreen';
import { AdminProfessorManagementScreen } from '../screens/admin/AdminProfessorManagementScreen';
import { AdminReportsScreen } from '../screens/admin/AdminReportsScreen';
import { AdminStudentDetailScreen } from '../screens/admin/AdminStudentDetailScreen';
import { AdminStudentManagementScreen } from '../screens/admin/AdminStudentManagementScreen';

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

const tabBarOptions = {
  tabBarActiveTintColor: PALETTE.primary,
  tabBarInactiveTintColor: PALETTE.textSecondary,
  headerShown: false,
};

const StudentTabs = () => (
  <Tab.Navigator screenOptions={tabBarOptions}>
    <Tab.Screen
      name="DashboardTab"
      component={StudentDashboardScreen}
      options={{ title: 'Dashboard', tabBarIcon: ({ color, size }) => <Icon name="view-dashboard" color={color} size={size} /> }}
    />
    <Tab.Screen
      name="Semesters"
      component={SemesterResultsScreen}
      options={{ title: 'Academics', tabBarIcon: ({ color, size }) => <Icon name="school" color={color} size={size} /> }}
    />
    <Tab.Screen
      name="Documents"
      component={DocumentsScreen}
      options={{ title: 'Documents', tabBarIcon: ({ color, size }) => <Icon name="folder-lock" color={color} size={size} /> }}
    />
    <Tab.Screen
      name="ProfileTab"
      component={StudentProfileScreen}
      options={{ title: 'Profile', tabBarIcon: ({ color, size }) => <Icon name="account" color={color} size={size} /> }}
    />
    <Tab.Screen
      name="SettingsTab"
      component={SettingsScreen}
      options={{ title: 'Settings', tabBarIcon: ({ color, size }) => <Icon name="cog" color={color} size={size} /> }}
    />
  </Tab.Navigator>
);

const ProfessorTabs = () => (
  <Tab.Navigator screenOptions={tabBarOptions}>
    <Tab.Screen
      name="ProfDashboardTab"
      component={ProfessorDashboardScreen}
      options={{ title: 'Dashboard', tabBarIcon: ({ color, size }) => <Icon name="view-dashboard" color={color} size={size} /> }}
    />
    <Tab.Screen
      name="AssignedStudents"
      component={ProfessorStudentListScreen}
      options={{ title: 'Students', tabBarIcon: ({ color, size }) => <Icon name="account-group" color={color} size={size} /> }}
    />
    <Tab.Screen
      name="AssignmentsTab"
      component={ProfessorAssignmentsScreen}
      options={{ title: 'Scopes', tabBarIcon: ({ color, size }) => <Icon name="domain" color={color} size={size} /> }}
    />
    <Tab.Screen
      name="ProfProfileTab"
      component={ProfessorProfileScreen}
      options={{ title: 'Profile', tabBarIcon: ({ color, size }) => <Icon name="account-tie" color={color} size={size} /> }}
    />
    <Tab.Screen
      name="SettingsTab"
      component={SettingsScreen}
      options={{ title: 'Settings', tabBarIcon: ({ color, size }) => <Icon name="cog" color={color} size={size} /> }}
    />
  </Tab.Navigator>
);

const AdminTabs = () => (
  <Tab.Navigator screenOptions={tabBarOptions}>
    <Tab.Screen
      name="AdminDashboardTab"
      component={AdminDashboardScreen}
      options={{ title: 'Overview', tabBarIcon: ({ color, size }) => <Icon name="view-dashboard" color={color} size={size} /> }}
    />
    <Tab.Screen
      name="AdminStudents"
      component={AdminStudentManagementScreen}
      options={{ title: 'Students', tabBarIcon: ({ color, size }) => <Icon name="account-group" color={color} size={size} /> }}
    />
    <Tab.Screen
      name="AdminProfessors"
      component={AdminProfessorManagementScreen}
      options={{ title: 'Faculty', tabBarIcon: ({ color, size }) => <Icon name="account-tie" color={color} size={size} /> }}
    />
    <Tab.Screen
      name="SettingsTab"
      component={SettingsScreen}
      options={{ title: 'Settings', tabBarIcon: ({ color, size }) => <Icon name="cog" color={color} size={size} /> }}
    />
  </Tab.Navigator>
);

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
