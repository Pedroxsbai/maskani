import { Text } from '@/components/ui/text';
import * as Haptics from 'expo-haptics';
import { Star } from 'lucide-react-native';
import * as React from 'react';
import { Pressable, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';

const GOLD = '#F5B301';

function StarButton({ filled, index, onPress }: { filled: boolean; index: number; onPress: () => void }) {
  const reduced = useReducedMotion();
  const scale = useSharedValue(1);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  return (
    <Pressable
      hitSlop={4}
      onPress={() => {
        if (!reduced) scale.set(withSequence(withTiming(1.3, { duration: 110 }), withSpring(1, { duration: 280, dampingRatio: 0.5 })));
        onPress();
      }}
      accessibilityRole="button"
      accessibilityLabel={`${index} étoile${index > 1 ? 's' : ''}`}>
      <Animated.View style={style}>
        <Star size={24} color={filled ? GOLD : '#94A3B8'} fill={filled ? GOLD : 'transparent'} strokeWidth={1.8} />
      </Animated.View>
    </Pressable>
  );
}

/** 1–5 stars; tapping the current value again clears it ("not rated", never 0). */
function RatingStars({ label, value, onChange }: { label: string; value: number | undefined; onChange: (value: number | undefined) => void }) {
  return (
    <View className="flex-row items-center justify-between py-1.5" accessibilityLabel={`${label} : ${value ? `${value} sur 5` : 'non noté'}`}>
      <Text className="flex-1 text-sm text-foreground">{label}</Text>
      <View className="flex-row gap-1">
        {[1, 2, 3, 4, 5].map((index) => (
          <StarButton
            key={index}
            index={index}
            filled={(value ?? 0) >= index}
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              onChange(value === index ? undefined : index);
            }}
          />
        ))}
      </View>
    </View>
  );
}

export { RatingStars };
