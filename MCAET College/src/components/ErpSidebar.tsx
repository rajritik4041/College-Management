import React, { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Divider, IconButton, Text, useTheme } from 'react-native-paper';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { useResponsive } from './ResponsiveLayout';
import { PALETTE } from '../theme/theme';
import type { UserRole } from '../types';

export interface SidebarNavItem {
  key: string;
  label: string;
  icon: string;
  screen: string;
  tabTarget?: string;
  params?: Record<string, any>;
}

const ROLE_MENU: Record<UserRole, SidebarNavItem[]> = {
  admin: [
    { key: 'adm-dash', label: 'Dashboard', icon: 'view-dashboard', screen: 'AdminHome', tabTarget: 'AdminDashboardTab' },
    { key: 'adm-students', label: 'Students', icon: 'account-group', screen: 'AdminHome', tabTarget: 'AdminStudents' },
    { key: 'adm-faculty', label: 'Faculty', icon: 'account-tie', screen: 'AdminHome', tabTarget: 'AdminProfessors' },
    { key: 'adm-approvals', label: 'Approvals', icon: 'check-decagram', screen: 'AdminHome', tabTarget: 'AdminStudents', params: { initialFilter: 'PENDING_ADMIN_APPROVAL' } },
    { key: 'adm-acad', label: 'Academic Records', icon: 'domain', screen: 'AdminAcademicConfig' },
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
    { key: 'fac-att', label: 'Attendance', icon: 'calendar-check', screen: 'FacultyAttendance' },
    { key: 'fac-notices', label: 'Notices', icon: 'bullhorn', screen: 'FacultyNotices' },
    { key: 'fac-tt', label: 'Timetable', icon: 'calendar-clock', screen: 'CalendarTimetable' },
    { key: 'fac-acad', label: 'Academic Records', icon: 'school', screen: 'VerificationHistory' },
    { key: 'fac-docs', label: 'Document Verification', icon: 'file-check', screen: 'ProfessorHome', tabTarget: 'AssignedStudents' },
    { key: 'fac-req', label: 'Student Requests', icon: 'lifebuoy', screen: 'FacultyHelpdesk' },
  ],
  student: [
    { key: 'st-dash', label: 'Dashboard', icon: 'view-dashboard', screen: 'StudentHome', tabTarget: 'DashboardTab' },
    { key: 'st-profile', label: 'My Profile', icon: 'account', screen: 'StudentHome', tabTarget: 'ProfileTab' },
    { key: 'st-acad', label: 'Academic Records', icon: 'clipboard-edit', screen: 'StudentWizard' },
    { key: 'st-sems', label: 'Semester Results', icon: 'school', screen: 'StudentHome', tabTarget: 'Semesters' },
    { key: 'st-docs', label: 'Documents', icon: 'folder-lock', screen: 'StudentHome', tabTarget: 'Documents' },
    { key: 'st-att', label: 'Attendance', icon: 'calendar-check', screen: 'StudentAttendance' },
    { key: 'st-tt', label: 'Timetable', icon: 'calendar-clock', screen: 'CalendarTimetable' },
    { key: 'st-notices', label: 'Notices', icon: 'bullhorn', screen: 'StudentNotices' },
    { key: 'st-notif', label: 'Notifications', icon: 'bell', screen: 'Notifications' },
    { key: 'st-id', label: 'Digital ID Card', icon: 'card-account-details', screen: 'DigitalIdCard' },
    { key: 'st-help', label: 'Helpdesk', icon: 'lifebuoy', screen: 'StudentHelpdesk' },
    { key: 'st-settings', label: 'Settings', icon: 'cog', screen: 'StudentHome', tabTarget: 'SettingsTab' },
  ],
};

interface ErpSidebarShellProps {
  role: UserRole;
  userName: string;
  currentRouteName: string;
  onNavigate: (screen: string, tabTarget?: string, params?: Record<string, any>) => void;
  children: React.ReactNode;
}

import { useT } from '../store/i18nStore';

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

