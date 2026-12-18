import { UnreadBadge } from '@/components/messages/unread-badge';
import { UserAvatar } from '@/components/messages/user-avatar';
import { Text } from '@/components/ui/text';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { formatConversationTime, listingLine, type ConversationSummary } from '@/lib/messages';
import * as Haptics from 'expo-haptics';
import { Archive, ArchiveRestore, Check, CheckCheck, MailOpen, Mail, Pin, PinOff, Trash2 } from 'lucide-react-native';
import * as React from 'react';
import { Pressable, View } from 'react-native';
import Swipeable, { type SwipeableMethods } from 'react-native-gesture-handler/ReanimatedSwipeable';
import Animated, { interpolate, useAnimatedStyle, type SharedValue } from 'react-native-reanimated';

type ConversationItemProps = {
  conversation: ConversationSummary;
  userId: string;
  online: boolean;
  onPress: (conversation: ConversationSummary) => void;
  onLongPress: (conversation: ConversationSummary) => void;
  onToggleRead: (conversation: ConversationSummary) => void;
  onTogglePin: (conversation: ConversationSummary) => void;
  onToggleArchive: (conversation: ConversationSummary) => void;
  onDelete: (conversation: ConversationSummary) => void;
};

const ACTION_WIDTH = 78;

type SwipeActionProps = {
  icon: React.ReactNode;
  label: string;
  className: string;
  textClassName: string;
  onPress: () => void;
  translation: SharedValue<number>;
  /** Position from the edge (0 = nearest): actions arrive one after the other. */
  order: number;
  side: 'left' | 'right';
};

function SwipeAction({ icon, label, className, textClassName, onPress, translation, order, side }: SwipeActionProps) {
  const style = useAnimatedStyle(() => {
    const distance = Math.abs(translation.get());
    const start = order * ACTION_WIDTH * 0.6;
    const progress = interpolate(distance, [start, start + ACTION_WIDTH], [0, 1], 'clamp');
    return { opacity: progress, transform: [{ scale: 0.8 + 0.2 * progress }] };
  });
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={{ width: ACTION_WIDTH }} className={`items-center justify-center ${className}`}>
      <Animated.View style={style} className={`items-center gap-1 ${side === 'left' ? '' : ''}`}>
        {icon}
        <Text className={`text-[11px] font-semibold ${textClassName}`}>{label}</Text>
      </Animated.View>
    </Pressable>
  );
}

function Preview({ conversation, userId, unread }: { conversation: ConversationSummary; userId: string; unread: boolean }) {
  const colors = useThemeColors();
  const mine = conversation.lastMessageSenderId === userId;
  const body = conversation.lastMessageBody.replace(/\s+/g, ' ').trim();

  return (
    <View className="flex-row items-center gap-1">
      {mine &&
        (conversation.lastMessageReadAt ? (
          <CheckCheck size={15} color={colors.primary} accessibilityLabel="Vu" />
        ) : (
          <Check size={15} color={colors.mutedForeground} accessibilityLabel="Envoyé" />
        ))}
      <Text
        numberOfLines={1}
        className={`flex-1 text-sm ${unread ? 'font-medium text-foreground dark:text-primary' : 'text-muted-foreground'}`}>
        {mine ? 'Vous : ' : ''}
        {body}
      </Text>
    </View>
  );
}

/** One conversation: avatar, name + listing + last message, time + unread badge. Swipe for actions. */
function ConversationItemBase({
  conversation,
  userId,
  online,
  onPress,
  onLongPress,
  onToggleRead,
  onTogglePin,
  onToggleArchive,
  onDelete,
}: ConversationItemProps) {
  const colors = useThemeColors();
  const swipeRef = React.useRef<SwipeableMethods>(null);
  const unread = conversation.unreadCount > 0 || conversation.markedUnread;

  const run = (action: (item: ConversationSummary) => void) => () => {
    swipeRef.current?.close();
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    action(conversation);
  };

  return (
    <Swipeable
      ref={swipeRef}
      friction={1.6}
      overshootFriction={8}
      leftThreshold={ACTION_WIDTH * 0.6}
      rightThreshold={ACTION_WIDTH * 0.6}
      onSwipeableWillOpen={() => Haptics.selectionAsync().catch(() => {})}
      renderLeftActions={(_progress, translation) => (
        <View className="flex-row">
          <SwipeAction
            side="left"
            order={0}
            translation={translation}
            label={unread ? 'Lu' : 'Non lu'}
            icon={unread ? <MailOpen size={20} color={colors.primaryForeground} /> : <Mail size={20} color={colors.primaryForeground} />}
            className="bg-primary"
            textClassName="text-primary-foreground"
            onPress={run(onToggleRead)}
          />
          <SwipeAction
            side="left"
            order={1}
            translation={translation}
            label={conversation.pinnedAt ? 'Désépingler' : 'Épingler'}
            icon={conversation.pinnedAt ? <PinOff size={20} color={colors.foreground} /> : <Pin size={20} color={colors.foreground} />}
            className="bg-muted"
            textClassName="text-foreground"
            onPress={run(onTogglePin)}
          />
        </View>
      )}
      renderRightActions={(_progress, translation) => (
        <View className="flex-row">
          <SwipeAction
            side="right"
            order={1}
            translation={translation}
            label={conversation.archivedAt ? 'Désarchiver' : 'Archiver'}
            icon={conversation.archivedAt ? <ArchiveRestore size={20} color={colors.foreground} /> : <Archive size={20} color={colors.foreground} />}
            className="bg-muted"
            textClassName="text-foreground"
            onPress={run(onToggleArchive)}
          />
          <SwipeAction
            side="right"
            order={0}
            translation={translation}
            label="Supprimer"
            icon={<Trash2 size={20} color="#FFFFFF" />}
            className="bg-destructive"
            textClassName="text-white"
            onPress={run(onDelete)}
          />
        </View>
      )}>
      <Pressable
        onPress={() => onPress(conversation)}
        onLongPress={() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
          onLongPress(conversation);
        }}
        delayLongPress={320}
        accessibilityRole="button"
        accessibilityLabel={`Conversation avec ${conversation.otherFullName}${unread ? ', non lue' : ''}`}
        accessibilityHint="Glisser pour plus d’actions, appui long pour le menu"
        className="flex-row items-center gap-3.5 bg-background px-5 py-3 active:bg-muted/60">
        <UserAvatar name={conversation.otherFullName} avatarUrl={conversation.otherAvatarUrl} size={54} online={online} />
        <View className="flex-1 gap-0.5">
          <View className="flex-row items-center gap-2">
            <Text numberOfLines={1} className={`flex-1 text-[15px] text-foreground ${unread ? 'font-bold' : 'font-semibold'}`}>
              {conversation.otherFullName}
            </Text>
            <Text className={`text-xs ${unread ? 'font-semibold text-primary' : 'text-muted-foreground'}`}>
              {formatConversationTime(conversation.lastMessageAt)}
            </Text>
          </View>
          <Text numberOfLines={1} className="text-xs text-muted-foreground">
            {listingLine(conversation)}
          </Text>
          <View className="flex-row items-center gap-2">
            <View className="flex-1">
              <Preview conversation={conversation} userId={userId} unread={unread} />
            </View>
            {conversation.pinnedAt && !unread && <Pin size={14} color={colors.mutedForeground} accessibilityLabel="Épinglée" />}
            {unread && <UnreadBadge count={conversation.unreadCount} dotOnly={conversation.unreadCount === 0} />}
          </View>
        </View>
      </Pressable>
    </Swipeable>
  );
}

const ConversationItem = React.memo(ConversationItemBase);

export { ConversationItem };
