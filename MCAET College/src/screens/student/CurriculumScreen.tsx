import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { Chip, HelperText, Text, TextInput } from 'react-native-paper';
import { AppHeader } from '../../components/AppHeader';
import {
  FormSectionCard,
  ResponsiveContainer,
  SubItemCard,
  useScrollBottomPadding,
} from '../../components/ResponsiveLayout';
import { curriculumApi } from '../../services/api';
import { normalizeApiError } from '../../services/apiClient';
import { useT } from '../../store/i18nStore';
import { useAppColors } from '../../theme/theme';
import type { SubjectItem } from '../../types';

export const CurriculumScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const colors = useAppColors();
  const bottomPadding = useScrollBottomPadding();
  const { t, tErr } = useT();
  const [myData, setMyData] = useState<{ academic_session?: string; subjects: SubjectItem[]; snapshot?: any } | null>(null);
  const [sessionFilter, setSessionFilter] = useState('');
  const [catalogSubjects, setCatalogSubjects] = useState<SubjectItem[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [err, setErr] = useState('');

  const loadData = useCallback(async () => {
    setErr('');
    try {
      const mine = await curriculumApi.getMyCurriculum();
      setMyData(mine);
      const list = await curriculumApi.listSubjects(
        sessionFilter.trim() ? { academic_session: sessionFilter.trim() } : undefined,
      );
      setCatalogSubjects(list || []);
    } catch (e) {
      setErr(tErr(normalizeApiError(e).message));
    } finally {
      setRefreshing(false);
    }
  }, [sessionFilter, tErr]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <AppHeader
        title={t('curr.title')}
        onBack={navigation.canGoBack() ? () => navigation.goBack() : undefined}
        rightActionIcon="refresh"
        onRightAction={loadData}
      />
      <ScrollView
        contentContainerStyle={{ paddingBottom: bottomPadding }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadData(); }} />}>
        <ResponsiveContainer size="medium">
          {err ? <HelperText type="error" visible>{err}</HelperText> : null}

          <FormSectionCard
            title={t('curr.mySubjects')}
            subtitle={myData?.academic_session ? `Session: ${myData.academic_session}` : undefined}>
            {!myData || !(myData.subjects?.length) ? (
              <Text style={[styles.muted, { color: colors.textSecondary }]}>{t('common.noData')}</Text>
            ) : (
              (myData.subjects || []).map(sub => (
                <SubItemCard key={sub.id}>
                  <View style={styles.rowBetween}>
                    <Text variant="titleSmall" style={[styles.bold, { color: colors.textMain }]}>{sub.subject_code} — {sub.subject_name}</Text>
                    <Chip>{sub.credits} Credits</Chip>
                  </View>
                  <View style={styles.chipRow}>
                    <Chip compact>{sub.subject_type}</Chip>
                    <Chip compact>Sem {sub.semester_number}</Chip>
                    {sub.is_elective ? <Chip compact>Elective</Chip> : null}
                  </View>
                  {sub.prerequisite_codes?.length ? (
                    <Text style={[styles.meta, { color: colors.textSecondary }]}>Prerequisites: {sub.prerequisite_codes.join(', ')}</Text>
                  ) : null}
                  {sub.syllabus ? <Text style={[styles.syllabus, { color: colors.textMain }]}>{sub.syllabus}</Text> : null}
                </SubItemCard>
              ))
            )}
          </FormSectionCard>

          <FormSectionCard title="Session Curriculum Archive (Historical Isolation)">
            <TextInput
              mode="outlined"
              label="Filter by Academic Session (e.g. 2026-27 or 2027-28)"
              value={sessionFilter}
              onChangeText={setSessionFilter}
              right={<TextInput.Icon icon="magnify" onPress={loadData} />}
              style={styles.filterInput}
            />
            {catalogSubjects.length === 0 ? (
              <Text style={[styles.muted, { color: colors.textSecondary }]}>{t('common.noData')}</Text>
            ) : (
              catalogSubjects.map(sub => (
                <SubItemCard key={sub.id}>
                  <Text style={[styles.bold, { color: colors.textMain }]}>{sub.subject_code} • {sub.subject_name} ({sub.academic_session})</Text>
                  <Text style={[styles.meta, { color: colors.textSecondary }]}>
                    {sub.department_code} | {sub.programme_code} | Sem {sub.semester_number} | {sub.credits} Cr | {sub.subject_type}
                  </Text>
                </SubItemCard>
              ))
            )}
          </FormSectionCard>
        </ResponsiveContainer>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  muted: { textAlign: 'center', marginVertical: 10 },
  filterInput: { marginBottom: 10 },
  rowBetween: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  chipRow: { flexDirection: 'row', gap: 6, flexWrap: 'wrap', marginTop: 6 },
  bold: { fontWeight: '700', flex: 1, minWidth: 160 },
  meta: { fontSize: 12.5, marginTop: 4 },
  syllabus: { fontSize: 12.5, marginTop: 6 },
});
