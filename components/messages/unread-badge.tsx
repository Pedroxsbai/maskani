import { Text } from '@/components/ui/text';
import * as React from 'react';
import Animated, {
  Keyframe,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

// Never from scale 0: the badge pops from 60 % with a light overshoot.
const POP_IN = new Keyframe({
  0: { opacity: 0, transform: [{ scale: 0.6 }] },
  60: { opacity: 1, transform: [{ scale: 1.12 }] },
  100: { opacity: 1, transform: [{ scale: 1 }] },
}).duration(260);
const FADE_OUT = new Keyframe({
  0: { opacity: 1, transform: [{ scale: 1 }] },
  100: { opacity: 0, transform: [{ scale: 0.6 }] },
}).duration(180);

/** Green counter ("3", "99+"), or a plain dot when the user marked the chat as unread. */
function UnreadBadge({ count, dotOnly = false }: { count: number; dotOnly?: boolean }) {
  const reduced = useReducedMotion();
  const pulse = useSharedValue(1);
  const previous = React.useRef(count);

  // A new message on a visible badge: short pulse instead of replaying the entrance.
  React.useEffect(() => {
    if (!reduced && count > previous.current && previous.current > 0) {
      pulse.set(withSequence(withTiming(1.18, { duration: 110 }), withSpring(1, { duration: 260, dampingRatio: 0.6 })));
    }
    previous.current = count;
  }, [count, pulse, reduced]);

  const style = useAnimatedStyle(() => ({ transform: [{ scale: pulse.get() }] }));
  const label = count > 99 ? '99+' : String(count);

  return (
    <Animated.View
      entering={reduced ? undefined : POP_IN}
      exiting={reduced ? undefined : FADE_OUT}
      accessibilityLabel={dotOnly ? 'Marquée comme non lue' : `${count} message${count > 1 ? 's' : ''} non lu${count > 1 ? 's' : ''}`}
      style={[style, dotOnly ? { width: 12, height: 12 } : { minWidth: 22, height: 22, paddingHorizontal: 6 }]}
      className="items-center justify-center rounded-full bg-primary">
      {!dotOnly && <Text className="text-[11px] font-bold text-primary-foreground">{label}</Text>}
    </Animated.View>
  );
}

export { UnreadBadge };
