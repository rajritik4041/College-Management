import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { PALETTE } from '../theme/theme';

interface StatusBadgeProps {
  status: string;
}

const STATUS_STYLE_MAP: Record<string, { bg: string; fg: string; label: string }> = {
  approved: { bg: PALETTE.successSoft, fg: PALETTE.success, label: 'Approved' },
  professor_approved: { bg: '#E0F2FE', fg: '#0369A1', label: 'Professor Approved' },
  admin_review_pending: { bg: '#E0F2FE', fg: '#0369A1', label: 'Admin Review Pending' },
  submitted: { bg: PALETTE.infoSoft, fg: PALETTE.accent, label: 'Submitted' },
  professor_review_pending: { bg: PALETTE.warningSoft, fg: PALETTE.warning, label: 'Professor Review Pending' },
  pending: { bg: PALETTE.warningSoft, fg: PALETTE.warning, label: 'Pending' },
  pending_admin_approval: { bg: PALETTE.warningSoft, fg: PALETTE.warning, label: 'Pending Approval' },
  pending_approval: { bg: PALETTE.warningSoft, fg: PALETTE.warning, label: 'Pending Approval' },
  email_verification_pending: { bg: PALETTE.warningSoft, fg: PALETTE.warning, label: 'Verify Email' },
  profile_incomplete: { bg: PALETTE.warningSoft, fg: PALETTE.warning, label: 'Profile Incomplete' },
  correction_required: { bg: '#FFEDD5', fg: '#C2410C', label: 'Correction Required' },
  rejected: { bg: PALETTE.errorSoft, fg: PALETTE.error, label: 'Rejected' },
  suspended: { bg: PALETTE.errorSoft, fg: PALETTE.error, label: 'Suspended' },
  active: { bg: PALETTE.successSoft, fg: PALETTE.success, label: 'Active' },
  verified: { bg: PALETTE.successSoft, fg: PALETTE.success, label: 'Verified' },
  under_verification: { bg: PALETTE.warningSoft, fg: PALETTE.warning, label: 'Under Verification' },
  not_submitted: { bg: '#E2E8F0', fg: PALETTE.textSecondary, label: 'Not Submitted' },
  under_review: { bg: PALETTE.infoSoft, fg: PALETTE.accent, label: 'Under Review' },
  resolved: { bg: PALETTE.successSoft, fg: PALETTE.success, label: 'Resolved' },
};

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status }) => {
  const key = (status || 'pending').toLowerCase();
  const cfg = STATUS_STYLE_MAP[key] || {
    bg: '#E2E8F0',
    fg: PALETTE.textMain,
    label: status.replace(/_/g, ' '),
  };

  return (
    <View style={[styles.pill, { backgroundColor: cfg.bg }]}>
      <Text style={[styles.text, { color: cfg.fg }]}>{cfg.label}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  pill: {
    alignSelf: 'flex-start',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  text: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
});
