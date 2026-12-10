import React, { useCallback, useEffect, useState } from 'react';
import { Image, Linking, ScrollView, StyleSheet, View } from 'react-native';
import { Button, Card, Divider, HelperText, Text } from 'react-native-paper';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { AppHeader } from '../../components/AppHeader';
import { EmptyState } from '../../components/EmptyState';
import { ResponsiveContainer, useScrollBottomPadding } from '../../components/ResponsiveLayout';
import { SkeletonCard } from '../../components/SkeletonCard';
import { idCardApi } from '../../services/api';
import { normalizeApiError } from '../../services/apiClient';
import { CARD_SHADOW, RADII, useAppColors } from '../../theme/theme';
import type { DigitalIdCardData } from '../../types';
import { triggerBinaryFileDownload } from '../../utils/downloadHelper';

export const DigitalIdCardScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const colors = useAppColors();
  const bottomPadding = useScrollBottomPadding();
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
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <AppHeader title="Digital Student Identity Card" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={{ paddingBottom: bottomPadding }}>
        <ResponsiveContainer size="narrow">
          {loading ? (
            <SkeletonCard lines={6} />
          ) : err && !card ? (
            <EmptyState icon="card-account-details-outline" title="ID Card Unavailable" description={err} actionLabel="Retry" onAction={load} />
          ) : card ? (
            <Card style={[styles.idCard, CARD_SHADOW, { backgroundColor: colors.card, borderColor: colors.primary }]}>
              <View style={[styles.idHeader, { backgroundColor: colors.headerBg }]}>
                <Icon name="bank" size={28} color="#FFFFFF" />
                <View style={styles.idHeaderText}>
                  <Text variant="labelLarge" style={styles.collegeName}>
                    MAHAMAYA COLLEGE OF AGRICULTURAL ENGINEERING &amp; TECHNOLOGY
                  </Text>
                  <Text variant="labelSmall" style={styles.cardMeta}>
                    ANDUAT, Ayodhya • Card No: {card.card_number}
                  </Text>
                </View>
              </View>

              <Card.Content style={styles.idBody}>
                <View style={styles.profileRow}>
                  {card.photo_url ? (
                    <Image source={{ uri: card.photo_url }} style={[styles.photo, { borderColor: colors.border }]} resizeMode="cover" />
                  ) : (
                    <View style={[styles.photo, styles.photoPlaceholder, { borderColor: colors.border, backgroundColor: colors.surfaceTint }]}>
                      <Icon name="account" size={44} color={colors.primary} />
                    </View>
                  )}
                  <View style={styles.profileText}>
                    <Text variant="titleLarge" style={[styles.studentName, { color: colors.primary }]}>
                      {card.full_name}
                    </Text>
                    <Text variant="bodyMedium" style={[styles.enrText, { color: colors.textMain }]}>
                      {card.enrollment_number}
                    </Text>
                    <Text variant="bodySmall" style={[styles.verifiedTag, { color: colors.success }]}>
                      VERIFIED STUDENT
                    </Text>
                  </View>
                </View>

                <Divider />

                <View style={styles.detailsList}>
                  <Text variant="bodySmall" style={{ color: colors.textMain }}>Department: {card.department_name} ({card.department_code})</Text>
                  <Text variant="bodySmall" style={{ color: colors.textMain }}>Programme: {card.programme_name}</Text>
                  <Text variant="bodySmall" style={{ color: colors.textMain }}>Admission Year: {card.admission_year}</Text>
                  <Text variant="bodySmall" style={{ color: colors.textMain }}>
                    Current Semester: {card.current_semester} • Section: {card.section_name}
                  </Text>
                </View>

                <View style={[styles.qrBox, { borderColor: colors.border }]}>
                  <Image source={{ uri: card.qr_data_uri }} style={styles.qrImage} resizeMode="contain" />
                  <Text variant="labelSmall" style={styles.qrCaption}>
                    Scan QR for secure institutional identity verification
                  </Text>
                  <Text variant="labelSmall" style={styles.qrNote}>
                    Public QR check shows ONLY authorized identity info (no email, phone, DOB, address, or marks).
                  </Text>
                </View>

                {err ? <HelperText type="error">{err}</HelperText> : null}
                {msg ? <Text style={[styles.successMsg, { color: colors.success }]}>{msg}</Text> : null}

                <Button
                  mode="contained"
                  icon="file-pdf-box"
                  buttonColor={colors.primary}
                  textColor="#FFFFFF"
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
          ) : null}
        </ResponsiveContainer>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  idCard: { borderRadius: RADII.xl, overflow: 'hidden', borderWidth: 1 },
  idHeader: { padding: 16, flexDirection: 'row', alignItems: 'center', gap: 12 },
  idHeaderText: { flex: 1, minWidth: 0 },
  collegeName: { color: '#FFFFFF', fontWeight: '700' },
  cardMeta: { color: 'rgba(255,255,255,0.85)', marginTop: 2 },
  idBody: { paddingTop: 16, gap: 12 },
  profileRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 14 },
  photo: { width: 82, height: 96, borderRadius: 10, borderWidth: 1, flexShrink: 0 },
  photoPlaceholder: { alignItems: 'center', justifyContent: 'center' },
  profileText: { flex: 1, minWidth: 160, gap: 3 },
  studentName: { fontWeight: '700' },
  enrText: { fontWeight: '600' },
  verifiedTag: { fontWeight: '700' },
  detailsList: { gap: 4 },
  qrBox: {
    alignItems: 'center',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    backgroundColor: '#FFFFFF',
  },
  qrImage: { width: 156, height: 156 },
  qrCaption: { color: '#475569', textAlign: 'center', marginTop: 6 },
  qrNote: { color: '#64748B', textAlign: 'center', marginTop: 2 },
  successMsg: { fontWeight: '600' },
});
