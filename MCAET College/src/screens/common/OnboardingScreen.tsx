import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, Card, Text, useTheme } from 'react-native-paper';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { ResponsiveContainer, ResponsiveGrid } from '../../components/ResponsiveLayout';
import { PALETTE } from '../../theme/theme';

export const OnboardingScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const theme = useTheme();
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
    <ScrollView style={[styles.container, { backgroundColor: theme.colors.background }]} contentContainerStyle={styles.content}>
      <ResponsiveContainer size="medium">
        <View style={styles.banner}>
          <Icon name="bank" size={44} color="#FFFFFF" />
          <Text variant="headlineSmall" style={styles.bannerTitle}>
            MCAET Academic Record Portal
          </Text>
          <Text variant="bodySmall" style={styles.bannerSub}>
            Mahamaya College of Agricultural Engineering &amp; Technology, Akbarpur, Ambedkar Nagar (U.P.)
          </Text>
          <Text variant="labelSmall" style={styles.bannerUniv}>
            Affiliated to Acharya Narendra Deva University of Agriculture &amp; Technology (ANDUAT), Ayodhya
          </Text>
        </View>

        <ResponsiveGrid columns={3} style={{ marginBottom: 14 }}>
          {highlights.map(item => (
            <Card key={item.title} style={[styles.card, { backgroundColor: theme.colors.surface }]}>
              <Card.Content style={styles.cardRow}>
                <View style={styles.iconBox}>
                  <Icon name={item.icon} size={26} color={PALETTE.primary} />
                </View>
                <View style={styles.cardText}>
                  <Text variant="titleMedium" style={{ fontWeight: '700', color: theme.colors.onSurface }}>
                    {item.title}
                  </Text>
                  <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant, marginTop: 4, lineHeight: 19 }}>
                    {item.desc}
                  </Text>
                </View>
              </Card.Content>
            </Card>
          ))}
        </ResponsiveGrid>

        <View style={styles.actions}>
          <Button mode="contained" buttonColor={PALETTE.primary} onPress={() => navigation.navigate('Login')} style={styles.btn}>
            Sign In to Portal
          </Button>
          <Button mode="outlined" onPress={() => navigation.navigate('StudentRegister')} style={styles.btn}>
            New Student Registration
          </Button>
          <Button mode="text" onPress={() => navigation.navigate('ProfessorRegister')}>
            Faculty / Professor Registration
          </Button>
        </View>

        <Text variant="labelSmall" style={[styles.disclaimer, { color: theme.colors.onSurfaceVariant }]}>
          Institutional portal software prepared for MCAET academic record workflows. Official institutional deployment remains subject to college administration authorization.
        </Text>
      </ResponsiveContainer>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { paddingBottom: 32 },
  banner: {
    backgroundColor: PALETTE.primary,
    borderRadius: 16,
    padding: 22,
    alignItems: 'center',
    marginBottom: 18,
  },
  bannerTitle: { color: '#FFFFFF', fontWeight: '700', marginTop: 10, textAlign: 'center' },
  bannerSub: { color: 'rgba(255,255,255,0.9)', textAlign: 'center', marginTop: 6 },
  bannerUniv: { color: 'rgba(255,255,255,0.75)', textAlign: 'center', marginTop: 4 },
  card: { borderRadius: 12, borderWidth: 1, borderColor: PALETTE.border },
  cardRow: { flexDirection: 'row', alignItems: 'flex-start' },
  iconBox: {
    width: 44,
    height: 44,
    borderRadius: 10,
    backgroundColor: '#EBF1F8',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  cardText: { flex: 1 },
  actions: { marginTop: 12, gap: 10, maxWidth: 460, width: '100%', alignSelf: 'center' },
  btn: { borderRadius: 10, paddingVertical: 4 },
  disclaimer: { textAlign: 'center', marginTop: 18, lineHeight: 16 },
});
