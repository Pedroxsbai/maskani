import { PressableScale } from '@/components/messages/pressable-scale';
import { Text } from '@/components/ui/text';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { MoreHorizontal, SquarePen } from 'lucide-react-native';
import { View } from 'react-native';
import Animated, { FadeIn, useReducedMotion } from 'react-native-reanimated';

type MessagesHeaderProps = {
  /** Hidden for owners: they answer tenants, they do not start conversations. */
  onCompose?: () => void;
  onOptions: () => void;
};

function MessagesHeader({ onCompose, onOptions }: MessagesHeaderProps) {
  const colors = useThemeColors();
  const reduced = useReducedMotion();

  return (
    <Animated.View entering={reduced ? undefined : FadeIn.duration(260)} className="flex-row items-center justify-between px-5 pb-4">
      <Text className="text-[30px] font-semibold tracking-tight text-foreground" accessibilityRole="header">
        Messages
      </Text>
      <View className="flex-row gap-2.5">
        {onCompose && (
          <PressableScale
            onPress={onCompose}
            accessibilityRole="button"
            accessibilityLabel="Nouvelle conversation"
            hitSlop={6}
            className="h-11 w-11 items-center justify-center rounded-full bg-muted">
            <SquarePen size={19} color={colors.foreground} strokeWidth={2} />
          </PressableScale>
        )}
        <PressableScale
          onPress={onOptions}
          accessibilityRole="button"
          accessibilityLabel="Options de messagerie"
          hitSlop={6}
          className="h-11 w-11 items-center justify-center rounded-full bg-muted">
          <MoreHorizontal size={20} color={colors.foreground} strokeWidth={2} />
        </PressableScale>
      </View>
    </Animated.View>
  );
}

export { MessagesHeader };
