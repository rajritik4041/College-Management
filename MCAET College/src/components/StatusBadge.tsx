import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { useAppColors } from '../theme/theme';

interface StatusBadgeProps {
  status: string;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status }) => {
  const colors = useAppColors();
  const key = (status || 'pending').toLowerCase();

  const statusMap: Record<string, { bg: string; fg: string; label: string }> = {
    approved: { bg: colors.successSoft, fg: colors.success, label: 'Approved' },
    professor_approved: {
      bg: colors.infoSoft,
      fg: colors.isDark ? '#7DD3FC' : '#0369A1',
      label: 'Professor Approved',
    },
    admin_review_pending: {
      bg: colors.infoSoft,
      fg: colors.isDark ? '#7DD3FC' : '#0369A1',
      label: 'Admin Review Pending',
    },
    submitted: { bg: colors.infoSoft, fg: colors.accent, label: 'Submitted' },
    professor_review_pending: {
      bg: colors.warningSoft,
      fg: colors.warning,
      label: 'Professor Review Pending',
    },
    pending: { bg: colors.warningSoft, fg: colors.warning, label: 'Pending' },
    pending_admin_approval: { bg: colors.warningSoft, fg: colors.warning, label: 'Pending Approval' },
    pending_approval: { bg: colors.warningSoft, fg: colors.warning, label: 'Pending Approval' },
    email_verification_pending: { bg: colors.warningSoft, fg: colors.warning, label: 'Verify Email' },
    profile_incomplete: { bg: colors.warningSoft, fg: colors.warning, label: 'Profile Incomplete' },
    correction_required: {
      bg: colors.isDark ? '#431407' : '#FFEDD5',
      fg: colors.isDark ? '#FB923C' : '#C2410C',
      label: 'Correction Required',
    },
    rejected: { bg: colors.errorSoft, fg: colors.error, label: 'Rejected' },
    suspended: { bg: colors.errorSoft, fg: colors.error, label: 'Suspended' },
    active: { bg: colors.successSoft, fg: colors.success, label: 'Active' },
    verified: { bg: colors.successSoft, fg: colors.success, label: 'Verified' },
    under_verification: { bg: colors.warningSoft, fg: colors.warning, label: 'Under Verification' },
    not_submitted: { bg: colors.surfaceTint, fg: colors.textSecondary, label: 'Not Submitted' },
    under_review: { bg: colors.infoSoft, fg: colors.accent, label: 'Under Review' },
    in_review: { bg: colors.infoSoft, fg: colors.accent, label: 'In Review' },
    action_taken: { bg: colors.infoSoft, fg: colors.accent, label: 'Action Taken' },
    shortlisted: { bg: colors.infoSoft, fg: colors.accent, label: 'Shortlisted' },
    selected: { bg: colors.successSoft, fg: colors.success, label: 'Selected' },
    issued: { bg: colors.successSoft, fg: colors.success, label: 'Issued' },
    resolved: { bg: colors.successSoft, fg: colors.success, label: 'Resolved' },
    closed: { bg: colors.surfaceTint, fg: colors.textSecondary, label: 'Closed' },
  };

  const cfg = statusMap[key] || {
    bg: colors.surfaceTint,
    fg: colors.textMain,
    label: (status || 'Pending').replace(/_/g, ' '),
  };

  return (
    <View style={[styles.pill, { backgroundColor: cfg.bg }]}>
      <Text style={[styles.text, { color: cfg.fg }]} numberOfLines={1}>
        {cfg.label}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  pill: {
    alignSelf: 'flex-start',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
    flexShrink: 0,
    maxWidth: '100%',
  },
  text: {
    fontSize: 10.5,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.35,
  },
});
