import React from 'react';
import { Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import colors from '../../../theme/colors';
import { getLocalImage } from '../../../data/assetImages';

export default function UserListItem({ user, selected, onPress }) {
  const isActive = user.status === 'Actif';
  return (
    <TouchableOpacity onPress={onPress} activeOpacity={0.8} style={[styles.row, selected && styles.selectedRow]}>
      <Image source={getLocalImage(user.avatarKey)} style={styles.avatar} />
      <View style={styles.copy}>
        <Text style={styles.name}>{user.name}</Text>
        <Text style={styles.email}>{user.email}</Text>
      </View>
      <View style={[styles.status, isActive ? styles.activeStatus : styles.suspendedStatus]}>
        <Text style={[styles.statusText, isActive ? styles.activeText : styles.suspendedText]}>{user.status}</Text>
      </View>
      <Ionicons name="chevron-forward" size={16} color="#8291A1" style={styles.chevron} />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  row: { minHeight: 46, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 7, gap: 8, borderBottomWidth: 1, borderBottomColor: '#EFF2F4', backgroundColor: colors.white },
  selectedRow: { backgroundColor: '#FAFCFB' },
  avatar: { width: 34, height: 34, borderRadius: 18, backgroundColor: '#E9EEF1' },
  copy: { flex: 1 },
  name: { color: colors.navy, fontSize: 10.5, fontWeight: '800' },
  email: { color: '#7A8B9D', fontSize: 9, marginTop: 3 },
  status: { borderRadius: 7, paddingHorizontal: 9, paddingVertical: 5 },
  activeStatus: { backgroundColor: colors.primaryLight },
  suspendedStatus: { backgroundColor: colors.dangerLight },
  statusText: { fontSize: 9, fontWeight: '800' },
  activeText: { color: colors.primary },
  suspendedText: { color: colors.danger },
  chevron: { marginLeft: 1 },
});
