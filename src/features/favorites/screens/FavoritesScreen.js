import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import ScreenScrollView from '../../../components/ScreenScrollView';
import FavoritePropertyCard from '../components/FavoritePropertyCard';
import PrimaryButton from '../../../components/PrimaryButton';
import { useAppData } from '../../../context/AppDataContext';
import colors from '../../../theme/colors';

export default function FavoritesScreen({ onExplore }) {
  const { favoriteProperties, toggleFavorite } = useAppData();

  return (
    <ScreenScrollView contentContainerStyle={styles.content}>
      <Text style={styles.title}>Mes favoris ({favoriteProperties.length})</Text>
      <Text style={styles.subtitle}>Vos annonces enregistrées</Text>

      {favoriteProperties.length > 0 ? (
        <View style={styles.list}>
          {favoriteProperties.map((property) => (
            <FavoritePropertyCard key={property.id} property={property} onRemove={() => toggleFavorite(property.id)} />
          ))}
        </View>
      ) : (
        <View style={styles.emptyState}>
          <View style={styles.emptyIcon}><Ionicons name="heart-outline" size={31} color={colors.primary} /></View>
          <Text style={styles.emptyTitle}>Aucun favori pour le moment</Text>
          <Text style={styles.emptyText}>Les logements que vous ajoutez à vos favoris apparaîtront ici.</Text>
          <PrimaryButton title="Explorer les logements" onPress={onExplore} style={styles.exploreButton} />
        </View>
      )}
    </ScreenScrollView>
  );
}

const styles = StyleSheet.create({
  content: { paddingTop: 17, paddingHorizontal: 17, paddingBottom: 22 },
  title: { color: colors.navy, fontSize: 20, lineHeight: 26, fontWeight: '900', letterSpacing: -0.3 },
  subtitle: { color: '#63778D', fontSize: 12, marginTop: 2, marginBottom: 17 },
  list: { gap: 0 },
  emptyState: { alignItems: 'center', paddingHorizontal: 22, paddingVertical: 34, marginTop: 28, borderRadius: 14, backgroundColor: '#F8FBFA' },
  emptyIcon: { width: 62, height: 62, borderRadius: 31, backgroundColor: colors.primaryLight, alignItems: 'center', justifyContent: 'center' },
  emptyTitle: { color: colors.navy, fontSize: 15, fontWeight: '800', marginTop: 12 },
  emptyText: { color: colors.muted, fontSize: 12, lineHeight: 18, textAlign: 'center', marginTop: 6 },
  exploreButton: { alignSelf: 'stretch', marginTop: 17 },
});
