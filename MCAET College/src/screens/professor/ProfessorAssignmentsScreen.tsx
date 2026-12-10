import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Card, Text } from 'react-native-paper';
import { AppHeader } from '../../components/AppHeader';
import { EmptyState } from '../../components/EmptyState';
import { ResponsiveContainer, ResponsiveGrid, useScrollBottomPadding } from '../../components/ResponsiveLayout';
import { SkeletonCard } from '../../components/SkeletonCard';
import { professorApi } from '../../services/api';
import { normalizeApiError } from '../../services/apiClient';
import { CARD_SHADOW, RADII, useAppColors } from '../../theme/theme';

export const ProfessorAssignmentsScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const colors = useAppColors();
  const bottomPadding = useScrollBottomPadding();
  const [assignments, setAssignments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');

  const load = () => {
    setLoading(true);
    setErr('');
    professorApi
      .getAssignments()
      .then(res => setAssignments(res.assignments || []))
      .catch(e => setErr(normalizeApiError(e).message))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <AppHeader title="Assigned Scopes & Responsibilities" onBack={navigation.canGoBack() ? () => navigation.goBack() : undefined} />
      <ScrollView contentContainerStyle={{ paddingBottom: bottomPadding }}>
        <ResponsiveContainer size="medium">
          {loading ? (
            <SkeletonCard />
          ) : err ? (
            <EmptyState
              icon="wifi-off"
              title="Unable to Load Assignments"
              description={err}
              actionLabel="Retry"
              onAction={load}
            />
          ) : assignments.length === 0 ? (
            <EmptyState
              icon="account-clock-outline"
              title="No Assignments Yet"
              description="Administrator will assign your Department, Programme, Academic Year, Section, and Responsibilities."
            />
          ) : (
            <ResponsiveGrid minItemWidth={250}>
              {assignments.map(a => (
                <Card
                  key={a.id}
                  style={[styles.card, CARD_SHADOW, { backgroundColor: colors.card, borderColor: colors.border }]}
                  onPress={() => navigation.navigate('AssignedStudents', { presetDept: a.department_code })}>
                  <Card.Content style={styles.cardBody}>
                    <Text variant="titleMedium" style={[styles.deptTitle, { color: colors.primary }]}>
                      Department: {a.department_code}
                    </Text>
                    <Text variant="bodyMedium" style={{ color: colors.textMain }}>
                      Programme: {a.programme_code || 'All Programmes'}
                    </Text>
                    <Text variant="bodySmall" style={{ color: colors.textSecondary }}>
                      Academic Year: {a.academic_year || 'All Years'} • Section: {a.section_name || 'All Sections'}
                    </Text>
                    {a.designation ? (
                      <Text variant="bodySmall" style={[styles.roleText, { color: colors.accent }]}>
                        Role / Designation: {a.designation}
                      </Text>
                    ) : null}
                    {a.responsibilities ? (
                      <Text variant="bodySmall" style={{ color: colors.textMain }}>
                        Responsibilities: {a.responsibilities}
                      </Text>
                    ) : null}
                  </Card.Content>
                </Card>
              ))}
            </ResponsiveGrid>
          )}
        </ResponsiveContainer>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  card: { flex: 1, borderRadius: RADII.md, borderWidth: 1 },
  cardBody: { gap: 4 },
  deptTitle: { fontWeight: '700' },
  roleText: { fontWeight: '600', marginTop: 2 },
});
