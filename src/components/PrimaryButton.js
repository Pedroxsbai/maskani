import React from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity } from 'react-native';
import colors from '../theme/colors';

export default function PrimaryButton({ title, onPress, variant = 'primary', icon, compact = false, disabled = false, loading = false, style }) {
  const buttonStyle = [
    styles.button,
    compact && styles.compact,
    variant === 'soft' && styles.soft,
    variant === 'outline' && styles.outline,
    variant === 'danger' && styles.danger,
    variant === 'dangerOutline' && styles.dangerOutline,
    disabled && styles.disabled,
    style,
  ];
  const textStyle = [
    styles.label,
    variant === 'soft' && styles.softLabel,
    variant === 'outline' && styles.outlineLabel,
    variant === 'dangerOutline' && styles.dangerOutlineLabel,
  ];

  return (
    <TouchableOpacity accessibilityRole="button" activeOpacity={0.82} disabled={disabled || loading} onPress={onPress} style={buttonStyle}>
      {loading ? <ActivityIndicator color={variant.includes('Outline') || variant === 'soft' ? colors.primary : colors.white} /> : <>
        {icon}
        <Text style={textStyle}>{title}</Text>
      </>}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  button: { minHeight: 46, borderRadius: 10, paddingHorizontal: 15, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: colors.primary },
  compact: { minHeight: 32, borderRadius: 7, paddingHorizontal: 10 },
  soft: { backgroundColor: colors.primaryLight },
  outline: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.primary },
  danger: { backgroundColor: colors.danger },
  dangerOutline: { backgroundColor: colors.white, borderColor: '#F4A6AA', borderWidth: 1 },
  disabled: { opacity: 0.45 },
  label: { color: colors.white, fontSize: 13, fontWeight: '800' },
  softLabel: { color: colors.primary },
  outlineLabel: { color: colors.primary },
  dangerOutlineLabel: { color: colors.danger },
});
