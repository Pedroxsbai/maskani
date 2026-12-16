import React from 'react';
import { Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import PrimaryButton from '../../../components/PrimaryButton';
import colors from '../../../theme/colors';
import { getLocalImage } from '../../../data/assetImages';

export default function ReportListItem({ report, selected, onSelect }) {
  return (
    <TouchableOpacity activeOpacity={0.8} onPress={onSelect} style={[styles.card, selected && styles.selectedCard]}>
      <Image source={getLocalImage(report.imageKey)} style={styles.image} resizeMode="cover" />
      <View style={styles.content}>
        <Text numberOfLines={2} style={styles.title}>{report.title}</Text>
        <Text numberOfLines={1} style={styles.reason}>{report.reason}</Text>
        <Text style={styles.reporter}>Par {report.reporter}</Text>
      </View>
      <View style={styles.actionColumn}>
        <PrimaryButton title="Examiner" compact onPress={onSelect} style={styles.examButton} />
        <Text style={styles.date}>{report.dateShort || report.date}</Text>
      </View>
      <Ionicons name="chevron-forward" size={16} color="#8090A1" style={styles.chevron} />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: { minHeight: 62, flexDirection: 'row', alignItems: 'center', paddingVertical: 5, paddingHorizontal: 6, marginBottom: 5, borderWidth: 1, borderColor: '#E9EEF1', borderRadius: 8, backgroundColor: colors.white, gap: 7 },
  selectedCard: { borderColor: '#DDEBE5', backgroundColor: '#FCFEFD' },
  image: { width: 53, height: 51, borderRadius: 6, backgroundColor: '#E8EDF0' },
  content: { flex: 1, minWidth: 0, justifyContent: 'center' },
  title: { color: colors.navy, fontSize: 10, lineHeight: 12, fontWeight: '800' },
  reason: { color: colors.danger, fontSize: 9.3, marginTop: 2 },
  reporter: { color: '#75879A', fontSize: 8.4, marginTop: 2 },
  actionColumn: { alignItems: 'flex-end', justifyContent: 'center', gap: 5 },
  examButton: { minWidth: 57, minHeight: 26, paddingHorizontal: 7, borderRadius: 6 },
  date: { color: '#8090A1', fontSize: 8 },
  chevron: { marginLeft: -3 },
});
