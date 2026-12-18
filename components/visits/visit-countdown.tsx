import { Text } from '@/components/ui/text';
import { countdownLabel } from '@/lib/visit-time';
import * as React from 'react';
import { View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';

/**
 * Live "Dans 2 h 35 min". Only this small component re-renders every 30 s, not the page.
 * onElapsed: called once when the visit time is reached (the next visit then takes its place).
 */
function VisitCountdown({ target, onElapsed }: { target: string; onElapsed?: () => void }) {
  const reduced = useReducedMotion();
  const [label, setLabel] = React.useState(() => countdownLabel(target));
  const pulse = useSharedValue(1);

  React.useEffect(() => {
    setLabel(countdownLabel(target));
    const timer = setInterval(() => {
      setLabel(countdownLabel(target));
      if (new Date(target).getTime() <= Date.now()) {
        clearInterval(timer);
        onElapsed?.();
      }
    }, 30_000);
    return () => clearInterval(timer);
  }, [target, onElapsed]);

  React.useEffect(() => {
    if (reduced) return;
    pulse.set(withRepeat(withTiming(0.35, { duration: 900, easing: Easing.inOut(Easing.quad) }), -1, true));
  }, [pulse, reduced]);
  const dotStyle = useAnimatedStyle(() => ({ opacity: pulse.get() }));

  return (
    <View className="flex-row items-center gap-2" accessibilityLiveRegion="polite">
      <Animated.View style={[{ width: 8, height: 8, borderRadius: 4, backgroundColor: '#FFFFFF' }, dotStyle]} />
      <Text className="text-sm font-semibold text-white">{label}</Text>
    </View>
  );
}

export { VisitCountdown };
