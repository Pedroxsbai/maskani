import { Text } from '@/components/ui/text';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { STATUS_LABELS } from '@/lib/visits';
import type { VisitStatus } from '@/types/visit';
import * as Haptics from 'expo-haptics';
import * as React from 'react';
import { Pressable, ScrollView } from 'react-native';
import Animated, { interpolateColor, useAnimatedStyle, useDerivedValue, useReducedMotion, withTiming } from 'react-native-reanimated';

type StatusFilter = 'all' | VisitStatus;

const ORDER: StatusFilter[] = ['all', 'pending', 'confirmed', 'reschedule_requested', 'completed', 'cancelled', 'rejected', 'no_show'];

function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  const colors = useThemeColors();
  const reduced = useReducedMotion();
  const progress = useDerivedValue(() => (reduced ? (selected ? 1 : 0) : withTiming(selected ? 1 : 0, { duration: 200 })), [selected, reduced]);
  const style = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(progress.get(), [0, 1], [colors.muted, colors.primary]),
  }));
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ selected }}>
      <Animated.View style={style} className="rounded-full px-4 py-2.5">
        <Text className={`text-[13px] font-semibold ${selected ? 'text-primary-foreground' : 'text-foreground'}`}>{label}</Text>
      </Animated.View>
    </Pressable>
  );
}

/** Status capsules with real counts. Empty statuses are hidden (except "Toutes" and the active one). */
function VisitFilters({ value, counts, onChange }: { value: StatusFilter; counts: Record<StatusFilter, number>; onChange: (value: StatusFilter) => void }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 20, gap: 8 }} className="pb-4">
      {ORDER.filter((key) => key === 'all' || key === value || counts[key] > 0).map((key) => (
        <Chip
          key={key}
          label={`${key === 'all' ? 'Toutes' : STATUS_LABELS[key]} (${counts[key]})`}
          selected={key === value}
          onPress={() => {
            Haptics.selectionAsync().catch(() => {});
            onChange(key);
          }}
        />
      ))}
    </ScrollView>
  );
}

export { VisitFilters };
export type { StatusFilter };
