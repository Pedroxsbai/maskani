import { PressableScale } from '@/components/messages/pressable-scale';
import { UserAvatar } from '@/components/messages/user-avatar';
import { Text } from '@/components/ui/text';
import { firstNameOf, type ConversationSummary } from '@/lib/messages';
import * as React from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import Animated, { FadeInRight, useReducedMotion } from 'react-native-reanimated';

type Contact = {
  userId: string;
  name: string;
  avatarUrl: string | null;
  conversations: ConversationSummary[];
};

type RecentContactsProps = {
  conversations: ConversationSummary[];
  archivedCount: number;
  isOnline: (userId: string) => boolean;
  presenceAvailable: boolean;
  animate: boolean;
  onContactPress: (contact: Contact) => void;
  onArchivesPress: () => void;
};

const AVATAR = 64;

/** One avatar per person already talked to, most recent first (several listings = one avatar). */
function buildContacts(conversations: ConversationSummary[]): Contact[] {
  const byUser = new Map<string, Contact>();
  const ordered = [...conversations].sort((a, b) => b.lastMessageAt.localeCompare(a.lastMessageAt));
  for (const conversation of ordered) {
    const existing = byUser.get(conversation.otherUserId);
    if (existing) existing.conversations.push(conversation);
    else
      byUser.set(conversation.otherUserId, {
        userId: conversation.otherUserId,
        name: conversation.otherFullName,
        avatarUrl: conversation.otherAvatarUrl,
        conversations: [conversation],
      });
  }
  return [...byUser.values()].slice(0, 20);
}

function RecentContacts({
  conversations,
  archivedCount,
  isOnline,
  presenceAvailable,
  animate,
  onContactPress,
  onArchivesPress,
}: RecentContactsProps) {
  const reduced = useReducedMotion();
  const contacts = React.useMemo(() => buildContacts(conversations), [conversations]);
  if (contacts.length === 0 && archivedCount === 0) return null;

  return (
    <View className="pb-3">
      <View className="flex-row items-center justify-between px-5 pb-3">
        <Text className="text-[15px] font-semibold text-foreground">Contacts récents</Text>
        {archivedCount > 0 && (
          <Pressable onPress={onArchivesPress} hitSlop={8} accessibilityRole="button">
            <Text className="text-sm font-medium text-primary">Archives ({archivedCount})</Text>
          </Pressable>
        )}
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 20, gap: 18 }}>
        {contacts.map((contact, index) => (
          <Animated.View
            key={contact.userId}
            entering={animate && !reduced && index < 8 ? FadeInRight.duration(280).delay(80 + index * 45) : undefined}>
            <PressableScale
              onPress={() => onContactPress(contact)}
              accessibilityRole="button"
              accessibilityLabel={`Ouvrir la conversation avec ${contact.name}`}
              className="items-center gap-2"
              style={{ width: AVATAR + 4 }}>
              <UserAvatar
                name={contact.name}
                avatarUrl={contact.avatarUrl}
                size={AVATAR}
                online={presenceAvailable && isOnline(contact.userId)}
              />
              <Text className="text-xs text-foreground" numberOfLines={1}>
                {firstNameOf(contact.name)}
              </Text>
            </PressableScale>
          </Animated.View>
        ))}
      </ScrollView>
    </View>
  );
}

export { RecentContacts };
export type { Contact };
