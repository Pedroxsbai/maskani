import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import colors from '../theme/colors';

const messages = {
  Explorer: 'La recherche et les résultats des logements sont développés dans le module Explorer.',
  Messages: 'La messagerie est développée dans le module Messages.',
  Visites: 'Les demandes et rendez-vous sont développés dans le module Visites.',
};

const icons = { Explorer: 'search-outline', Messages: 'chatbubble-ellipses-outline', Visites: 'calendar-outline' };

export default function PlaceholderScreen({ section }) {
  return (
    <View style={styles.container}>
      <View style={styles.iconCircle}><Ionicons name={icons[section]} size={29} color={colors.primary} /></View>
      <Text style={styles.title}>{section}</Text>
      <Text style={styles.description}>{messages[section]}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 36, backgroundColor: colors.white },
  iconCircle: { width: 66, height: 66, borderRadius: 33, backgroundColor: colors.primaryLight, alignItems: 'center', justifyContent: 'center' },
  title: { color: colors.navy, fontSize: 18, fontWeight: '900', marginTop: 16 },
  description: { color: colors.muted, fontSize: 12, lineHeight: 18, textAlign: 'center', marginTop: 8 },
});
