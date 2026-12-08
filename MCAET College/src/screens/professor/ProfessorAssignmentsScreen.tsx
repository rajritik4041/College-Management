import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Card, Text, useTheme } from 'react-native-paper';
import { AppHeader } from '../../components/AppHeader';
import { EmptyState } from '../../components/EmptyState';
import { ResponsiveContainer, ResponsiveGrid } from '../../components/ResponsiveLayout';
import { SkeletonCard } from '../../components/SkeletonCard';
import { professorApi } from '../../services/api';
import { PALETTE } from '../../theme/theme';

export const ProfessorAssignmentsScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const theme = useTheme();
  const [assignments, setAssignments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    professorApi
      .getAssignments()
      .then(res => setAssignments(res.assignments || []))
      .finally(() => setLoading(false));
  }, []);

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <AppHeader title="Assigned Scopes & Responsibilities" onBack={navigation.canGoBack() ? () => navigation.goBack() : undefined} />
      <ScrollView contentContainerStyle={styles.content}>
        <ResponsiveContainer size="medium">
          {loading ? (
            <SkeletonCard />
          ) : assignments.length === 0 ? (
            <EmptyState
              icon="account-clock-outline"
              title="No Assignments Yet"
              description="Administrator will assign your Department, Programme, Academic Year, Section, and Responsibilities."
            />
          ) : (
            <ResponsiveGrid>
              {assignments.map(a => (
                <Card
                  key={a.id}
                  style={[styles.card, { backgroundColor: theme.colors.surface }]}
                  onPress={() => navigation.navigate('AssignedStudents', { presetDept: a.department_code })}>
                  <Card.Content style={{ gap: 4 }}>
                    <Text variant="titleMedium" style={{ fontWeight: '700', color: PALETTE.primary }}>
                      Department: {a.department_code}
                    </Text>
                    <Text variant="bodyMedium">Programme: {a.programme_code || 'All Programmes'}</Text>
                    <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
                      Academic Year: {a.academic_year || 'All Years'} • Section: {a.section_name || 'All Sections'}
                    </Text>
                    {a.designation ? (
                      <Text variant="bodySmall" style={{ color: PALETTE.accent, fontWeight: '600', marginTop: 2 }}>
                        Role / Designation: {a.designation}
                      </Text>
                    ) : null}
                    {a.responsibilities ? (
                      <Text variant="bodySmall" style={{ color: theme.colors.onSurface }}>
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
  content: { paddingBottom: 32 },
  card: { borderRadius: 12, borderWidth: 1, borderColor: PALETTE.border },
});
