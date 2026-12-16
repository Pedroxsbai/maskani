import React, { useEffect, useState } from 'react';
import { Image, StyleSheet, Text, TextInput, View } from 'react-native';
import PrimaryButton from '../../../components/PrimaryButton';
import colors from '../../../theme/colors';
import { getLocalImage } from '../../../data/assetImages';

export default function UserDetailPanel({ user, onRestore, onSuspend }) {
  const [reason, setReason] = useState(user?.suspensionReason || '');
  useEffect(() => setReason(user?.suspensionReason || ''), [user?.id, user?.suspensionReason]);
  if (!user) return null;

  const isSuspended = user.status === 'Suspendu';
  return (
    <View style={styles.panel}>
      <Text style={styles.panelTitle}>Détails de l’utilisateur</Text>
      <View style={styles.userHeader}>
        <Image source={getLocalImage(user.avatarKey)} style={styles.avatar} />
        <View style={styles.userCopy}>
          <Text style={styles.name}>{user.name}</Text>
          <Text style={styles.email}>{user.email}</Text>
        </View>
        <View style={[styles.status, isSuspended ? styles.suspended : styles.active]}>
          <Text style={[styles.statusText, isSuspended ? styles.suspendedText : styles.activeText]}>{user.status}</Text>
        </View>
      </View>
      <Text style={styles.label}>Raison de la suspension</Text>
      <TextInput
        value={reason}
        onChangeText={setReason}
        multiline
        maxLength={500}
        textAlignVertical="top"
        placeholder="Indiquer la raison de la suspension..."
        placeholderTextColor="#98A5B3"
        style={styles.reasonInput}
      />
      <Text style={styles.counter}>{reason.length}/500</Text>
      <View style={styles.actions}>
        <PrimaryButton title="Rétablir le compte" variant="soft" compact onPress={() => onRestore(user.id)} style={styles.actionButton} />
        <PrimaryButton title="Suspendre le compte" variant="danger" compact onPress={() => onSuspend(user.id, reason)} style={styles.actionButton} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { borderWidth: 1, borderColor: '#E9EEF1', borderRadius: 10, padding: 10, backgroundColor: colors.white, marginTop: 10 },
  panelTitle: { color: colors.navy, fontSize: 11, fontWeight: '900', marginBottom: 8 },
  userHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 9 },
  avatar: { width: 42, height: 42, borderRadius: 21, backgroundColor: '#E9EEF1' },
  userCopy: { flex: 1, minWidth: 0 },
  name: { color: colors.navy, fontSize: 10.5, fontWeight: '800' },
  email: { color: '#7A8B9D', fontSize: 9, marginTop: 3 },
  status: { borderRadius: 7, paddingHorizontal: 8, paddingVertical: 5 },
  active: { backgroundColor: colors.primaryLight },
  suspended: { backgroundColor: colors.dangerLight },
  statusText: { fontSize: 9, fontWeight: '800' },
  activeText: { color: colors.primary },
  suspendedText: { color: colors.danger },
  label: { color: colors.navy, fontSize: 9.5, fontWeight: '800', marginBottom: 5 },
  reasonInput: { minHeight: 63, borderWidth: 1, borderColor: '#DCE4E8', borderRadius: 7, padding: 8, color: colors.navy, fontSize: 9.5, lineHeight: 14 },
  counter: { color: '#8291A1', fontSize: 8, textAlign: 'right', marginTop: 3, marginBottom: 7 },
  actions: { flexDirection: 'row', gap: 7 },
  actionButton: { flex: 1, minHeight: 32, paddingHorizontal: 5, borderRadius: 7 },
});
