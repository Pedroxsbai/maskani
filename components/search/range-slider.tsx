import { Text } from '@/components/ui/text';
import { useThemeColors } from '@/hooks/use-theme-colors';
import * as Haptics from 'expo-haptics';
import * as React from 'react';
import { View, type LayoutChangeEvent } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedReaction, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

type RangeSliderProps = {
  min: number;
  max: number;
  step: number;
  low: number;
  high: number;
  /** Called when a thumb is released. */
  onChange: (low: number, high: number) => void;
  formatValue: (value: number, isMax: boolean) => string;
};

const THUMB = 28;
const SETTLE = { duration: 250, dampingRatio: 1 };

/** Two-thumb slider for the monthly budget. Dragging runs on the UI thread. */
function RangeSlider({ min, max, step, low, high, onChange, formatValue }: RangeSliderProps) {
  const colors = useThemeColors();
  const width = useSharedValue(0);
  const lowX = useSharedValue(0);
  const highX = useSharedValue(0);
  const startX = useSharedValue(0);
  const [labels, setLabels] = React.useState({ low, high });

  const toX = React.useCallback((value: number, w: number) => ((value - min) / (max - min)) * w, [min, max]);

  // Follow values set from outside (reset, reopening the panel).
  React.useEffect(() => {
    const w = width.get();
    if (w > 0) {
      lowX.set(withSpring(toX(low, w), SETTLE));
      highX.set(withSpring(toX(high, w), SETTLE));
    }
    setLabels({ low, high });
  }, [low, high, toX, width, lowX, highX]);

  function onLayout(event: LayoutChangeEvent) {
    const w = event.nativeEvent.layout.width - THUMB;
    width.set(w);
    lowX.set(toX(low, w));
    highX.set(toX(high, w));
  }

  const toValue = (x: number, w: number) => {
    'worklet';
    if (w <= 0) return min;
    return Math.round((min + (x / w) * (max - min)) / step) * step;
  };

  // Labels update only when the rounded value changes, not on every frame.
  useAnimatedReaction(
    () => [toValue(lowX.get(), width.get()), toValue(highX.get(), width.get())],
    (current, previous) => {
      if (!previous || current[0] !== previous[0] || current[1] !== previous[1]) {
        scheduleOnRN(setLabels, { low: current[0], high: current[1] });
      }
    }
  );

  const commit = () => {
    'worklet';
    scheduleOnRN(onChange, toValue(lowX.get(), width.get()), toValue(highX.get(), width.get()));
    scheduleOnRN(Haptics.selectionAsync);
  };

  const lowGesture = Gesture.Pan()
    .hitSlop(12)
    .onBegin(() => startX.set(lowX.get()))
    .onUpdate((event) => lowX.set(Math.min(Math.max(0, startX.get() + event.translationX), highX.get())))
    .onEnd(commit);

  const highGesture = Gesture.Pan()
    .hitSlop(12)
    .onBegin(() => startX.set(highX.get()))
    .onUpdate((event) => highX.set(Math.max(Math.min(width.get(), startX.get() + event.translationX), lowX.get())))
    .onEnd(commit);

  const lowStyle = useAnimatedStyle(() => ({ transform: [{ translateX: lowX.get() }] }));
  const highStyle = useAnimatedStyle(() => ({ transform: [{ translateX: highX.get() }] }));
  const fillStyle = useAnimatedStyle(() => ({
    left: lowX.get() + THUMB / 2,
    width: Math.max(0, highX.get() - lowX.get()),
  }));

  const thumbStyle = {
    position: 'absolute' as const,
    width: THUMB,
    height: THUMB,
    borderRadius: THUMB / 2,
    backgroundColor: colors.card,
    borderWidth: 2,
    borderColor: colors.primary,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  };

  return (
    <View className="gap-3">
      <View className="flex-row justify-between">
        <View className="rounded-xl border border-border bg-card px-3 py-2">
          <Text className="text-xs text-muted-foreground">Minimum</Text>
          <Text className="text-sm font-semibold text-foreground">{formatValue(labels.low, false)}</Text>
        </View>
        <View className="items-end rounded-xl border border-border bg-card px-3 py-2">
          <Text className="text-xs text-muted-foreground">Maximum</Text>
          <Text className="text-sm font-semibold text-foreground">{formatValue(labels.high, true)}</Text>
        </View>
      </View>
      <View style={{ height: THUMB }} onLayout={onLayout} accessibilityLabel="Budget mensuel">
        <View
          style={{ position: 'absolute', left: THUMB / 2, right: THUMB / 2, top: THUMB / 2 - 2, height: 4, borderRadius: 2 }}
          className="bg-muted"
        />
        {/* Absolute and childless: animating its width does not re-lay out anything else. */}
        <Animated.View
          style={[{ position: 'absolute', top: THUMB / 2 - 2, height: 4, borderRadius: 2, backgroundColor: colors.primary }, fillStyle]}
        />
        <GestureDetector gesture={lowGesture}>
          <Animated.View style={[thumbStyle, lowStyle]} accessibilityLabel="Budget minimum" />
        </GestureDetector>
        <GestureDetector gesture={highGesture}>
          <Animated.View style={[thumbStyle, highStyle]} accessibilityLabel="Budget maximum" />
        </GestureDetector>
      </View>
    </View>
  );
}

export { RangeSlider };
