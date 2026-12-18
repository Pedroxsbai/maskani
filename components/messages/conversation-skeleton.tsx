import * as React from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

/** Placeholders with the exact sizes of the real contacts (64 px) and rows (54 px avatar). */
function ConversationSkeleton({ rows = 7 }: { rows?: number }) {
  const reduced = useReducedMotion();
  const sweep = useSharedValue(0);
  const [width, setWidth] = React.useState(0);

  React.useEffect(() => {
    sweep.set(withRepeat(withTiming(1, { duration: reduced ? 1600 : 1200, easing: Easing.linear }), -1, false));
  }, [reduced, sweep]);

  const shimmer = useAnimatedStyle(() =>
    reduced
      ? { opacity: 0.3 + 0.4 * Math.sin(sweep.get() * Math.PI), transform: [{ translateX: 0 }] }
      : { opacity: 1, transform: [{ translateX: -width * 0.6 + sweep.get() * width * 1.6 }] }
  );

  return (
    <View onLayout={(event: LayoutChangeEvent) => setWidth(event.nativeEvent.layout.width)} accessibilityLabel="Chargement des conversations">
      <View className="mb-3 mt-1 flex-row justify-between px-5">
        <View className="h-4 w-32 rounded-full bg-muted" />
        <View className="h-4 w-20 rounded-full bg-muted" />
      </View>
      <View className="flex-row gap-4 px-5 pb-5">
        {Array.from({ length: 5 }, (_, index) => (
          <View key={index} className="items-center gap-2">
            <View className="h-16 w-16 rounded-full bg-muted" />
            <View className="h-3 w-12 rounded-full bg-muted" />
          </View>
        ))}
      </View>
      {Array.from({ length: rows }, (_, index) => (
        <View key={index} className="flex-row items-center gap-3.5 px-5 py-3">
          <View className="h-[54px] w-[54px] rounded-full bg-muted" />
          <View className="flex-1 gap-2">
            <View className="flex-row justify-between">
              <View className="h-3.5 w-2/5 rounded-full bg-muted" />
              <View className="h-3 w-10 rounded-full bg-muted" />
            </View>
            <View className="h-3 w-1/2 rounded-full bg-muted" />
            <View className="h-3 w-4/5 rounded-full bg-muted" />
          </View>
        </View>
      ))}
      {width > 0 && (
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { width: width * 0.6 }, shimmer]}>
          <Svg width="100%" height="100%">
            <Defs>
              <LinearGradient id="messages-shimmer" x1="0" y1="0" x2="1" y2="0">
                <Stop offset="0" stopColor="#ffffff" stopOpacity="0" />
                <Stop offset="0.5" stopColor="#ffffff" stopOpacity="0.14" />
                <Stop offset="1" stopColor="#ffffff" stopOpacity="0" />
              </LinearGradient>
            </Defs>
            <Rect width="100%" height="100%" fill="url(#messages-shimmer)" />
          </Svg>
        </Animated.View>
      )}
    </View>
  );
}

export { ConversationSkeleton };
