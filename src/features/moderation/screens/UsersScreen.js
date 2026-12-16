import React, { useMemo, useState } from 'react';
import { Alert, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import ScreenScrollView from '../../../components/ScreenScrollView';
import AdminHeader from '../components/AdminHeader';
import UserListItem from '../components/UserListItem';
import UserDetailPanel from '../components/UserDetailPanel';
import { useAppData } from '../../../context/AppDataContext';
import colors from '../../../theme/colors';

export default function UsersScreen({ onBack, onExitAdmin }) {
  const { users, updateUserStatus } = useAppData();
  const [search, setSearch] = useState('');
  const [selectedUserId, setSelectedUserId] = useState(3);
  const selectedUser = users.find((user) => user.id === selectedUserId);
  const visibleUsers = useMemo(() => users.filter((user) => `${user.name} ${user.email}`.toLowerCase().includes(search.toLowerCase())), [users, search]);

  const suspendUser = (userId, reason) => {
    if (!reason.trim()) {
      Alert.alert('Raison obligatoire', 'Veuillez indiquer la raison de la suspension.');
      return;
    }
    Alert.alert('Suspendre le compte ?', 'L’utilisateur ne pourra plus accéder à son compte une fois cette règle reliée au serveur.', [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Suspendre', style: 'destructive', onPress: () => updateUserStatus(userId, 'Suspendu', reason.trim()) },
    ]);
  };

  const restoreUser = (userId) => {
    Alert.alert('Rétablir le compte ?', 'Le statut de cet utilisateur redeviendra Actif.', [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Rétablir', onPress: () => updateUserStatus(userId, 'Actif', '') },
    ]);
  };

  return (
    <View style={styles.container}>
      <AdminHeader onToggleUsers={onBack} onExitAdmin={onExitAdmin} isUsers />
      <ScreenScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>Utilisateurs</Text>
        <View style={styles.searchBox}>
          <Ionicons name="search-outline" size={17} color="#657B91" />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Rechercher par nom ou email..."
            placeholderTextColor="#8293A5"
            style={styles.searchInput}
            autoCapitalize="none"
          />
          {search.length > 0 && <Ionicons name="close-circle" size={16} color="#8A9AAA" onPress={() => setSearch('')} />}
        </View>

        <View style={styles.userList}>
          {visibleUsers.map((user) => (
            <UserListItem key={user.id} user={user} selected={user.id === selectedUserId} onPress={() => setSelectedUserId(user.id)} />
          ))}
          {visibleUsers.length === 0 && <Text style={styles.empty}>Aucun utilisateur trouvé.</Text>}
        </View>

        {selectedUser && visibleUsers.some((user) => user.id === selectedUser.id) && (
          <UserDetailPanel
            user={selectedUser}
            onRestore={restoreUser}
            onSuspend={suspendUser}
          />
        )}
      </ScreenScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.white },
  content: { paddingTop: 5, paddingHorizontal: 13, paddingBottom: 18 },
  title: { color: colors.navy, fontSize: 17, fontWeight: '900', marginBottom: 9 },
  searchBox: { minHeight: 35, borderRadius: 9, backgroundColor: '#F0F3F5', flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 10, marginBottom: 8 },
  searchInput: { flex: 1, color: colors.navy, paddingVertical: 7, fontSize: 10.5 },
  userList: { borderRadius: 9, overflow: 'hidden', borderWidth: 1, borderColor: '#EDF1F3' },
  empty: { textAlign: 'center', color: colors.muted, fontSize: 11, padding: 20 },
});
