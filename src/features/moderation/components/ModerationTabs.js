import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import colors from '../../../theme/colors';

export default function ModerationTabs({ activeTab, onChange, listingsCount, reportsCount }) {
  const tabs = [
    { key: 'Annonces', label: `Annonces (${listingsCount})` },
    { key: 'Signalements', label: `Signalements (${reportsCount})` },
  ];
  return (
    <View style={styles.container}>
      {tabs.map((tab) => {
        const selected = activeTab === tab.key;
        return (
          <TouchableOpacity key={tab.key} style={styles.tab} onPress={() => onChange(tab.key)} activeOpacity={0.8}>
            <Text style={[styles.label, selected && styles.selectedLabel]}>{tab.label}</Text>
            <View style={[styles.indicator, selected && styles.selectedIndicator]} />
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { height: 42, flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: '#E9EEF1', paddingHorizontal: 14 },
  tab: { flex: 1, justifyContent: 'space-between', alignItems: 'center', paddingTop: 9 },
  label: { color: '#435A72', fontSize: 11, fontWeight: '600' },
  selectedLabel: { color: colors.primary, fontWeight: '800' },
  indicator: { height: 2, width: '100%', backgroundColor: 'transparent', borderTopLeftRadius: 2, borderTopRightRadius: 2 },
  selectedIndicator: { backgroundColor: colors.primary },
});
