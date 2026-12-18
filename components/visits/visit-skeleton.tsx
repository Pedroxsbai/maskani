import * as React from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

/** Placeholders with the real sizes: week strip, next-visit card and two appointment cards. */
function VisitSkeleton() {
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
    <View onLayout={(event: LayoutChangeEvent) => setWidth(event.nativeEvent.layout.width)} accessibilityLabel="Chargement des visites">
      <View className="flex-row justify-between px-5 pb-5">
        {Array.from({ length: 7 }, (_, index) => (
          <View key={index} className="h-[68px] w-11 rounded-2xl bg-muted" />
        ))}
      </View>
      <View className="mx-5 mb-5 h-40 rounded-[28px] bg-muted" />
      {Array.from({ length: 2 }, (_, index) => (
        <View key={index} className="mx-5 mb-3.5 flex-row gap-3.5 rounded-3xl border border-border/60 p-3.5">
          <View className="h-[84px] w-[84px] rounded-[18px] bg-muted" />
          <View className="flex-1 gap-2 pt-1">
            <View className="h-3.5 w-3/4 rounded-full bg-muted" />
            <View className="h-3 w-1/2 rounded-full bg-muted" />
            <View className="h-3 w-1/3 rounded-full bg-muted" />
            <View className="h-3 w-2/3 rounded-full bg-muted" />
          </View>
        </View>
      ))}
      {width > 0 && (
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { width: width * 0.6 }, shimmer]}>
          <Svg width="100%" height="100%">
            <Defs>
              <LinearGradient id="visits-shimmer" x1="0" y1="0" x2="1" y2="0">
                <Stop offset="0" stopColor="#ffffff" stopOpacity="0" />
                <Stop offset="0.5" stopColor="#ffffff" stopOpacity="0.14" />
                <Stop offset="1" stopColor="#ffffff" stopOpacity="0" />
              </LinearGradient>
            </Defs>
            <Rect width="100%" height="100%" fill="url(#visits-shimmer)" />
          </Svg>
        </Animated.View>
      )}
    </View>
  );
}

export { VisitSkeleton };
