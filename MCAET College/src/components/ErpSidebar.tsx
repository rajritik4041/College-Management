import React, { useMemo, useState } from 'react';
import { Modal, Platform, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Divider, IconButton, Text } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { LayoutContext } from '../context/LayoutContext';
import { useT } from '../store/i18nStore';
import { RADII, useAppColors } from '../theme/theme';
import type { UserRole } from '../types';

export interface SidebarNavItem {
  key: string;
  label: string;
  icon: string;
  screen: string;
  tabTarget?: string;
  params?: Record<string, any>;
}

const TAB_ROUTES = new Set([
  'DashboardTab',
  'Semesters',
  'Documents',
  'ProfileTab',
  'SettingsTab',
  'ProfDashboardTab',
  'AssignedStudents',
  'AssignmentsTab',
  'ProfProfileTab',
  'AdminDashboardTab',
  'AdminStudents',
  'AdminProfessors',
  'StudentHome',
  'ProfessorHome',
  'AdminHome',
]);

const ROLE_MENU: Record<UserRole, SidebarNavItem[]> = {
  admin: [
    { key: 'adm-dash', label: 'Dashboard', icon: 'view-dashboard', screen: 'AdminHome', tabTarget: 'AdminDashboardTab' },
    { key: 'adm-students', label: 'Students', icon: 'account-group', screen: 'AdminHome', tabTarget: 'AdminStudents' },
    { key: 'adm-faculty', label: 'Faculty', icon: 'account-tie', screen: 'AdminHome', tabTarget: 'AdminProfessors' },
    { key: 'adm-approvals', label: 'Approvals', icon: 'check-decagram', screen: 'AdminHome', tabTarget: 'AdminStudents', params: { initialFilter: 'PENDING_ADMIN_APPROVAL' } },
    { key: 'adm-acad', label: 'Academic Config', icon: 'domain', screen: 'AdminAcademicConfig' },
    { key: 'adm-corr', label: 'Correction Requests', icon: 'comment-check-outline', screen: 'AdminCorrections' },
    { key: 'adm-docs', label: 'Documents', icon: 'folder-multiple', screen: 'AdminDocuments' },
    { key: 'adm-att', label: 'Attendance', icon: 'calendar-check', screen: 'AdminAttendanceReports' },
    { key: 'adm-notices', label: 'Notices', icon: 'bullhorn', screen: 'AdminNotices' },
    { key: 'adm-tt', label: 'Timetable & Calendar', icon: 'calendar-clock', screen: 'AdminCalendarTimetable' },
    { key: 'adm-help', label: 'Helpdesk', icon: 'lifebuoy', screen: 'AdminHelpdesk' },
    { key: 'adm-analytics', label: 'Analytics', icon: 'chart-box', screen: 'AdminAnalytics' },
    { key: 'adm-import', label: 'Bulk Import', icon: 'database-import', screen: 'AdminBulkImport' },
    { key: 'adm-export', label: 'Data Export', icon: 'file-export', screen: 'AdminReports' },
    { key: 'adm-audit', label: 'Audit Logs', icon: 'shield-search', screen: 'AdminAuditLogs' },
    { key: 'adm-settings', label: 'Settings', icon: 'cog', screen: 'AdminHome', tabTarget: 'SettingsTab' },
  ],
  professor: [
    { key: 'fac-dash', label: 'Dashboard', icon: 'view-dashboard', screen: 'ProfessorHome', tabTarget: 'ProfDashboardTab' },
    { key: 'fac-students', label: 'My Students', icon: 'account-group', screen: 'ProfessorHome', tabTarget: 'AssignedStudents' },
    { key: 'fac-scopes', label: 'Assigned Scopes', icon: 'domain', screen: 'ProfessorHome', tabTarget: 'AssignmentsTab' },
    { key: 'fac-att', label: 'Attendance', icon: 'calendar-check', screen: 'FacultyAttendance' },
    { key: 'fac-notices', label: 'Notices', icon: 'bullhorn', screen: 'FacultyNotices' },
    { key: 'fac-tt', label: 'Timetable', icon: 'calendar-clock', screen: 'CalendarTimetable' },
    { key: 'fac-acad', label: 'Verification History', icon: 'school', screen: 'VerificationHistory' },
    { key: 'fac-req', label: 'Student Requests', icon: 'lifebuoy', screen: 'FacultyHelpdesk' },
    { key: 'fac-profile', label: 'My Profile', icon: 'account-tie', screen: 'ProfessorHome', tabTarget: 'ProfProfileTab' },
    { key: 'fac-settings', label: 'Settings', icon: 'cog', screen: 'ProfessorHome', tabTarget: 'SettingsTab' },
  ],
  student: [
    { key: 'st-dash', label: 'Dashboard', icon: 'view-dashboard', screen: 'StudentHome', tabTarget: 'DashboardTab' },
    { key: 'st-profile', label: 'My Profile', icon: 'account', screen: 'StudentHome', tabTarget: 'ProfileTab' },
    { key: 'st-acad', label: 'Academic Wizard', icon: 'clipboard-edit', screen: 'StudentWizard' },
    { key: 'st-sems', label: 'Semester Results', icon: 'school', screen: 'StudentHome', tabTarget: 'Semesters' },
    { key: 'st-docs', label: 'Documents', icon: 'folder-lock', screen: 'StudentHome', tabTarget: 'Documents' },
    { key: 'st-verif', label: 'Verification Status', icon: 'check-decagram', screen: 'VerificationStatus' },
    { key: 'st-corr', label: 'Correction Requests', icon: 'comment-edit', screen: 'CorrectionRequests' },
    { key: 'st-att', label: 'Attendance', icon: 'calendar-check', screen: 'StudentAttendance' },
    { key: 'st-tt', label: 'Timetable', icon: 'calendar-clock', screen: 'CalendarTimetable' },
    { key: 'st-notices', label: 'Notices', icon: 'bullhorn', screen: 'StudentNotices' },
    { key: 'st-notif', label: 'Notifications', icon: 'bell', screen: 'Notifications' },
    { key: 'st-id', label: 'Digital ID Card', icon: 'card-account-details', screen: 'DigitalIdCard' },
    { key: 'st-help', label: 'Helpdesk', icon: 'lifebuoy', screen: 'StudentHelpdesk' },
    { key: 'st-settings', label: 'Settings', icon: 'cog', screen: 'StudentHome', tabTarget: 'SettingsTab' },
  ],
};

