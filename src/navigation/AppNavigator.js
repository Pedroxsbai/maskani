import React, { useState } from 'react';
import { SafeAreaView, StyleSheet, View } from 'react-native';
import FavoritesScreen from '../features/favorites/screens/FavoritesScreen';
import ProfileScreen from '../features/profile/screens/ProfileScreen';
import ProfileSettingsScreen from '../features/profile/screens/ProfileSettingsScreen';
import ModerationScreen from '../features/moderation/screens/ModerationScreen';
import UsersScreen from '../features/moderation/screens/UsersScreen';
import PlaceholderScreen from './PlaceholderScreen';
import BottomTabBar from './BottomTabBar';
import colors from '../theme/colors';

export default function AppNavigator() {
  const [activeTab, setActiveTab] = useState('Favoris');
  const [profilePage, setProfilePage] = useState('overview');
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminPage, setAdminPage] = useState('moderation');

  const selectTab = (tab) => {
    setActiveTab(tab);
    if (tab !== 'Profil') setProfilePage('overview');
  };

  const openAdmin = () => {
    setIsAdmin(true);
    setAdminPage('moderation');
  };

  const exitAdmin = () => {
    setIsAdmin(false);
    setAdminPage('moderation');
    setActiveTab('Profil');
    setProfilePage('overview');
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      {isAdmin ? (
        <View style={styles.screen}>
          {adminPage === 'users'
            ? <UsersScreen onBack={() => setAdminPage('moderation')} onExitAdmin={exitAdmin} />
            : <ModerationScreen onOpenUsers={() => setAdminPage('users')} onExitAdmin={exitAdmin} />}
        </View>
      ) : (
        <View style={styles.screen}>
          <View style={styles.page}>
            {activeTab === 'Favoris' && <FavoritesScreen onExplore={() => selectTab('Explorer')} />}
            {activeTab === 'Profil' && (profilePage === 'settings'
              ? <ProfileSettingsScreen onBack={() => setProfilePage('overview')} />
              : <ProfileScreen onOpenSettings={() => setProfilePage('settings')} />)}
            {['Explorer', 'Messages', 'Visites'].includes(activeTab) && <PlaceholderScreen section={activeTab} />}
          </View>
          {!(activeTab === 'Profil' && profilePage === 'settings') && (
            <BottomTabBar
              activeTab={activeTab}
              onSelect={selectTab}
              onProfileLongPress={openAdmin}
            />
          )}
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.white },
  screen: { flex: 1, backgroundColor: colors.white },
  page: { flex: 1 },
});
