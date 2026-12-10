import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { ActivityIndicator, Text } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { useAuthStore } from '../../store/authStore';
import { PALETTE } from '../../theme/theme';

export const SplashScreen: React.FC = () => {
  const hydrate = useAuthStore(s => s.hydrate);
  const loadCatalog = useAuthStore(s => s.loadCatalog);
  const insets = useSafeAreaInsets();

  useEffect(() => {
    Promise.all([hydrate(), loadCatalog()]);
  }, [hydrate, loadCatalog]);

  return (
    <View style={[styles.container, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24 }]}>
      <View style={styles.emblemWrap}>
        <Icon name="school" size={56} color="#FFFFFF" />
      </View>
      <Text variant="headlineMedium" style={styles.title}>
        MCAET Academic Portal
      </Text>
      <Text variant="bodyMedium" style={styles.subtitle}>
        Mahamaya College of Agricultural Engineering &amp; Technology
      </Text>
      <Text variant="bodySmall" style={styles.univ}>
        Akbarpur, Ambedkar Nagar • ANDUAT, Ayodhya
      </Text>
      <ActivityIndicator size="large" color="#FFFFFF" style={styles.loader} />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: PALETTE.primary,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
  },
  emblemWrap: {
    width: 96,
    height: 96,
    borderRadius: 24,
    backgroundColor: 'rgba(255,255,255,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  title: {
    color: '#FFFFFF',
    fontWeight: '700',
    textAlign: 'center',
  },
  subtitle: {
    color: 'rgba(255,255,255,0.9)',
    textAlign: 'center',
    marginTop: 8,
  },
  univ: {
    color: 'rgba(255,255,255,0.72)',
    textAlign: 'center',
    marginTop: 4,
  },
  loader: {
    marginTop: 32,
  },
});
