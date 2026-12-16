import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import BrandLogo from '../../../components/BrandLogo';
import colors from '../../../theme/colors';

export default function AdminHeader({ onToggleUsers, onExitAdmin, isUsers }) {
  return (
    <View style={styles.container}>
      <BrandLogo size={22} />
      <View style={styles.rightSide}>
        <View style={styles.adminBadge}>
          <Ionicons name="shield-checkmark" size={14} color={colors.danger} />
          <Text style={styles.adminText}>Admin</Text>
        </View>
        <TouchableOpacity onPress={onToggleUsers} onLongPress={onExitAdmin} delayLongPress={550} style={[styles.profileButton, isUsers && styles.profileButtonActive]} accessibilityLabel={isUsers ? 'Retour à la modération' : 'Gestion des utilisateurs'}>
          <Ionicons name="person-outline" size={17} color={colors.navy} />
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { height: 49, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: colors.white },
  rightSide: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  adminBadge: { height: 29, paddingHorizontal: 9, borderRadius: 7, backgroundColor: '#FDECEF', flexDirection: 'row', alignItems: 'center', gap: 5 },
  adminText: { color: colors.danger, fontSize: 10.5, fontWeight: '800' },
  profileButton: { width: 32, height: 32, borderRadius: 10, backgroundColor: '#F4F6F8', alignItems: 'center', justifyContent: 'center' },
  profileButtonActive: { backgroundColor: colors.primaryLight },
});