const PHASE3_SIDEBAR_ITEMS: Record<UserRole, SidebarNavItem[]> = {
  student: [
    { key: 's_exams', label: 'nav.examinations', icon: 'file-document-edit-outline', screen: 'Examinations' },
    { key: 's_certs', label: 'nav.certificates', icon: 'certificate-outline', screen: 'Certificates' },
    { key: 's_curr', label: 'nav.curriculum', icon: 'book-open-page-variant', screen: 'Curriculum' },
    { key: 's_sch', label: 'nav.scholarships', icon: 'cash-multiple', screen: 'Scholarships' },
    { key: 's_place', label: 'nav.placements', icon: 'briefcase-outline', screen: 'Placements' },
    { key: 's_alum', label: 'nav.alumni', icon: 'account-tie-outline', screen: 'Alumni' },
    { key: 's_grv', label: 'nav.feedbackGrievance', icon: 'comment-alert-outline', screen: 'FeedbackGrievance' },
  ],
  professor: [
    { key: 'p_exams', label: 'nav.facultyExaminations', icon: 'file-document-edit-outline', screen: 'FacultyExaminations' },
    { key: 'p_curr', label: 'nav.facultyCurriculum', icon: 'book-open-page-variant', screen: 'FacultyCurriculum' },
    { key: 'p_grv', label: 'nav.feedbackGrievance', icon: 'comment-alert-outline', screen: 'FacultyGrievances' },
    { key: 'p_submit_grv', label: 'Submit Feedback / Grievance', icon: 'message-draw', screen: 'FeedbackGrievance' },
  ],
  admin: [
    { key: 'a_exams', label: 'nav.examinations', icon: 'file-document-edit-outline', screen: 'AdminExaminations' },
    { key: 'a_certs', label: 'nav.certificates', icon: 'certificate-outline', screen: 'AdminCertificates' },
    { key: 'a_curr', label: 'nav.curriculum', icon: 'book-open-page-variant', screen: 'AdminCurriculum' },
    { key: 'a_sch', label: 'nav.scholarships', icon: 'cash-multiple', screen: 'AdminScholarships' },
    { key: 'a_place', label: 'nav.placements', icon: 'briefcase-outline', screen: 'AdminPlacements' },
    { key: 'a_alum_grv', label: 'nav.alumni', icon: 'account-group-outline', screen: 'AdminAlumniGrievance' },
    { key: 'a_gsearch', label: 'nav.globalSearch', icon: 'account-search', screen: 'AdminGlobalSearch' },
    { key: 'a_backup', label: 'nav.systemBackups', icon: 'database-lock', screen: 'AdminSystemBackup' },
  ],
};

