import * as React from 'react';
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';

type PressableScaleProps = Omit<PressableProps, 'style'> & {
  style?: StyleProp<ViewStyle>;
  className?: string;
  /** Scale while pressed: 0.94 for round buttons and avatars. */
  scaleTo?: number;
};

const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);

/** Shrinks slightly on press-in (feedback before release), back on release. UI thread only. */
function PressableScale({ scaleTo = 0.94, style, className, children, onPressIn, onPressOut, ...props }: PressableScaleProps) {
  const reduced = useReducedMotion();
  const scale = useSharedValue(1);
  const animatedStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));

  return (
    <Pressable
      {...props}
      onPressIn={(event) => {
        if (!reduced) scale.set(withTiming(scaleTo, { duration: 110, easing: EASE_OUT }));
        onPressIn?.(event);
      }}
      onPressOut={(event) => {
        scale.set(withTiming(1, { duration: 160, easing: EASE_OUT }));
        onPressOut?.(event);
      }}>
      {(state) => (
        <Animated.View style={[style, animatedStyle]} className={className}>
          {typeof children === 'function' ? children(state) : children}
        </Animated.View>
      )}
    </Pressable>
  );
}

export { PressableScale };
