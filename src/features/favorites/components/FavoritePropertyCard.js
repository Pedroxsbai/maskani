import React from 'react';
import { Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import colors from '../../../theme/colors';
import { getLocalImage } from '../../../data/assetImages';

function PropertyMeta({ icon, value }) {
  return (
    <View style={styles.metaItem}>
      <MaterialCommunityIcons name={icon} size={14} color="#526A83" />
      <Text style={styles.metaText}>{value}</Text>
    </View>
  );
}

export default function FavoritePropertyCard({ property, onRemove }) {
  return (
    <View style={styles.card}>
      <Image source={getLocalImage(property.imageKey)} style={styles.image} resizeMode="cover" />
      <View style={styles.content}>
        <View style={styles.titleRow}>
          <Text style={styles.title} numberOfLines={2}>{property.title}</Text>
          <TouchableOpacity onPress={onRemove} hitSlop={9} accessibilityLabel="Retirer des favoris" style={styles.heartButton}>
            <Ionicons name="heart" size={19} color="#F0444B" />
          </TouchableOpacity>
        </View>
        <View style={styles.locationRow}>
          <Ionicons name="location" size={13} color="#526A83" />
          <Text style={styles.location} numberOfLines={1}>{property.area}</Text>
        </View>
        <Text style={styles.price}>{property.price} DH/mois</Text>
        <View style={styles.metaRow}>
          <PropertyMeta icon="bed-outline" value={property.rooms} />
          <PropertyMeta icon="arrow-expand" value={property.size} />
          <PropertyMeta icon="office-building-outline" value={property.floor} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', minHeight: 104, padding: 7, marginBottom: 9, borderRadius: 11, backgroundColor: colors.white, borderWidth: 1, borderColor: '#F0F2F4', shadowColor: colors.shadow, shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.035, shadowRadius: 4, elevation: 1 },
  image: { width: 82, height: 88, borderRadius: 8, backgroundColor: '#E9EEF1' },
  content: { flex: 1, minWidth: 0, paddingLeft: 10, justifyContent: 'center' },
  titleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 5 },
  title: { flex: 1, color: colors.navy, fontSize: 12, fontWeight: '800', lineHeight: 15 },
  heartButton: { width: 22, alignItems: 'center', justifyContent: 'center', marginTop: -1 },
  locationRow: { flexDirection: 'row', alignItems: 'center', marginTop: 3, gap: 3 },
  location: { color: '#536A82', fontSize: 10.5, flexShrink: 1 },
  price: { color: colors.primary, fontSize: 14, fontWeight: '900', marginTop: 4 },
  metaRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 4, marginTop: 5, flexWrap: 'nowrap' },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  metaText: { color: '#536A82', fontSize: 9 },
});