interface ErpSidebarShellProps {
  role: UserRole;
  userName: string;
  currentRouteName: string;
  onNavigate: (screen: string, tabTarget?: string, params?: Record<string, any>) => void;
  children: React.ReactNode;
}

const SIDEBAR_WIDTH = 244;

export const ErpSidebarShell: React.FC<ErpSidebarShellProps> = ({
  role,
  userName,
  currentRouteName,
  onNavigate,
  children,
}) => {
  const colors = useAppColors();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { t, language, toggleLanguage } = useT();
  const isSidebarPinned = width >= 960;
  const [drawerOpen, setDrawerOpen] = useState(false);

  const isTabScreen = currentRouteName === '' || TAB_ROUTES.has(currentRouteName);

  const layoutValue = useMemo(
    () => ({
      isAuthenticated: true,
      isSidebarPinned,
      sidebarWidth: isSidebarPinned ? SIDEBAR_WIDTH : 0,
      isTabScreen,
      openDrawer: () => setDrawerOpen(true),
    }),
    [isSidebarPinned, isTabScreen],
  );

  const items = [...(ROLE_MENU[role] || []), ...(PHASE3_SIDEBAR_ITEMS[role] || [])];

  const renderSidebarContent = (isModal: boolean) => (
    <View style={[styles.sidebar, { backgroundColor: colors.card, borderRightColor: colors.border }]}>
      <View
        style={[
          styles.brandBox,
          {
            backgroundColor: colors.headerBg,
            paddingTop: Math.max(insets.top, 0) + 14,
          },
        ]}>
        <View style={styles.brandTextWrap}>
          <Text variant="titleSmall" style={styles.brandTitle} numberOfLines={1}>
            {t('app.title')}
          </Text>
          <Text variant="labelSmall" style={styles.brandSub} numberOfLines={1}>
            {userName} ({role.toUpperCase()})
          </Text>
        </View>
        <Pressable
          onPress={toggleLanguage}
          accessibilityLabel="Toggle Language English or Hindi"
          style={[styles.langBtn, isModal && styles.langBtnModal]}>
          <Text style={styles.langBtnText}>{language === 'en' ? 'हिन्दी' : 'ENG'}</Text>
        </Pressable>
        {isModal ? (
          <IconButton icon="close" iconColor="#FFFFFF" size={18} onPress={() => setDrawerOpen(false)} />
        ) : null}
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.menuList,
          { paddingBottom: Math.max(insets.bottom, 12) + 12 },
        ]}>
        {items.map(item => {
          const active =
            currentRouteName === item.screen ||
            (Boolean(item.tabTarget) && currentRouteName === item.tabTarget);
          const translatedLabel = item.label.startsWith('nav.') ? t(item.label) : item.label;
          return (
            <Pressable
              key={item.key}
              onPress={() => {
                onNavigate(item.screen, item.tabTarget, item.params);
                if (isModal) {
                  setDrawerOpen(false);
                }
              }}
              style={[
                styles.navItem,
                active && { backgroundColor: colors.surfaceTint },
              ]}>
              <Icon
                name={item.icon}
                size={19}
                color={active ? colors.primary : colors.textSecondary}
              />
              <Text
                variant="bodySmall"
                style={[
                  styles.navLabel,
                  { color: active ? colors.primary : colors.textMain },
                  active && styles.navLabelActive,
                ]}
                numberOfLines={2}>
                {translatedLabel}
              </Text>
            </Pressable>
          );
        })}
        <Divider style={styles.divider} />
        <Text variant="labelSmall" style={[styles.footerNote, { color: colors.textSecondary }]}>
          MCAET Akbarpur • ANDUAT
        </Text>
      </ScrollView>
    </View>
  );

  const floatingBottomOffset = (isTabScreen ? 76 : 16) + insets.bottom;

  if (isSidebarPinned) {
    return (
      <LayoutContext.Provider value={layoutValue}>
        <View style={styles.shellRow}>
          <View style={styles.pinnedRail}>{renderSidebarContent(false)}</View>
          <View style={styles.mainContent}>{children}</View>
        </View>
      </LayoutContext.Provider>
    );
  }

  return (
    <LayoutContext.Provider value={layoutValue}>
      <View style={styles.mainContent}>
        {children}
        <Pressable
          onPress={() => setDrawerOpen(true)}
          hitSlop={6}
          style={[
            styles.mobileMenuBtn,
            {
              backgroundColor: colors.headerBg,
              bottom: floatingBottomOffset,
            },
          ]}
          accessibilityLabel="Open ERP Navigation Menu">
          <Icon name="menu" size={18} color="#FFFFFF" />
          <Text style={styles.mobileMenuLabel}>ERP Menu</Text>
        </Pressable>

        <Modal
          visible={drawerOpen}
          transparent
          animationType="fade"
          onRequestClose={() => setDrawerOpen(false)}>
          <View style={styles.modalBackdrop}>
            <View style={[styles.modalDrawer, { maxWidth: Math.min(280, Math.max(240, width * 0.78)) }]}>
              {renderSidebarContent(true)}
            </View>
            <Pressable style={styles.backdropTap} onPress={() => setDrawerOpen(false)} />
          </View>
        </Modal>
      </View>
    </LayoutContext.Provider>
  );
};

