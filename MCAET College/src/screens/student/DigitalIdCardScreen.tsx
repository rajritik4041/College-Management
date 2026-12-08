import React, { useCallback, useEffect, useState } from 'react';
import { Image, Linking, ScrollView, StyleSheet, View } from 'react-native';
import { Button, Card, Divider, HelperText, Text, useTheme } from 'react-native-paper';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { AppHeader } from '../../components/AppHeader';
import { EmptyState } from '../../components/EmptyState';
import { ResponsiveContainer } from '../../components/ResponsiveLayout';
import { SkeletonCard } from '../../components/SkeletonCard';
import { idCardApi } from '../../services/api';
import { normalizeApiError } from '../../services/apiClient';
import { PALETTE } from '../../theme/theme';
import type { DigitalIdCardData } from '../../types';
import { triggerBinaryFileDownload } from '../../utils/downloadHelper';

export const DigitalIdCardScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const theme = useTheme();
  const [card, setCard] = useState<DigitalIdCardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');

  const load = useCallback(async () => {
    setErr('');
    try {
      const data = await idCardApi.getMyCard();
      setCard(data);
    } catch (e) {
      setErr(normalizeApiError(e).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleDownloadPdf = async () => {
    setDownloading(true);
    setErr('');
    setMsg('');
    try {
      const res = await idCardApi.downloadMyCardPdf();
      const ok = triggerBinaryFileDownload(res.buffer, res.contentType, res.filename);
      if (ok) {
        setMsg('Digital Student ID Card PDF downloaded.');
      } else if (card) {
        await Linking.openURL(card.verification_url);
      }
    } catch (e) {
      setErr(normalizeApiError(e).message);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <AppHeader title="Digital Student Identity Card" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={{ paddingBottom: 32 }}>
        <ResponsiveContainer size="narrow">
          {loading ? (
            <SkeletonCard lines={6} />
          ) : err && !card ? (
            <EmptyState icon="card-account-details-outline" title="ID Card Unavailable" description={err} actionLabel="Retry" onAction={load} />
          ) : card ? (
            <>
              <Card style={[styles.idCard, { backgroundColor: theme.colors.surface }]}>
                <View style={styles.idHeader}>
                  <Icon name="bank" size={28} color="#FFFFFF" />
                  <View style={{ flex: 1 }}>
                    <Text variant="labelLarge" style={{ color: '#FFFFFF', fontWeight: '700' }}>
                      MAHAMAYA COLLEGE OF AGRICULTURAL ENGINEERING &amp; TECHNOLOGY
                    </Text>
                    <Text variant="labelSmall" style={{ color: 'rgba(255,255,255,0.85)' }}>
                      ANDUAT, Ayodhya • Card No: {card.card_number}
                    </Text>
                  </View>
                </View>

                <Card.Content style={{ paddingTop: 16, gap: 12 }}>
                  <View style={styles.profileRow}>
                    {card.photo_url ? (
                      <Image source={{ uri: card.photo_url }} style={styles.photo} resizeMode="cover" />
                    ) : (
                      <View style={[styles.photo, styles.photoPlaceholder]}>
                        <Icon name="account" size={44} color={PALETTE.primary} />
                      </View>
                    )}
                    <View style={{ flex: 1, gap: 3 }}>
                      <Text variant="titleLarge" style={{ fontWeight: '700', color: PALETTE.primary }}>
                        {card.full_name}
                      </Text>
                      <Text variant="bodyMedium" style={{ fontWeight: '600' }}>
                        {card.enrollment_number}
                      </Text>
                      <Text variant="bodySmall" style={{ color: PALETTE.success, fontWeight: '700' }}>
                        VERIFIED STUDENT
                      </Text>
                    </View>
                  </View>

                  <Divider />

                  <View style={{ gap: 4 }}>
                    <Text variant="bodySmall">Department: {card.department_name} ({card.department_code})</Text>
                    <Text variant="bodySmall">Programme: {card.programme_name}</Text>
                    <Text variant="bodySmall">Admission Year: {card.admission_year}</Text>
                    <Text variant="bodySmall">
                      Current Semester: {card.current_semester} • Section: {card.section_name}
                    </Text>
                  </View>

                  <View style={styles.qrBox}>
                    <Image source={{ uri: card.qr_data_uri }} style={styles.qrImage} resizeMode="contain" />
                    <Text variant="labelSmall" style={{ color: theme.colors.onSurfaceVariant, textAlign: 'center', marginTop: 6 }}>
                      Scan QR for secure institutional identity verification
                    </Text>
                    <Text variant="labelSmall" style={{ color: theme.colors.onSurfaceVariant, textAlign: 'center' }}>
                      Public QR check shows ONLY authorized identity info (no email, phone, DOB, address, or marks).
                    </Text>
                  </View>

                  {err ? <HelperText type="error">{err}</HelperText> : null}
                  {msg ? <Text style={{ color: PALETTE.success, fontWeight: '600' }}>{msg}</Text> : null}

                  <Button
                    mode="contained"
                    icon="file-pdf-box"
                    buttonColor={PALETTE.primary}
                    loading={downloading}
                    onPress={handleDownloadPdf}>
                    Download ID Card (PDF)
                  </Button>
                  <Button
                    mode="outlined"
                    icon="qrcode-scan"
                    onPress={() => Linking.openURL(card.verification_url)}>
                    Open QR Verification Page
                  </Button>
                </Card.Content>
              </Card>
            </>
          ) : null}
        </ResponsiveContainer>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  idCard: { borderRadius: 16, overflow: 'hidden', borderWidth: 1, borderColor: PALETTE.primary },
  idHeader: { backgroundColor: PALETTE.primary, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 12 },
  profileRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  photo: { width: 82, height: 96, borderRadius: 10, borderWidth: 1, borderColor: PALETTE.border },
  photoPlaceholder: { backgroundColor: '#EBF1F8', alignItems: 'center', justifyContent: 'center' },
  qrBox: {
    alignItems: 'center',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: PALETTE.border,
    backgroundColor: '#FFFFFF',
  },
  qrImage: { width: 156, height: 156 },
});
