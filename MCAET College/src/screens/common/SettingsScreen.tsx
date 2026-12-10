import React from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Button, Card, Divider, Text } from 'react-native-paper';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { AppHeader } from '../../components/AppHeader';
import {
  ResponsiveContainer,
  ResponsiveTabBar,
  SwitchRow,
  useScrollBottomPadding,
} from '../../components/ResponsiveLayout';
import { ENV } from '../../config/env';
import { useAuthStore } from '../../store/authStore';
import { useT } from '../../store/i18nStore';
import { useThemeStore } from '../../store/themeStore';
import { CARD_SHADOW, RADII, useAppColors } from '../../theme/theme';

export const SettingsScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const colors = useAppColors();
  const bottomPadding = useScrollBottomPadding();
  const { user, catalog, logout } = useAuthStore();
  const { isDark, toggleTheme } = useThemeStore();
  const { language, setLanguage, t } = useT();

  const contacts = catalog?.institution?.public_contacts;

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <AppHeader
        title="Settings & Institution Info"
        onBack={navigation.canGoBack() ? () => navigation.goBack() : undefined}
      />
      <ScrollView contentContainerStyle={{ paddingBottom: bottomPadding }}>
        <ResponsiveContainer size="medium">
          <Card style={[styles.card, CARD_SHADOW, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Card.Content style={styles.cardBody}>
              <Text variant="titleMedium" style={[styles.sectionTitle, { color: colors.primary }]}>
                {t('settings.preferences')}
              </Text>

              <SwitchRow
                label={t('settings.darkTheme')}
                description={t('settings.darkThemeDesc')}
                value={isDark}
                onValueChange={toggleTheme}
              />

              <Divider style={styles.divider} />

              <View style={styles.langBlock}>
                <View style={styles.langHeader}>
                  <View style={[styles.iconBadge, { backgroundColor: colors.surfaceTint }]}>
                    <Icon name="translate" size={20} color={colors.primary} />
                  </View>
                  <View style={styles.langTextWrap}>
                    <Text variant="bodyLarge" style={[styles.itemTitle, { color: colors.textMain }]}>
                      {t('settings.languageTitle')}
                    </Text>
                    <Text variant="bodySmall" style={[styles.itemDesc, { color: colors.textSecondary }]}>
                      {t('settings.languageDesc')}
                    </Text>
                  </View>
                </View>
                <ResponsiveTabBar
                  value={language}
                  onValueChange={val => setLanguage(val as 'en' | 'hi')}
                  options={[
                    { value: 'en', label: 'English (EN)' },
                    { value: 'hi', label: 'हिन्दी (Hindi)' },
                  ]}
                  style={styles.langTabs}
                />
              </View>

              <Divider style={styles.divider} />

              <Pressable
                onPress={() => navigation.navigate('AccountStatus')}
                style={styles.navRow}>
                <View style={[styles.iconBadge, { backgroundColor: colors.surfaceTint }]}>
                  <Icon name="shield-account-outline" size={20} color={colors.primary} />
                </View>
                <View style={styles.navTextWrap}>
                  <Text variant="bodyLarge" style={[styles.itemTitle, { color: colors.textMain }]}>
                    Account Status
                  </Text>
                  <Text variant="bodySmall" style={{ color: colors.textSecondary }}>
                    {user?.email} ({user?.role?.toUpperCase()})
                  </Text>
                </View>
                <Icon name="chevron-right" size={22} color={colors.textSecondary} />
              </Pressable>
            </Card.Content>
          </Card>

          <Card style={[styles.card, CARD_SHADOW, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Card.Content style={styles.instBody}>
              <View style={styles.instHeader}>
                <View style={[styles.iconBadge, { backgroundColor: colors.surfaceTint }]}>
                  <Icon name="bank-outline" size={20} color={colors.primary} />
                </View>
                <Text variant="titleMedium" style={[styles.sectionTitle, { color: colors.primary, flex: 1 }]}>
                  {t('settings.institution')}
                </Text>
              </View>
              <Text variant="titleSmall" style={[styles.instName, { color: colors.textMain }]}>
                Mahamaya College of Agricultural Engineering &amp; Technology (MCAET)
              </Text>
              <Text variant="bodySmall" style={[styles.instLine, { color: colors.textSecondary }]}>
                Akbarpur, Ambedkar Nagar, Uttar Pradesh - 224122
              </Text>
              <Text variant="bodySmall" style={[styles.instLine, { color: colors.textSecondary }]}>
                University: Acharya Narendra Deva University of Agriculture &amp; Technology (ANDUAT), Ayodhya
              </Text>
              {contacts ? (
                <View style={[styles.contactBox, { backgroundColor: colors.surfaceMuted, borderColor: colors.border }]}>
                  {contacts.main_office_phones?.length ? (
                    <Text variant="bodySmall" style={[styles.contactLine, { color: colors.textMain }]}>
                      Office Phones: {contacts.main_office_phones.join(', ')}
                    </Text>
                  ) : null}
                  {contacts.dean_office_phone ? (
                    <Text variant="bodySmall" style={[styles.contactLine, { color: colors.textMain }]}>
                      Dean Office: {contacts.dean_office_phone}
                    </Text>
                  ) : null}
                  {contacts.dean_emails?.length ? (
                    <Text variant="bodySmall" style={[styles.contactLine, { color: colors.textMain }]}>
                      Emails: {contacts.dean_emails.join(', ')}
                    </Text>
                  ) : null}
                  {contacts.office_timings ? (
                    <Text variant="bodySmall" style={[styles.contactLine, { color: colors.textMain }]}>
                      Timings: {contacts.office_timings}
                    </Text>
                  ) : null}
                </View>
              ) : null}
              <Text variant="labelSmall" style={[styles.endpoint, { color: colors.textSecondary }]}>
                API Endpoint: {ENV.API_BASE_URL}
              </Text>
            </Card.Content>
          </Card>

          <Button
            mode="contained"
            icon="logout"
            buttonColor={colors.error}
            textColor="#FFFFFF"
            onPress={logout}
            style={styles.logoutBtn}>
            {t('settings.signOut')}
          </Button>
        </ResponsiveContainer>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  card: { borderRadius: RADII.lg, marginBottom: 14, borderWidth: 1 },
  cardBody: { gap: 10 },
  sectionTitle: { fontWeight: '700' },
  divider: { marginVertical: 4 },
  langBlock: { gap: 10, paddingVertical: 4 },
  langHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  langTextWrap: { flex: 1, minWidth: 0 },
  langTabs: { marginBottom: 0 },
  iconBadge: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  itemTitle: { fontWeight: '600' },
  itemDesc: { marginTop: 2, lineHeight: 18 },
  navRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 6,
  },
  navTextWrap: { flex: 1, minWidth: 0 },
  instBody: { gap: 8 },
  instHeader: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 2 },
  instName: { fontWeight: '700', lineHeight: 20 },
  instLine: { lineHeight: 19 },
  contactBox: {
    borderRadius: 10,
    borderWidth: 1,
    padding: 12,
    gap: 5,
    marginTop: 4,
  },
  contactLine: { lineHeight: 19 },
  endpoint: { marginTop: 4 },
  logoutBtn: { borderRadius: 10, paddingVertical: 3, marginTop: 4 },
});
