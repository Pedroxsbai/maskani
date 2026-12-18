import { useFavourites } from '@/providers/favourites-provider';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { Heart } from 'lucide-react-native';
import * as React from 'react';
import { Alert, Pressable } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

const HEART_COLOR = '#F43F5E';

type FavouriteButtonProps = {
  listingId: string;
  /** "overlay": white round button on top of a photo. "plain": icon only. */
  variant?: 'overlay' | 'plain';
  size?: number;
};

/** Heart that pops when a listing is saved. Optimistic, with a light haptic tick. */
function FavouriteButton({ listingId, variant = 'overlay', size = 20 }: FavouriteButtonProps) {
  const { isFavourite, toggle, canUseFavourites } = useFavourites();
  const active = isFavourite(listingId);
  const reduced = useReducedMotion();
  const scale = useSharedValue(1);

  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));

  async function onPress() {
    if (!canUseFavourites) {
      Alert.alert('Favoris', 'Connectez-vous pour enregistrer des logements.', [
        { text: 'Annuler', style: 'cancel' },
        { text: 'Se connecter', onPress: () => router.push('/sign-in') },
      ]);
      return;
    }
    if (!reduced) {
      scale.set(
        active
          ? withSequence(withTiming(0.8, { duration: 90 }), withSpring(1, { duration: 300, dampingRatio: 0.8 }))
          : withSequence(
              withTiming(1.3, { duration: 120, easing: Easing.bezier(0.23, 1, 0.32, 1) }),
              withSpring(1, { duration: 400, dampingRatio: 0.5 })
            )
      );
    }
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    const result = await toggle(listingId);
    if (!result.ok) Alert.alert('Favoris', result.message);
  }

  return (
    <Pressable
      onPress={onPress}
      hitSlop={10}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      accessibilityLabel={active ? 'Retirer des favoris' : 'Ajouter aux favoris'}
      className={
        variant === 'overlay'
          ? 'h-9 w-9 items-center justify-center rounded-full bg-black/35 active:opacity-80'
          : 'items-center justify-center'
      }>
      <Animated.View style={style}>
        <Heart
          size={size}
          color={active ? HEART_COLOR : variant === 'overlay' ? '#FFFFFF' : '#94A3B8'}
          fill={active ? HEART_COLOR : 'transparent'}
          strokeWidth={2.2}
        />
      </Animated.View>
    </Pressable>
  );
}

export { FavouriteButton };
