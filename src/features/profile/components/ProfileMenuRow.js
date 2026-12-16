import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import colors from '../../../theme/colors';

export default function ProfileMenuRow({ icon, title, onPress, danger = false, showBorder = true }) {
  return (
    <TouchableOpacity style={[styles.row, !showBorder && styles.noBorder]} onPress={onPress} activeOpacity={0.75}>
      <Ionicons name={icon} size={20} color={danger ? colors.danger : colors.navy} style={styles.icon} />
      <Text style={[styles.title, danger && styles.danger]}>{title}</Text>
      {!danger && <Ionicons name="chevron-forward" size={17} color="#8190A1" />}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  row: { minHeight: 45, paddingHorizontal: 13, flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: '#EFF2F4' },
  noBorder: { borderBottomWidth: 0 },
  icon: { width: 31 },
  title: { flex: 1, color: colors.navy, fontSize: 12.5, fontWeight: '500' },
  danger: { color: colors.danger },
});
