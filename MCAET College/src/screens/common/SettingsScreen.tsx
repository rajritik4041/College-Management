import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, Card, Divider, List, Switch, Text, useTheme } from 'react-native-paper';
import { AppHeader } from '../../components/AppHeader';
import { ResponsiveContainer } from '../../components/ResponsiveLayout';
import { ENV } from '../../config/env';
import { useAuthStore } from '../../store/authStore';
import { useThemeStore } from '../../store/themeStore';
import { useT } from '../../store/i18nStore';
import { PALETTE } from '../../theme/theme';

export const SettingsScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const theme = useTheme();
  const { user, catalog, logout } = useAuthStore();
  const { isDark, toggleTheme } = useThemeStore();
  const { language, setLanguage, t } = useT();

  const contacts = catalog?.institution?.public_contacts;

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <AppHeader title="Settings & Institution Info" onBack={navigation.canGoBack() ? () => navigation.goBack() : undefined} />
      <ScrollView contentContainerStyle={styles.content}>
        <ResponsiveContainer size="medium">
          <Card style={[styles.card, { backgroundColor: theme.colors.surface }]}>
            <Card.Content>
              <Text variant="titleMedium" style={{ fontWeight: '700', color: PALETTE.primary }}>
                {t('settings.preferences')}
              </Text>
              <List.Item
                title={t('settings.darkTheme')}
                description={t('settings.darkThemeDesc')}
                right={() => <Switch value={isDark} onValueChange={toggleTheme} />}
              />
              <Divider />
              <List.Item
                title={t('settings.languageTitle')}
                description={t('settings.languageDesc')}
                left={props => <List.Icon {...props} icon="translate" />}
                right={() => (
                  <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
                    <Button mode={language === 'en' ? 'contained' : 'outlined'} compact onPress={() => setLanguage('en')}>
                      EN
                    </Button>
                    <Button mode={language === 'hi' ? 'contained' : 'outlined'} compact onPress={() => setLanguage('hi')}>
                      हिन्दी
                    </Button>
                  </View>
                )}
              />
              <Divider />
              <List.Item
                title="Account Status"
                description={`${user?.email} (${user?.role?.toUpperCase()})`}
                onPress={() => navigation.navigate('AccountStatus')}
                right={props => <List.Icon {...props} icon="chevron-right" />}
              />
            </Card.Content>
          </Card>

          <Card style={[styles.card, { backgroundColor: theme.colors.surface }]}>
            <Card.Content style={{ gap: 6 }}>
              <Text variant="titleMedium" style={{ fontWeight: '700', color: PALETTE.primary }}>
                {t('settings.institution')}
              </Text>
              <Text variant="bodyMedium" style={{ fontWeight: '600' }}>
                Mahamaya College of Agricultural Engineering &amp; Technology (MCAET)
              </Text>
              <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
                Akbarpur, Ambedkar Nagar, Uttar Pradesh - 224122
              </Text>
              <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
                University: Acharya Narendra Deva University of Agriculture &amp; Technology (ANDUAT), Ayodhya
              </Text>
              {contacts && (
                <>
                  <Text variant="bodySmall">Office Phones: {contacts.main_office_phones?.join(', ')}</Text>
                  <Text variant="bodySmall">Dean Office: {contacts.dean_office_phone}</Text>
                  <Text variant="bodySmall">Emails: {contacts.dean_emails?.join(', ')}</Text>
                  <Text variant="bodySmall">Timings: {contacts.office_timings}</Text>
                </>
              )}
              <Text variant="labelSmall" style={{ color: theme.colors.onSurfaceVariant, marginTop: 6 }}>
                API Endpoint: {ENV.API_BASE_URL}
              </Text>
            </Card.Content>
          </Card>

          <Button mode="contained" buttonColor={PALETTE.error} onPress={logout} style={styles.logoutBtn}>
            Sign Out
          </Button>
        </ResponsiveContainer>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: 16, paddingBottom: 32 },
  card: { borderRadius: 14, marginBottom: 14 },
  logoutBtn: { borderRadius: 10, paddingVertical: 4 },
});