const styles = StyleSheet.create({
  shellRow: {
    flex: 1,
    flexDirection: 'row',
    minWidth: 0,
  },
  pinnedRail: {
    width: SIDEBAR_WIDTH,
    flexShrink: 0,
  },
  mainContent: {
    flex: 1,
    minWidth: 0,
  },
  sidebar: {
    flex: 1,
    borderRightWidth: 1,
  },
  brandBox: {
    paddingHorizontal: 14,
    paddingBottom: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  brandTextWrap: {
    flex: 1,
    minWidth: 0,
  },
  brandTitle: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  brandSub: {
    color: 'rgba(255,255,255,0.82)',
    marginTop: 2,
  },
  langBtn: {
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 6,
    backgroundColor: 'rgba(255,255,255,0.2)',
    flexShrink: 0,
  },
  langBtnModal: {
    marginRight: 2,
  },
  langBtnText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  menuList: {
    paddingVertical: 10,
    paddingHorizontal: 8,
    gap: 2,
  },
  navItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: RADII.sm + 2,
    minWidth: 0,
  },
  navLabel: {
    flex: 1,
    minWidth: 0,
    fontSize: 13.5,
  },
  navLabelActive: {
    fontWeight: '700',
  },
  divider: {
    marginVertical: 10,
  },
  footerNote: {
    paddingHorizontal: 10,
  },
  mobileMenuBtn: {
    position: 'absolute',
    right: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 999,
    ...Platform.select({
      web: {
        boxShadow: '0 4px 12px rgba(15, 23, 42, 0.24)',
      } as any,
      default: {
        elevation: 5,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 0.24,
        shadowRadius: 5,
      },
    }),
  },
  mobileMenuLabel: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '700',
  },
  modalBackdrop: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  modalDrawer: {
    width: '78%',
    height: '100%',
  },
  backdropTap: {
    flex: 1,
  },
});
