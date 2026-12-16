import React from 'react';
import { Alert, Image, StyleSheet, Switch, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import ScreenScrollView from '../../../components/ScreenScrollView';
import ProfileMenuRow from '../components/ProfileMenuRow';
import { useAppData } from '../../../context/AppDataContext';
import colors from '../../../theme/colors';

const profileAvatar = require('../../../../assets/profile-avatar.png');

export default function ProfileScreen({ onOpenSettings }) {
  const { profile, ownerMode, setOwnerMode } = useAppData();

  const showFeatureNotice = (title) => Alert.alert(title, 'Cette rubrique sera reliée au module correspondant de MASKANI.');

  return (
    <ScreenScrollView contentContainerStyle={styles.content}>
      <View style={styles.topRow}>
        <View />
        <TouchableOpacity style={styles.settingsButton} onPress={onOpenSettings} accessibilityLabel="Paramètres">
          <Ionicons name="settings-outline" size={22} color={colors.navy} />
        </TouchableOpacity>
      </View>

      <View style={styles.identity}>
        <View style={styles.avatarWrap}>
          <Image source={profileAvatar} style={styles.avatar} />
          <TouchableOpacity style={styles.cameraButton} onPress={() => showFeatureNotice('Photo de profil')} accessibilityLabel="Modifier la photo de profil">
            <Ionicons name="camera" size={12} color={colors.navy} />
          </TouchableOpacity>
        </View>
        <Text style={styles.name}>{(profile.name || '').trim().split(' ')[0]}</Text>
        <Text style={styles.email}>{profile.email}</Text>
      </View>

      <TouchableOpacity activeOpacity={0.82} onPress={onOpenSettings} style={styles.editButton}>
        <Ionicons name="create-outline" size={16} color={colors.primary} />
        <Text style={styles.editButtonText}>Modifier le profil</Text>
      </TouchableOpacity>

      <View style={styles.ownerCard}>
        <View style={styles.ownerIcon}><Ionicons name="home" size={20} color={colors.primary} /></View>
        <View style={styles.ownerCopy}>
          <Text style={styles.ownerTitle}>Mode propriétaire</Text>
          <Text style={styles.ownerSubtitle}>Publiez et gérez vos annonces</Text>
        </View>
        <Switch
          value={ownerMode}
          onValueChange={setOwnerMode}
          trackColor={{ false: '#D9E1E5', true: '#8ED8BE' }}
          thumbColor={ownerMode ? colors.primary : '#FFFFFF'}
          ios_backgroundColor="#D9E1E5"
        />
      </View>

      <View style={styles.menuCard}>
        <ProfileMenuRow icon="home-outline" title="Mes annonces" onPress={() => showFeatureNotice('Mes annonces')} />
        <ProfileMenuRow icon="calendar-outline" title="Mes visites" onPress={() => showFeatureNotice('Mes visites')} />
        <ProfileMenuRow icon="settings-outline" title="Paramètres" onPress={onOpenSettings} />
        <ProfileMenuRow icon="help-circle-outline" title="Centre d’aide" onPress={() => showFeatureNotice('Centre d’aide')} showBorder={false} />
      </View>

      <TouchableOpacity style={styles.logoutCard} onPress={() => Alert.alert('Déconnexion', 'Voulez-vous vraiment vous déconnecter ?', [{ text: 'Annuler', style: 'cancel' }, { text: 'Déconnexion', style: 'destructive', onPress: () => Alert.alert('Démo', 'La déconnexion sera reliée au service d’authentification.') }])}>
        <Ionicons name="log-out-outline" size={19} color={colors.danger} />
        <Text style={styles.logoutText}>Déconnexion</Text>
      </TouchableOpacity>
    </ScreenScrollView>
  );
}

const styles = StyleSheet.create({
  content: { paddingTop: 10, paddingHorizontal: 17, paddingBottom: 22 },
  topRow: { height: 27, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end' },
  settingsButton: { width: 34, height: 30, alignItems: 'center', justifyContent: 'center' },
  identity: { alignItems: 'center', marginTop: 3 },
  avatarWrap: { width: 104, height: 104, marginBottom: 7 },
  avatar: { width: 100, height: 100, borderRadius: 50, backgroundColor: '#E9EEF1' },
  cameraButton: { position: 'absolute', right: 0, bottom: 0, width: 29, height: 29, borderRadius: 15, borderWidth: 2, borderColor: colors.white, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center' },
  name: { color: colors.navy, fontSize: 17, fontWeight: '900', marginTop: 1 },
  email: { color: '#71839A', fontSize: 11.5, marginTop: 4 },
  editButton: { minHeight: 39, borderRadius: 10, backgroundColor: colors.primaryLight, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, marginTop: 17, marginBottom: 13 },
  editButtonText: { color: colors.primary, fontSize: 12, fontWeight: '800' },
  ownerCard: { minHeight: 59, borderRadius: 11, backgroundColor: colors.primarySoft, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', marginBottom: 13 },
  ownerIcon: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center' },
  ownerCopy: { flex: 1, paddingLeft: 5 },
  ownerTitle: { color: colors.navy, fontSize: 12, fontWeight: '800' },
  ownerSubtitle: { color: '#64788D', fontSize: 10.5, marginTop: 3 },
  menuCard: { backgroundColor: colors.white, borderWidth: 1, borderColor: '#EEF1F3', borderRadius: 12, overflow: 'hidden', shadowColor: colors.shadow, shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.035, shadowRadius: 4, elevation: 1 },
  logoutCard: { minHeight: 44, borderRadius: 11, borderWidth: 1, borderColor: '#F0F2F3', backgroundColor: colors.white, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, gap: 10, marginTop: 13 },
  logoutText: { color: colors.danger, fontSize: 12.5, fontWeight: '600' },
});