export const ErpSidebarShell: React.FC<ErpSidebarShellProps> = ({
  role,
  userName,
  currentRouteName,
  onNavigate,
  children,
}) => {
  const theme = useTheme();
  const { width } = useResponsive();
  const { t, language, toggleLanguage } = useT();
  const isSidebarPinned = width >= 960;
  const [drawerOpen, setDrawerOpen] = useState(false);

  const items = [...(ROLE_MENU[role] || []), ...(PHASE3_SIDEBAR_ITEMS[role] || [])];

  const renderSidebarContent = (isModal: boolean) => (
    <View style={[styles.sidebar, { backgroundColor: theme.colors.surface, borderRightColor: PALETTE.border }]}>
      <View style={styles.brandBox}>
        <View style={{ flex: 1 }}>
          <Text variant="titleSmall" style={{ color: '#FFFFFF', fontWeight: '700' }}>
            {t('app.title')}
          </Text>
          <Text variant="labelSmall" style={{ color: 'rgba(255,255,255,0.82)' }} numberOfLines={1}>
            {userName} ({role.toUpperCase()})
          </Text>
        </View>
        <Pressable
          onPress={toggleLanguage}
          accessibilityLabel="Toggle Language English or Hindi"
          style={{
            paddingHorizontal: 8,
            paddingVertical: 4,
            borderRadius: 6,
            backgroundColor: 'rgba(255,255,255,0.2)',
            marginRight: isModal ? 4 : 0,
          }}>
          <Text style={{ color: '#FFFFFF', fontSize: 11, fontWeight: '700' }}>
            {language === 'en' ? 'हिन्दी' : 'ENG'}
          </Text>
        </Pressable>
        {isModal ? (
          <IconButton icon="close" iconColor="#FFFFFF" size={18} onPress={() => setDrawerOpen(false)} />
        ) : null}
      </View>
      <ScrollView contentContainerStyle={styles.menuList}>
        {items.map(item => {
          const active =
            currentRouteName === item.screen ||
            (item.tabTarget && currentRouteName === item.tabTarget);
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
                active && { backgroundColor: 'rgba(18, 59, 102, 0.12)' },
              ]}>
              <Icon
                name={item.icon}
                size={19}
                color={active ? PALETTE.primary : theme.colors.onSurfaceVariant}
              />
              <Text
                variant="bodySmall"
                style={[
                  styles.navLabel,
                  { color: active ? PALETTE.primary : theme.colors.onSurface },
                  active && { fontWeight: '700' },
                ]}>
                {translatedLabel}
              </Text>
            </Pressable>
          );
        })}
        <Divider style={{ marginVertical: 10 }} />
        <Text variant="labelSmall" style={{ color: theme.colors.onSurfaceVariant, paddingHorizontal: 10 }}>
          MCAET Akbarpur • ANDUAT
        </Text>
      </ScrollView>
    </View>
  );

  if (isSidebarPinned) {
    return (
      <View style={styles.shellRow}>
        <View style={styles.pinnedRail}>{renderSidebarContent(false)}</View>
        <View style={styles.mainContent}>{children}</View>
      </View>
    );
  }

  return (
    <View style={styles.mainContent}>
      {children}
      <Pressable
        onPress={() => setDrawerOpen(true)}
        style={styles.mobileMenuBtn}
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
          <View style={styles.modalDrawer}>{renderSidebarContent(true)}</View>
          <Pressable style={{ flex: 1 }} onPress={() => setDrawerOpen(false)} />
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  shellRow: {
    flex: 1,
    flexDirection: 'row',
  },
  pinnedRail: {
    width: 236,
  },
  mainContent: {
    flex: 1,
  },
  sidebar: {
    flex: 1,
    borderRightWidth: 1,
  },
  brandBox: {
    backgroundColor: PALETTE.primary,
    paddingHorizontal: 14,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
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
    borderRadius: 10,
  },
  navLabel: {
    fontSize: 13.5,
  },
  mobileMenuBtn: {
    position: 'absolute',
    right: 16,
    bottom: 68,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: PALETTE.primary,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    elevation: 4,
  },
  mobileMenuLabel: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  modalBackdrop: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  modalDrawer: {
    width: 260,
    height: '100%',
  },
});
