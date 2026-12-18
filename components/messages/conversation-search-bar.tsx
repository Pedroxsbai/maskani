import { PressableScale } from '@/components/messages/pressable-scale';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { Search, SlidersHorizontal, X } from 'lucide-react-native';
import * as React from 'react';
import { Pressable, TextInput, View } from 'react-native';
import Animated, {
  FadeIn,
  interpolateColor,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

type ConversationSearchBarProps = {
  value: string;
  onChangeText: (text: string) => void;
  onFiltersPress: () => void;
  filtersActive: boolean;
};

function ConversationSearchBar({ value, onChangeText, onFiltersPress, filtersActive }: ConversationSearchBarProps) {
  const colors = useThemeColors();
  const reduced = useReducedMotion();
  const focus = useSharedValue(0);

  // Focus: the capsule gets a thin green outline (colour only, no layout change).
  const capsuleStyle = useAnimatedStyle(() => ({
    borderColor: interpolateColor(focus.get(), [0, 1], ['transparent', colors.primary]),
  }));

  return (
    <Animated.View entering={reduced ? undefined : FadeIn.duration(260).delay(60)} className="flex-row items-center gap-2.5 px-5 pb-5">
      <Animated.View style={[{ borderWidth: 1.5 }, capsuleStyle]} className="h-12 flex-1 flex-row items-center gap-2.5 rounded-full bg-muted pl-4 pr-2">
        <Search size={18} color={colors.mutedForeground} />
        <TextInput
          value={value}
          onChangeText={onChangeText}
          onFocus={() => focus.set(withTiming(1, { duration: 180 }))}
          onBlur={() => focus.set(withTiming(0, { duration: 180 }))}
          placeholder="Rechercher une conversation..."
          placeholderTextColor={colors.mutedForeground}
          returnKeyType="search"
          autoCorrect={false}
          className="h-full flex-1 text-[15px] text-foreground"
          accessibilityLabel="Rechercher une conversation"
        />
        {value.length > 0 && (
          <Pressable
            onPress={() => onChangeText('')}
            hitSlop={10}
            accessibilityLabel="Effacer la recherche"
            className="h-7 w-7 items-center justify-center rounded-full bg-muted-foreground/20">
            <X size={14} color={colors.foreground} />
          </Pressable>
        )}
      </Animated.View>
      <PressableScale
        onPress={onFiltersPress}
        accessibilityRole="button"
        accessibilityLabel={filtersActive ? 'Filtres (actifs)' : 'Filtres'}
        className={`h-12 w-12 items-center justify-center rounded-full ${filtersActive ? 'bg-primary' : 'bg-muted'}`}>
        <SlidersHorizontal size={19} color={filtersActive ? colors.primaryForeground : colors.foreground} />
      </PressableScale>
    </Animated.View>
  );
}

export { ConversationSearchBar };
