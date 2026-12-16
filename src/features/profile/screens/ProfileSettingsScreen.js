import React, { useEffect, useState } from 'react';
import { Alert, StyleSheet, Switch, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import ScreenScrollView from '../../../components/ScreenScrollView';
import PrimaryButton from '../../../components/PrimaryButton';
import { useAppData } from '../../../context/AppDataContext';
import colors from '../../../theme/colors';

const fields = [
  { key: 'name', label: 'Nom complet', icon: 'person-outline', placeholder: 'Votre nom complet' },
  { key: 'email', label: 'Email', icon: 'mail-outline', placeholder: 'votre@email.com', keyboardType: 'email-address' },
  { key: 'phone', label: 'Téléphone', icon: 'call-outline', placeholder: '+212 6 12 34 56 78', keyboardType: 'phone-pad' },
];

export default function ProfileSettingsScreen({ onBack }) {
  const { profile, updateProfile, notificationsEnabled, setNotificationsEnabled } = useAppData();
  const [draft, setDraft] = useState(profile);

  useEffect(() => setDraft(profile), [profile]);

  const updateField = (key, value) => setDraft((current) => ({ ...current, [key]: value }));
  const saveChanges = () => {
    const emailIsValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft.email.trim());
    if (!draft.name.trim() || !draft.email.trim()) {
      Alert.alert('Informations manquantes', 'Le nom et l’adresse e-mail sont obligatoires.');
      return;
    }
    if (!emailIsValid) {
      Alert.alert('Adresse e-mail invalide', 'Veuillez saisir une adresse e-mail valide.');
      return;
    }
    updateProfile(draft);
    Alert.alert('Profil mis à jour', 'Vos modifications ont été enregistrées.', [{ text: 'OK', onPress: onBack }]);
  };

  return (
    <ScreenScrollView contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <TouchableOpacity onPress={onBack} style={styles.backButton} accessibilityLabel="Retour">
          <Ionicons name="chevron-back" size={23} color={colors.navy} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Paramètres et profil</Text>
        <View style={styles.headerSpacer} />
      </View>

      <Text style={styles.sectionTitle}>Informations personnelles</Text>
      {fields.map((field) => (
        <View key={field.key} style={styles.fieldCard}>
          <Ionicons name={field.icon} size={19} color={colors.navy} style={styles.fieldIcon} />
          <View style={styles.fieldContent}>
            <Text style={styles.fieldLabel}>{field.label}</Text>
            <TextInput
              value={draft[field.key] || ''}
              onChangeText={(value) => updateField(field.key, value)}
              placeholder={field.placeholder}
              placeholderTextColor="#9AA8B6"
              keyboardType={field.keyboardType || 'default'}
              autoCapitalize={field.key === 'email' ? 'none' : 'words'}
              style={styles.input}
              selectionColor={colors.primary}
            />
          </View>
        </View>
      ))}

      <Text style={[styles.sectionTitle, styles.preferencesHeading]}>Préférences</Text>
      <TouchableOpacity style={styles.preferenceRow} onPress={() => Alert.alert('Langue', 'La langue sélectionnée est le français.') }>
        <Ionicons name="globe-outline" size={20} color={colors.navy} />
        <Text style={styles.preferenceLabel}>Langue</Text>
        <Text style={styles.preferenceValue}>Français</Text>
        <Ionicons name="chevron-forward" size={18} color="#7B8DA0" />
      </TouchableOpacity>
      <View style={styles.notificationRow}>
        <Ionicons name="notifications-outline" size={20} color={colors.navy} />
        <View style={styles.notificationCopy}>
          <Text style={styles.preferenceLabel}>Notifications</Text>
          <Text style={styles.notificationDescription}>Recevoir les nouveaux messages et demandes de visite</Text>
        </View>
        <Switch
          value={notificationsEnabled}
          onValueChange={setNotificationsEnabled}
          trackColor={{ false: '#D9E1E5', true: '#8ED8BE' }}
          thumbColor={notificationsEnabled ? colors.primary : '#FFFFFF'}
          ios_backgroundColor="#D9E1E5"
        />
      </View>

      <PrimaryButton title="Enregistrer les modifications" onPress={saveChanges} style={styles.saveButton} />
    </ScreenScrollView>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 17, paddingTop: 10, paddingBottom: 30 },
  header: { height: 42, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 23 },
  backButton: { width: 32, height: 38, alignItems: 'flex-start', justifyContent: 'center' },
  headerTitle: { color: colors.navy, fontSize: 15, fontWeight: '800' },
  headerSpacer: { width: 32 },
  sectionTitle: { color: colors.navy, fontSize: 13, fontWeight: '900', marginBottom: 13 },
  fieldCard: { minHeight: 52, borderWidth: 1, borderColor: '#E9EEF1', borderRadius: 11, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 13, marginBottom: 9, backgroundColor: colors.white },
  fieldIcon: { width: 28 },
  fieldContent: { flex: 1 },
  fieldLabel: { color: '#708297', fontSize: 9.5, marginBottom: 2 },
  input: { color: colors.navy, fontSize: 12, padding: 0, minHeight: 20 },
  preferencesHeading: { marginTop: 18, marginBottom: 10 },
  preferenceRow: { minHeight: 50, paddingHorizontal: 13, flexDirection: 'row', alignItems: 'center', gap: 11, borderWidth: 1, borderColor: '#E9EEF1', borderRadius: 11, backgroundColor: colors.white },
  preferenceLabel: { flex: 1, color: colors.navy, fontSize: 12, fontWeight: '600' },
  preferenceValue: { color: colors.navy, fontSize: 11 },
  notificationRow: { minHeight: 76, paddingHorizontal: 13, flexDirection: 'row', alignItems: 'center', gap: 11, borderWidth: 1, borderColor: '#E9EEF1', borderRadius: 11, backgroundColor: colors.white, marginTop: 9 },
  notificationCopy: { flex: 1 },
  notificationDescription: { color: '#718398', fontSize: 9.5, lineHeight: 14, marginTop: 3, paddingRight: 5 },
  saveButton: { marginTop: 27, minHeight: 41, borderRadius: 9 },
});
