import * as React from 'react';
import { Image, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';

const MARK_SOURCE = require('@/assets/images/maskani-logo.png');
const WORDMARK_SOURCE = require('@/assets/images/maskani-wordmark.png');

const MARK_RATIO = 512 / 448;
const WORDMARK_RATIO = 720 / 117;

// Same white as the native splash (app.json), so the hand-off is seamless.
const BACKGROUND = '#ffffff';
// Brand green, theme primary hsl(165 78% 32%).
const BRAND_GREEN = '#129171';

const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);
const EASE_IN_OUT = Easing.bezier(0.77, 0, 0.175, 1);

// Timeline (ms)
const T = {
  ring1: 0,
  ring2: 220,
  ringDuration: 1200,
  markDelay: 120,
  markDuration: 650,
  sweepDelay: 650,
  sweepDuration: 750,
  wordDelay: 800,
  wordDuration: 700,
  hold: 350,
  exitDuration: 380,
};
const INTRO_END = T.wordDelay + T.wordDuration + T.hold;
const INTRO_END_REDUCED = 900;

type AnimatedSplashProps = {
  /** True once the app is ready to be shown (session loaded, etc.). */
  ready: boolean;
  /** Called once the overlay has fully faded out and can be unmounted. */
  onFinish: () => void;
  /** Called on first layout, the moment to hide the native splash. */
  onLayout?: () => void;
};

function AnimatedSplash({ ready, onFinish, onLayout }: AnimatedSplashProps) {
  const reduced = useReducedMotion();
  const { width: screenWidth } = useWindowDimensions();

  const markWidth = Math.min(screenWidth * 0.46, 220);
  const markHeight = markWidth / MARK_RATIO;
  const wordWidth = Math.min(screenWidth * 0.62, 300);
  const wordHeight = wordWidth / WORDMARK_RATIO;
  const ringSize = markWidth * 1.25;

  const ring1 = useSharedValue(0);
  const ring2 = useSharedValue(0);
  const mark = useSharedValue(0);
  const sweep = useSharedValue(0);
  const word = useSharedValue(0);
  const exit = useSharedValue(0);

  const [introDone, setIntroDone] = React.useState(false);

  React.useEffect(() => {
    if (reduced) {
      mark.set(withTiming(1, { duration: 300 }));
      word.set(withDelay(150, withTiming(1, { duration: 300 })));
    } else {
      const ring = { duration: T.ringDuration, easing: EASE_OUT };
      ring1.set(withDelay(T.ring1, withTiming(1, ring)));
      ring2.set(withDelay(T.ring2, withTiming(1, ring)));
      mark.set(
        withDelay(T.markDelay, withTiming(1, { duration: T.markDuration, easing: EASE_OUT }))
      );
      sweep.set(
        withDelay(T.sweepDelay, withTiming(1, { duration: T.sweepDuration, easing: EASE_IN_OUT }))
      );
      word.set(
        withDelay(T.wordDelay, withTiming(1, { duration: T.wordDuration, easing: EASE_OUT }))
      );
    }

    const timer = setTimeout(() => setIntroDone(true), reduced ? INTRO_END_REDUCED : INTRO_END);
    return () => clearTimeout(timer);
  }, [reduced, ring1, ring2, mark, sweep, word]);

  React.useEffect(() => {
    if (!introDone || !ready) return;
    exit.set(
      withTiming(1, { duration: T.exitDuration, easing: EASE_OUT }, (finished) => {
        if (finished) scheduleOnRN(onFinish);
      })
    );
  }, [introDone, ready, exit, onFinish]);

  const containerStyle = useAnimatedStyle(() => ({
    opacity: 1 - exit.get(),
    transform: [{ scale: reduced ? 1 : 1 + exit.get() * 0.06 }],
  }));

  const markStyle = useAnimatedStyle(() => {
    const p = mark.get();
    return {
      opacity: p,
      transform: [
        { translateY: reduced ? 0 : (1 - p) * 18 },
        { scale: reduced ? 1 : 0.86 + p * 0.14 },
      ],
    };
  });

  const sweepStyle = useAnimatedStyle(() => ({
    opacity: sweep.get() > 0 && sweep.get() < 1 ? 1 : 0,
    transform: [
      { translateX: -markWidth + sweep.get() * markWidth * 2.2 },
      { skewX: '-20deg' },
    ],
  }));

  // Mask reveal from left to right using transforms only:
  // the clipping window slides in while the content slides the opposite way.
  const wordWindowStyle = useAnimatedStyle(() => ({
    opacity: reduced ? word.get() : 1,
    transform: [{ translateX: reduced ? 0 : -wordWidth * (1 - word.get()) }],
  }));
  const wordContentStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: reduced ? 0 : wordWidth * (1 - word.get()) }],
  }));

  return (
    <Animated.View
      style={[StyleSheet.absoluteFill, styles.container, containerStyle]}
      onLayout={onLayout}
      accessible
      accessibilityRole="image"
      accessibilityLabel="MASKANI"
    >
      <View style={[{ width: ringSize, height: ringSize }, styles.center]}>
        {!reduced && (
          <>
            <Ring progress={ring1} size={ringSize} />
            <Ring progress={ring2} size={ringSize} />
          </>
        )}

        <Animated.View style={[{ width: markWidth, height: markHeight }, markStyle]}>
          <Image source={MARK_SOURCE} style={{ width: markWidth, height: markHeight }} />
          {!reduced && (
            <View style={[StyleSheet.absoluteFill, styles.clip]} pointerEvents="none">
              <Animated.View
                style={[{ width: markWidth * 0.35, height: markHeight }, sweepStyle]}
              >
                <Svg width="100%" height="100%">
                  <Defs>
                    <LinearGradient id="sweep" x1="0" y1="0" x2="1" y2="0">
                      <Stop offset="0" stopColor="#ffffff" stopOpacity="0" />
                      <Stop offset="0.5" stopColor="#ffffff" stopOpacity="0.6" />
                      <Stop offset="1" stopColor="#ffffff" stopOpacity="0" />
                    </LinearGradient>
                  </Defs>
                  <Rect width="100%" height="100%" fill="url(#sweep)" />
                </Svg>
              </Animated.View>
            </View>
          )}
        </Animated.View>
      </View>

      <View style={[{ width: wordWidth, height: wordHeight, marginTop: 8 }, styles.clip]}>
        <Animated.View style={wordWindowStyle}>
          <View style={styles.clip}>
            <Animated.View style={wordContentStyle}>
              <Image source={WORDMARK_SOURCE} style={{ width: wordWidth, height: wordHeight }} />
            </Animated.View>
          </View>
        </Animated.View>
      </View>
    </Animated.View>
  );
}

function Ring({ progress, size }: { progress: SharedValue<number>; size: number }) {
  const style = useAnimatedStyle(() => {
    const p = progress.get();
    return {
      opacity: p === 0 ? 0 : 0.45 * (1 - p),
      transform: [{ scale: 0.5 + p * 1.3 }],
    };
  });

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.ring,
        { width: size, height: size, borderRadius: size / 2 },
        style,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  container: {
    zIndex: 1000,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: BACKGROUND,
  },
  center: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  clip: {
    overflow: 'hidden',
  },
  ring: {
    position: 'absolute',
    borderWidth: 2,
    borderColor: BRAND_GREEN,
  },
});

export { AnimatedSplash };
export type { AnimatedSplashProps };
