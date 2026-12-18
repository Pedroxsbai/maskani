import { Text } from '@/components/ui/text';
import * as React from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

type SheetProps = {
  visible: boolean;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
};

const OPEN_SPRING = { duration: 320, dampingRatio: 0.9 };
const CLOSE = { duration: 200, easing: Easing.bezier(0.23, 1, 0.32, 1) };
const OFFSCREEN = 600;

/**
 * Bottom sheet above everything (tab bar included): slides up, can be dragged down to close.
 * Built on a transparent Modal so it works the same in Expo Go on iOS and Android.
 */
function Sheet({ visible, onClose, title, children, footer }: SheetProps) {
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const [mounted, setMounted] = React.useState(visible);
  const offset = useSharedValue(OFFSCREEN);

  React.useEffect(() => {
    if (visible) {
      setMounted(true);
      offset.set(OFFSCREEN);
      offset.set(reduced ? withTiming(0, { duration: 150 }) : withSpring(0, OPEN_SPRING));
    } else if (mounted) {
      offset.set(withTiming(OFFSCREEN, CLOSE, (finished) => finished && scheduleOnRN(setMounted, false)));
    }
  }, [visible, mounted, offset, reduced]);

  const drag = Gesture.Pan()
    .onUpdate((event) => offset.set(Math.max(0, event.translationY)))
    .onEnd((event) => {
      if (event.translationY > 120 || event.velocityY > 900) scheduleOnRN(onClose);
      else offset.set(withSpring(0, { duration: 300, dampingRatio: 0.8, velocity: event.velocityY }));
    });

  const sheetStyle = useAnimatedStyle(() => ({ transform: [{ translateY: offset.get() }] }));
  const backdropStyle = useAnimatedStyle(() => ({ opacity: interpolate(offset.get(), [0, OFFSCREEN], [1, 0], 'clamp') }));

  if (!mounted) return null;

  return (
    <Modal visible transparent statusBarTranslucent animationType="none" onRequestClose={onClose}>
      <GestureHandlerRootView style={{ flex: 1 }}>
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.4)' }, backdropStyle]}>
          <Pressable style={{ flex: 1 }} onPress={onClose} accessibilityLabel="Fermer" />
        </Animated.View>
        <Animated.View
          style={[{ position: 'absolute', left: 0, right: 0, bottom: 0, paddingBottom: Math.max(insets.bottom, 16) }, sheetStyle]}
          className="rounded-t-[28px] bg-background">
          <GestureDetector gesture={drag}>
            <View className="items-center pb-2 pt-3">
              <View className="h-1.5 w-10 rounded-full bg-muted-foreground/40" />
              {title && <Text className="mt-4 self-start px-6 text-xl font-semibold text-foreground">{title}</Text>}
            </View>
          </GestureDetector>
          <View className="px-6 pb-2">{children}</View>
          {footer && <View className="px-6 pt-3">{footer}</View>}
        </Animated.View>
      </GestureHandlerRootView>
    </Modal>
  );
}

type SheetActionProps = {
  icon: React.ReactNode;
  label: string;
  onPress: () => void;
  destructive?: boolean;
};

function SheetAction({ icon, label, onPress, destructive = false }: SheetActionProps) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      className="flex-row items-center gap-4 rounded-2xl px-2 py-3.5 active:bg-muted">
      <View className={`h-10 w-10 items-center justify-center rounded-full ${destructive ? 'bg-destructive/10' : 'bg-muted'}`}>
        {icon}
      </View>
      <Text className={`flex-1 text-base ${destructive ? 'font-medium text-destructive' : 'text-foreground'}`}>{label}</Text>
    </Pressable>
  );
}

export { Sheet, SheetAction };
