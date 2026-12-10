import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, Card, Text } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { ResponsiveContainer, ResponsiveGrid, useResponsive } from '../../components/ResponsiveLayout';
import { CARD_SHADOW, RADII, useAppColors } from '../../theme/theme';

export const OnboardingScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const colors = useAppColors();
  const insets = useSafeAreaInsets();
  const { isSmallPhone } = useResponsive();

  const highlights = [
    {
      icon: 'clipboard-check-outline',
      title: 'Structured Student Records',
      desc: 'Step-by-step registration wizard with automatic draft saving, 10th/12th records, B.Tech/M.Tech semester results, and PhD research profiles.',
    },
    {
      icon: 'shield-account-outline',
      title: 'Role-Scoped Faculty Verification',
      desc: 'Professors verify assigned departments, programmes, years, and sections with clear remarks and correction workflows.',
    },
    {
      icon: 'lock-check-outline',
      title: 'Controlled Document Vault',
      desc: 'Authenticated document uploads with time-limited access links and complete institutional audit trails.',
    },
  ];

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.background }]}
      contentContainerStyle={[
        styles.content,
        {
          paddingTop: Math.max(insets.top, 8),
          paddingBottom: Math.max(insets.bottom, 16) + 20,
        },
      ]}>
      <ResponsiveContainer size="wide">
        <View style={[styles.banner, { backgroundColor: colors.brandBannerBg }]}>
          <View style={styles.emblemBox}>
            <Icon name="bank" size={isSmallPhone ? 32 : 38} color="#FFFFFF" />
          </View>
          <Text
            variant={isSmallPhone ? 'titleLarge' : 'headlineSmall'}
            style={styles.bannerTitle}>
            MCAET Academic Record Portal
          </Text>
          <Text variant="bodyMedium" style={styles.bannerSub}>
            Mahamaya College of Agricultural Engineering &amp; Technology
          </Text>
          <Text variant="bodySmall" style={styles.bannerLocation}>
            Akbarpur, Ambedkar Nagar, Uttar Pradesh
          </Text>
          <View style={styles.univPill}>
            <Icon name="school-outline" size={15} color="rgba(255,255,255,0.9)" />
            <Text variant="labelSmall" style={styles.bannerUniv}>
              Affiliated to Acharya Narendra Deva University of Agriculture &amp; Technology (ANDUAT), Ayodhya
            </Text>
          </View>
        </View>

        <Text variant="titleMedium" style={[styles.sectionHeading, { color: colors.primary }]}>
          Core Institutional Capabilities
        </Text>

        <ResponsiveGrid columns={3} minItemWidth={250} style={styles.gridSection}>
          {highlights.map(item => (
            <Card
              key={item.title}
              style={[
                styles.card,
                CARD_SHADOW,
                { backgroundColor: colors.card, borderColor: colors.border },
              ]}>
              <Card.Content style={styles.cardBody}>
                <View style={styles.cardHeaderRow}>
                  <View style={[styles.iconBox, { backgroundColor: colors.surfaceTint }]}>
                    <Icon name={item.icon} size={24} color={colors.primary} />
                  </View>
                  <Text
                    variant="titleSmall"
                    style={[styles.cardTitle, { color: colors.textMain }]}>
                    {item.title}
                  </Text>
                </View>
                <Text variant="bodySmall" style={[styles.cardDesc, { color: colors.textSecondary }]}>
                  {item.desc}
                </Text>
              </Card.Content>
            </Card>
          ))}
        </ResponsiveGrid>

        <ResponsiveGrid columns={2} minItemWidth={260} style={styles.ctaGrid}>
          <Card
            style={[
              styles.card,
              CARD_SHADOW,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}>
            <Card.Content style={styles.ctaCardBody}>
              <View style={styles.cardHeaderRow}>
                <View style={[styles.iconBox, { backgroundColor: colors.surfaceTint }]}>
                  <Icon name="login-variant" size={22} color={colors.primary} />
                </View>
                <View style={styles.ctaHeaderText}>
                  <Text variant="titleMedium" style={[styles.ctaTitle, { color: colors.primary }]}>
                    Portal Sign In
                  </Text>
                  <Text variant="bodySmall" style={{ color: colors.textSecondary }}>
                    Existing Student, Faculty, and Admin accounts
                  </Text>
                </View>
              </View>
              <Text variant="bodySmall" style={[styles.ctaDesc, { color: colors.textSecondary }]}>
                Access dashboards, academic records, verification queues, attendance registers, and document vault.
              </Text>
              <Button
                mode="contained"
                icon="login"
                buttonColor={colors.primary}
                textColor="#FFFFFF"
                onPress={() => navigation.navigate('Login')}
                style={styles.btn}>
                Sign In (Student / Faculty / Admin)
              </Button>
            </Card.Content>
          </Card>

          <Card
            style={[
              styles.card,
              CARD_SHADOW,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}>
            <Card.Content style={styles.ctaCardBody}>
              <View style={styles.cardHeaderRow}>
                <View style={[styles.iconBox, { backgroundColor: colors.surfaceTint }]}>
                  <Icon name="account-plus-outline" size={22} color={colors.secondary} />
                </View>
                <View style={styles.ctaHeaderText}>
                  <Text variant="titleMedium" style={[styles.ctaTitle, { color: colors.primary }]}>
                    New Account Registration
                  </Text>
                  <Text variant="bodySmall" style={{ color: colors.textSecondary }}>
                    Email verification &amp; institutional approval
                  </Text>
                </View>
              </View>
              <View style={styles.regButtons}>
                <Button
                  mode="outlined"
                  icon="school-outline"
                  onPress={() => navigation.navigate('StudentRegister')}
                  style={styles.btn}>
                  New Student Registration
                </Button>
                <Button
                  mode="text"
                  icon="account-tie-outline"
                  onPress={() => navigation.navigate('ProfessorRegister')}>
                  Faculty / Professor Registration
                </Button>
              </View>
            </Card.Content>
          </Card>
        </ResponsiveGrid>

        <Text variant="labelSmall" style={[styles.disclaimer, { color: colors.textSecondary }]}>
          Institutional portal software prepared for MCAET academic record workflows. Official institutional deployment remains subject to college administration authorization.
        </Text>
      </ResponsiveContainer>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { flexGrow: 1 },
  banner: {
    borderRadius: RADII.xl,
    paddingHorizontal: 20,
    paddingVertical: 24,
    alignItems: 'center',
    marginBottom: 18,
  },
  emblemBox: {
    width: 60,
    height: 60,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bannerTitle: {
    color: '#FFFFFF',
    fontWeight: '800',
    marginTop: 12,
    textAlign: 'center',
  },
  bannerSub: {
    color: 'rgba(255,255,255,0.95)',
    fontWeight: '600',
    textAlign: 'center',
    marginTop: 6,
  },
  bannerLocation: {
    color: 'rgba(255,255,255,0.82)',
    textAlign: 'center',
    marginTop: 2,
  },
  univPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 12,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: RADII.md,
    backgroundColor: 'rgba(255,255,255,0.12)',
    maxWidth: 720,
  },
  bannerUniv: {
    color: 'rgba(255,255,255,0.9)',
    textAlign: 'center',
    flexShrink: 1,
    lineHeight: 16,
  },
  sectionHeading: {
    fontWeight: '700',
    marginBottom: 10,
  },
  gridSection: {
    marginBottom: 16,
  },
  ctaGrid: {
    marginBottom: 12,
  },
  card: {
    flex: 1,
    borderRadius: RADII.lg,
    borderWidth: 1,
  },
  cardBody: {
    gap: 10,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  iconBox: {
    width: 44,
    height: 44,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  cardTitle: {
    flex: 1,
    minWidth: 0,
    fontWeight: '700',
    lineHeight: 20,
  },
  cardDesc: {
    lineHeight: 20,
  },
  ctaCardBody: {
    gap: 12,
    justifyContent: 'space-between',
    flex: 1,
  },
  ctaHeaderText: {
    flex: 1,
    minWidth: 0,
  },
  ctaTitle: {
    fontWeight: '700',
  },
  ctaDesc: {
    lineHeight: 19,
  },
  regButtons: {
    gap: 8,
  },
  btn: {
    borderRadius: 10,
    paddingVertical: 2,
  },
  disclaimer: {
    textAlign: 'center',
    marginTop: 12,
    lineHeight: 17,
    paddingHorizontal: 8,
  },
});
