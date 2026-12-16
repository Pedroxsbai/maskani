import React from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import PrimaryButton from '../../../components/PrimaryButton';
import colors from '../../../theme/colors';
import { getLocalImage } from '../../../data/assetImages';

function DetailRow({ label, value }) {
  return (
    <View style={styles.detailRow}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={styles.detailValue}>{value}</Text>
    </View>
  );
}

export default function ReportDetailPanel({ report, onReject, onHide }) {
  if (!report) return null;
  const isPending = report.status === 'En attente';

  return (
    <View style={styles.panel}>
      <Text style={styles.sectionTitle}>Détail du signalement</Text>
      <View style={styles.propertyRow}>
        <Image source={getLocalImage(report.imageKey)} style={styles.image} resizeMode="cover" />
        <View style={styles.propertyCopy}>
          <Text style={styles.propertyTitle} numberOfLines={2}>{report.title}</Text>
          <Text style={styles.propertyPrice}>{report.price} · {report.area}</Text>
        </View>
      </View>
      <DetailRow label="Raison" value={report.reason} />
      <DetailRow label="Signalé par" value={report.reporterDetail || report.reporter} />
      <DetailRow label="Date" value={report.dateDetail || report.date} />
      <View style={styles.messageBox}>
        <Text style={styles.messageText}>{report.message || report.details}</Text>
      </View>
      {!isPending ? (
        <View style={[styles.resolved, report.status === 'Masquée' && styles.hiddenStatus]}>
          <Text style={[styles.resolvedText, report.status === 'Masquée' && styles.hiddenText]}>{report.status === 'Masquée' ? 'Annonce masquée' : 'Signalement rejeté'}</Text>
        </View>
      ) : (
        <View style={styles.actions}>
          <PrimaryButton title="Rejeter le signalement" variant="dangerOutline" compact onPress={onReject} style={styles.rejectButton} />
          <PrimaryButton title="Masquer l’annonce" variant="danger" compact onPress={onHide} style={styles.hideButton} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { marginTop: 8, padding: 10, borderWidth: 1, borderColor: '#E9EEF1', borderRadius: 10, backgroundColor: colors.white },
  sectionTitle: { color: colors.navy, fontSize: 11, fontWeight: '900', marginBottom: 8 },
  propertyRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 7 },
  image: { width: 57, height: 49, borderRadius: 6, backgroundColor: '#E8EDF0' },
  propertyCopy: { flex: 1, minWidth: 0 },
  propertyTitle: { color: colors.navy, fontSize: 10, lineHeight: 12, fontWeight: '800' },
  propertyPrice: { color: colors.navy, fontSize: 8.9, marginTop: 3 },
  detailRow: { flexDirection: 'row', alignItems: 'flex-start', paddingVertical: 2, gap: 8 },
  detailLabel: { color: '#52677D', width: 59, fontSize: 8.8 },
  detailValue: { color: '#52677D', flex: 1, fontSize: 8.8, lineHeight: 12 },
  messageBox: { backgroundColor: '#F2F4F6', borderRadius: 7, padding: 7, marginTop: 4, marginBottom: 8 },
  messageText: { color: '#52677D', fontSize: 8.7, lineHeight: 12 },
  actions: { flexDirection: 'row', gap: 6 },
  rejectButton: { flex: 1, minHeight: 31, paddingHorizontal: 5, borderRadius: 7 },
  hideButton: { flex: 1, minHeight: 31, paddingHorizontal: 5, borderRadius: 7 },
  resolved: { backgroundColor: colors.primaryLight, padding: 8, borderRadius: 7 },
  hiddenStatus: { backgroundColor: colors.dangerLight },
  resolvedText: { color: colors.primary, fontSize: 9.5, fontWeight: '800', textAlign: 'center' },
  hiddenText: { color: colors.danger },
});
