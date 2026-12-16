import React from 'react';
import { Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import colors from '../../../theme/colors';
import { getLocalImage } from '../../../data/assetImages';

export default function ListingModerationRow({ listing, onToggleVisibility }) {
  const isHidden = listing.status === 'Masquée';
  return (
    <View style={styles.row}>
      <Image source={getLocalImage(listing.imageKey)} style={styles.image} />
      <View style={styles.copy}>
        <Text style={styles.title} numberOfLines={2}>{listing.title}</Text>
        <Text style={styles.price}>{listing.price}</Text>
        <Text style={styles.area}>{listing.area}</Text>
        <Text style={[styles.status, isHidden && styles.hidden]}>{listing.status}</Text>
      </View>
      <TouchableOpacity onPress={onToggleVisibility} style={[styles.action, isHidden && styles.restore]}>
        <Ionicons name={isHidden ? 'eye-outline' : 'eye-off-outline'} size={14} color={isHidden ? colors.primary : colors.danger} />
        <Text style={[styles.actionText, isHidden && styles.restoreText]}>{isHidden ? 'Rétablir' : 'Masquer'}</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { minHeight: 82, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#EDF1F3', flexDirection: 'row', alignItems: 'center', gap: 9 },
  image: { width: 62, height: 61, borderRadius: 7, backgroundColor: '#E8EDF0' },
  copy: { flex: 1 },
  title: { color: colors.navy, fontSize: 10.5, fontWeight: '800' },
  price: { color: colors.primary, fontSize: 9.5, fontWeight: '800', marginTop: 3 },
  area: { color: '#74869A', fontSize: 8.5, marginTop: 2 },
  status: { color: colors.primary, fontSize: 8.5, marginTop: 3, fontWeight: '800' },
  hidden: { color: colors.danger },
  action: { borderRadius: 7, backgroundColor: colors.dangerLight, paddingHorizontal: 8, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 4 },
  restore: { backgroundColor: colors.primaryLight },
  actionText: { color: colors.danger, fontSize: 9, fontWeight: '800' },
  restoreText: { color: colors.primary },
});
