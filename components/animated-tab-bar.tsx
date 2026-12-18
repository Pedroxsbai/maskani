import { useMessages } from '@/providers/messages-provider';
import { useVisits } from '@/providers/visits-provider';
import type { Tabs } from 'expo-router';
import { useColorScheme } from 'nativewind';
import * as React from 'react';
import { Platform, Pressable, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import Animated, {
  Easing,
  Keyframe,
  useAnimatedProps,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

type TabBarProps = Parameters<NonNullable<React.ComponentProps<typeof Tabs>['tabBar']>>[0];

const AnimatedPath = Animated.createAnimatedComponent(Path);

// Geometry (px)
const BAR_HEIGHT = 56; // area of the icons
const FAB_SIZE = 56; // floating circle
const FAB_TOP = -24; // circle top, relative to the bar top
const NOTCH_RADIUS = 36; // half width of the bowl at the circle (circle radius + gap)
const NOTCH_DEPTH = 38; // bowl depth
const NOTCH_SHOULDER = 18; // smooth shoulder on each side of the bowl
const CORNER = 22; // top corners of the bar
// The selected icon rises from the bar centre to the circle centre.
const ICON_LIFT = BAR_HEIGHT / 2 - (FAB_TOP + FAB_SIZE / 2);

// Brand green, theme primary (light / dark).
const BAR_COLOR = { light: '#129171', dark: '#25B189' };
const ICON_COLOR = '#FFFFFF';

// Light spring, subtle bounce, settles in ~320ms. Retargets mid-flight on fast taps.
const MOVE_SPRING = { duration: 320, dampingRatio: 0.78 };
const PRESS_SPRING = { duration: 300, dampingRatio: 0.7 };
const PRESS_IN = { duration: 110, easing: Easing.bezier(0.23, 1, 0.32, 1) };

/** Bar outline with a bowl centred on `cx`. Runs on the UI thread every frame. */
function barPath(width: number, height: number, cx: number) {
  'worklet';
  const r = NOTCH_RADIUS;
  const s = NOTCH_SHOULDER;
  const d = NOTCH_DEPTH;
  const start = cx - r - s;
  const end = cx + r + s;
  const left = Math.min(start, 0);
  const right = Math.max(end, width);

  // Keep the rounded corner only while the bowl does not reach it.
  let path =
    start >= CORNER ? `M0 ${CORNER} Q0 0 ${CORNER} 0 L${start} 0` : `M${left} 0 L${start} 0`;
  path += ` C${cx - r - s * 0.35} 0 ${cx - r + 2} ${d} ${cx} ${d}`;
  path += ` C${cx + r - 2} ${d} ${cx + r + s * 0.35} 0 ${end} 0`;
  path +=
    end <= width - CORNER ? ` L${width - CORNER} 0 Q${width} 0 ${width} ${CORNER}` : ` L${right} 0`;
  path += ` L${right} ${height} L${left} ${height} Z`;
  return path;
}

/**
 * Curved bottom tab bar. One shared value — the active index as a float — drives
 * the bowl in the bar, the floating circle and the icon rising into it, so they
 * always move as one.
 */
function AnimatedTabBar({ state, descriptors, emitter, navigateToTab, insets }: TabBarProps) {
  const { colorScheme } = useColorScheme();
  const barColor = BAR_COLOR[colorScheme === 'dark' ? 'dark' : 'light'];
  const { unreadTotal } = useMessages();
  const { actionCount } = useVisits();
  const reduced = useReducedMotion();

  const routeCount = state.routes.length;
  // Only the safe area, slightly trimmed on phones with a home indicator.
  const bottomPadding = insets.bottom > 0 ? Math.round(insets.bottom * 0.6) : 8;
  const totalHeight = BAR_HEIGHT + bottomPadding;

  const [width, setWidth] = React.useState(0);
  const barWidth = useSharedValue(0);
  const position = useSharedValue(state.index);

  React.useEffect(() => {
    position.set(reduced ? withTiming(state.index, { duration: 150 }) : withSpring(state.index, MOVE_SPRING));
  }, [state.index, reduced, position]);

  function onLayout(event: LayoutChangeEvent) {
    const next = event.nativeEvent.layout.width;
    barWidth.set(next);
    setWidth(next);
  }

  const pathProps = useAnimatedProps(() => {
    const w = barWidth.get();
    const cx = ((position.get() + 0.5) * w) / routeCount;
    return { d: barPath(w, totalHeight, cx) };
  });

  const circleStyle = useAnimatedStyle(() => {
    const cx = ((position.get() + 0.5) * barWidth.get()) / routeCount;
    return { transform: [{ translateX: cx - FAB_SIZE / 2 }] };
  });

  return (
    <View style={[styles.container, { height: totalHeight }]} onLayout={onLayout}>
      {width > 0 && (
        <>
          <Svg width={width} height={totalHeight} style={StyleSheet.absoluteFill}>
            <AnimatedPath animatedProps={pathProps} fill={barColor} />
          </Svg>
          <Animated.View
            pointerEvents="none"
            style={[styles.circle, styles.circleShadow, { backgroundColor: barColor }, circleStyle]}
          />
        </>
      )}

      <View role="tablist" style={styles.row}>
        {state.routes.map((route, index) => {
          const { options } = descriptors[route.key];
          const focused = index === state.index;
          const label = typeof options.title === 'string' ? options.title : route.name;

          return (
            <TabItem
              key={route.key}
              index={index}
              position={position}
              label={label}
              focused={focused}
              reduced={reduced}
              icon={options.tabBarIcon?.({ focused, color: ICON_COLOR, size: 24 })}
              badge={route.name === 'messages' ? unreadTotal : route.name === 'visits' ? actionCount : 0}
              badgeColor={barColor}
              onPress={() => {
                const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
                if (!focused && !event.defaultPrevented) {
                  navigateToTab(route.key);
                }
              }}
              onLongPress={() => emitter.emit({ type: 'tabLongPress', target: route.key })}
            />
          );
        })}
      </View>
    </View>
  );
}

type TabItemProps = {
  index: number;
  position: SharedValue<number>;
  label: string;
  focused: boolean;
  reduced: boolean;
  icon: React.ReactNode;
  /** Unread count shown on the icon (0 = no badge). */
  badge: number;
  badgeColor: string;
  onPress: () => void;
  onLongPress: () => void;
};

const BADGE_IN = new Keyframe({
  0: { opacity: 0, transform: [{ scale: 0.6 }] },
  60: { opacity: 1, transform: [{ scale: 1.15 }] },
  100: { opacity: 1, transform: [{ scale: 1 }] },
}).duration(260);
const BADGE_OUT = new Keyframe({
  0: { opacity: 1, transform: [{ scale: 1 }] },
  100: { opacity: 0, transform: [{ scale: 0.6 }] },
}).duration(160);

function TabItem({ index, position, label, focused, reduced, icon, badge, badgeColor, onPress, onLongPress }: TabItemProps) {
  const press = useSharedValue(1);

  const iconStyle = useAnimatedStyle(() => {
    // 1 when the circle sits on this tab, 0 once it is well away: derived from the same value.
    const closeness = Math.max(0, 1 - Math.abs(position.get() - index) * 1.4);
    return {
      opacity: 0.65 + 0.35 * closeness,
      transform: [{ translateY: -ICON_LIFT * closeness }, { scale: press.get() * (1 + 0.06 * closeness) }],
    };
  });

  return (
    <Pressable
      role="tab"
      accessibilityState={{ selected: focused }}
      accessibilityLabel={badge > 0 ? `${label}, ${badge} non lu${badge > 1 ? 's' : ''}` : label}
      onPress={onPress}
      onLongPress={onLongPress}
      onPressIn={() => {
        if (!reduced) press.set(withTiming(0.86, PRESS_IN));
      }}
      onPressOut={() => {
        if (!reduced) press.set(withSpring(1, PRESS_SPRING));
      }}
      style={styles.item}>
      <Animated.View style={iconStyle}>
        {icon}
        {badge > 0 && (
          <Animated.View
            entering={reduced ? undefined : BADGE_IN}
            exiting={reduced ? undefined : BADGE_OUT}
            style={styles.badge}>
            <Text style={[styles.badgeText, { color: badgeColor }]}>{badge > 99 ? '99+' : badge}</Text>
          </Animated.View>
        )}
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: 'transparent',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOpacity: 0.12,
        shadowRadius: 12,
        shadowOffset: { width: 0, height: -2 },
      },
      default: {},
    }),
  },
  row: {
    height: BAR_HEIGHT,
    flexDirection: 'row',
    // Above the circle: on Android, elevation also decides drawing order.
    zIndex: 1,
    elevation: 9,
  },
  item: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    position: 'absolute',
    top: -6,
    left: 14,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    borderRadius: 9,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '700',
  },
  circle: {
    position: 'absolute',
    top: FAB_TOP,
    left: 0,
    width: FAB_SIZE,
    height: FAB_SIZE,
    borderRadius: FAB_SIZE / 2,
  },
  circleShadow: {
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 6 },
    elevation: 8,
  },
});

export { AnimatedTabBar };
