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

/** Placeholder cards with a light sweeping across, while results load. */
function ListingSkeleton({ count = 3 }: { count?: number }) {
  const reduced = useReducedMotion();
  const sweep = useSharedValue(0);
  const [width, setWidth] = React.useState(0);

  React.useEffect(() => {
    sweep.set(
      withRepeat(
        withTiming(1, { duration: reduced ? 1600 : 1100, easing: Easing.linear }),
        -1,
        false
      )
    );
  }, [reduced, sweep]);

  const shimmerStyle = useAnimatedStyle(() =>
    reduced
      ? { opacity: 0.35 + 0.35 * Math.sin(sweep.get() * Math.PI), transform: [{ translateX: 0 }] }
      : { opacity: 1, transform: [{ translateX: -width + sweep.get() * width * 2 }] }
  );

  function onLayout(event: LayoutChangeEvent) {
    setWidth(event.nativeEvent.layout.width);
  }

  return (
    <View className="gap-5" onLayout={onLayout} accessibilityLabel="Chargement des logements">
      {Array.from({ length: count }, (_, index) => (
        <View key={index} className="overflow-hidden rounded-3xl border border-border bg-card">
          <View className="h-[210px] bg-muted" />
          <View className="gap-2 p-4">
            <View className="h-4 w-3/4 rounded-full bg-muted" />
            <View className="h-3 w-1/2 rounded-full bg-muted" />
            <View className="h-3 w-2/5 rounded-full bg-muted" />
            <View className="mt-1 h-5 w-1/3 rounded-full bg-muted" />
          </View>
          {width > 0 && (
            <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { width: width * 0.6 }, shimmerStyle]}>
              <Svg width="100%" height="100%">
                <Defs>
                  <LinearGradient id={`shimmer-${index}`} x1="0" y1="0" x2="1" y2="0">
                    <Stop offset="0" stopColor="#ffffff" stopOpacity="0" />
                    <Stop offset="0.5" stopColor="#ffffff" stopOpacity="0.12" />
                    <Stop offset="1" stopColor="#ffffff" stopOpacity="0" />
                  </LinearGradient>
                </Defs>
                <Rect width="100%" height="100%" fill={`url(#shimmer-${index})`} />
              </Svg>
            </Animated.View>
          )}
        </View>
      ))}
    </View>
  );
}

export { ListingSkeleton };
