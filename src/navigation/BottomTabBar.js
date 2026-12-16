import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import colors from '../theme/colors';

const tabs = [
  { key: 'Explorer', label: 'Explorer', icon: 'search-outline', activeIcon: 'search' },
  { key: 'Favoris', label: 'Favoris', icon: 'heart-outline', activeIcon: 'heart' },
  { key: 'Messages', label: 'Messages', icon: 'chatbubble-ellipses-outline', activeIcon: 'chatbubble-ellipses' },
  { key: 'Visites', label: 'Visites', icon: 'calendar-outline', activeIcon: 'calendar' },
  { key: 'Profil', label: 'Profil', icon: 'person-outline', activeIcon: 'person' },
];

export default function BottomTabBar({ activeTab, onSelect, onProfileLongPress }) {
  return (
    <View style={styles.container}>
      {tabs.map((tab) => {
        const isActive = activeTab === tab.key;
        return (
          <TouchableOpacity
            key={tab.key}
            style={styles.tab}
            activeOpacity={0.75}
            onPress={() => onSelect(tab.key)}
            onLongPress={tab.key === 'Profil' ? onProfileLongPress : undefined}
            delayLongPress={550}
            accessibilityRole="button"
            accessibilityLabel={tab.label}
          >
            <View style={styles.iconWrap}>
              <Ionicons name={isActive ? tab.activeIcon : tab.icon} size={21} color={isActive ? colors.primary : '#52677F'} />
            </View>
            <Text style={[styles.label, isActive && styles.activeLabel]}>{tab.label}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { height: 63, paddingHorizontal: 7, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', borderTopWidth: 1, borderTopColor: '#EEF1F3', backgroundColor: colors.white },
  tab: { flex: 1, height: 58, alignItems: 'center', justifyContent: 'center', gap: 2 },
  iconWrap: { width: 26, height: 25, alignItems: 'center', justifyContent: 'center' },
  label: { fontSize: 9.5, color: '#52677F', fontWeight: '500' },
  activeLabel: { color: colors.primary, fontWeight: '800' },
});
