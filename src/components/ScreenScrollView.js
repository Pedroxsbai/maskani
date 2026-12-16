import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import colors from '../theme/colors';

export default function ScreenScrollView({ children, contentContainerStyle, style }) {
  return (
    <ScrollView
      style={[styles.scroll, style]}
      contentContainerStyle={[styles.content, contentContainerStyle]}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    >
      {children}
    </ScrollView>
  );
}

export function Divider({ style }) {
  return <View style={[styles.divider, style]} />;
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: colors.white },
  content: { paddingHorizontal: 17, paddingTop: 16, paddingBottom: 24 },
  divider: { height: 1, backgroundColor: colors.border },
});
