import { ConversationItem } from '@/components/messages/conversation-item';
import { ConversationSearchBar } from '@/components/messages/conversation-search-bar';
import { ConversationSkeleton } from '@/components/messages/conversation-skeleton';
import { EmptyMessagesState } from '@/components/messages/empty-messages-state';
import {
  DEFAULT_FILTERS,
  MessageFiltersSheet,
  isFiltering,
  type ConversationFilters,
} from '@/components/messages/message-filters-sheet';
import { MessagesHeader } from '@/components/messages/messages-header';
import { RecentContacts, type Contact } from '@/components/messages/recent-contacts';
import { Sheet, SheetAction } from '@/components/messages/sheet';
import { Text } from '@/components/ui/text';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { fetchOwnerAccess } from '@/lib/listings';
import { listingLine, searchConversationIds, type ConversationSummary } from '@/lib/messages';
import { useMessages } from '@/providers/messages-provider';
import { useSession } from '@/providers/session-provider';
import { router, useFocusEffect } from 'expo-router';
import {
  Archive,
  ArchiveRestore,
  CheckCheck,
  Eye,
  Home,
  Mail,
  MailOpen,
  Pin,
  PinOff,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react-native';
import * as React from 'react';
import { Alert, RefreshControl, View } from 'react-native';
import Animated, { FadeInDown, LinearTransition, useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const SEARCH_DELAY_MS = 300;
/** Leaves room for the floating centre button of the tab bar. */
const BOTTOM_SPACE = 120;

function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

/** Name, listing title, city and neighbourhood on the phone; message content on the server. */
function useConversationSearch(conversations: ConversationSummary[], query: string) {
  const [contentMatches, setContentMatches] = React.useState<Set<string>>(() => new Set());
  const trimmed = query.trim();

  React.useEffect(() => {
    if (trimmed.length < 2) {
      setContentMatches(new Set());
      return;
    }
    let cancelled = false;
    const timer = setTimeout(async () => {
      const result = await searchConversationIds(trimmed);
      if (!cancelled && result.ok) setContentMatches(new Set(result.data));
    }, SEARCH_DELAY_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [trimmed]);

  return React.useMemo(() => {
    if (!trimmed) return conversations;
    const needle = normalize(trimmed);
    return conversations.filter(
      (item) =>
        contentMatches.has(item.id) ||
        [item.otherFullName, item.listingTitle, item.listingCity, item.listingNeighbourhood].some(
          (field) => field && normalize(field).includes(needle)
        )
    );
  }, [conversations, trimmed, contentMatches]);
}

export default function MessagesScreen() {
  const insets = useSafeAreaInsets();
  const colors = useThemeColors();
  const reduced = useReducedMotion();
  const { session } = useSession();
  const {
    conversations,
    status,
    error,
    hasLoadedOnce,
    userId,
    refresh,
    markRead,
    setState,
    isOnline,
    presenceAvailable,
  } = useMessages();

  const [query, setQuery] = React.useState('');
  const [filters, setFilters] = React.useState<ConversationFilters>(DEFAULT_FILTERS);
  const [isFiltersOpen, setIsFiltersOpen] = React.useState(false);
  const [isOptionsOpen, setIsOptionsOpen] = React.useState(false);
  const [menuFor, setMenuFor] = React.useState<ConversationSummary | null>(null);
  const [contactChoice, setContactChoice] = React.useState<Contact | null>(null);
  const [isRefreshing, setIsRefreshing] = React.useState(false);
  const [isOwner, setIsOwner] = React.useState(false);

  // Rows animate in only during the very first load, never on new messages or scrolling.
  const animateEntrance = React.useRef(true);
  React.useEffect(() => {
    if (hasLoadedOnce) {
      const timer = setTimeout(() => (animateEntrance.current = false), 900);
      return () => clearTimeout(timer);
    }
  }, [hasLoadedOnce]);

  useFocusEffect(
    React.useCallback(() => {
      if (!userId) return;
      let cancelled = false;
      fetchOwnerAccess(userId).then((result) => {
        if (!cancelled && result.ok) setIsOwner(result.data.ownerModeEnabled);
      });
      return () => {
        cancelled = true;
      };
    }, [userId])
  );

  const active = React.useMemo(() => conversations.filter((item) => !item.archivedAt), [conversations]);
  const archivedCount = conversations.length - active.length;

  const filtered = React.useMemo(() => {
    let list = filters.status === 'archived' ? conversations.filter((item) => item.archivedAt) : active;
    if (filters.status === 'unread') list = list.filter((item) => item.unreadCount > 0 || item.markedUnread);
    if (filters.status === 'pinned') list = list.filter((item) => item.pinnedAt);
    if (filters.listingId) list = list.filter((item) => item.listingId === filters.listingId);
    return list;
  }, [conversations, active, filters]);

  const results = useConversationSearch(filtered, query);
  const showContacts = !query.trim() && filters.status !== 'archived';

  const openConversation = React.useCallback((conversation: ConversationSummary) => {
    router.push({ pathname: '/conversation/[id]', params: { id: conversation.id } });
  }, []);

  const toggleRead = React.useCallback(
    (conversation: ConversationSummary) => {
      if (conversation.unreadCount > 0 || conversation.markedUnread) markRead(conversation.id);
      else setState(conversation.id, { marked_unread: true });
    },
    [markRead, setState]
  );
  const togglePin = React.useCallback(
    (conversation: ConversationSummary) =>
      setState(conversation.id, { pinned_at: conversation.pinnedAt ? null : new Date().toISOString() }),
    [setState]
  );
  const toggleArchive = React.useCallback(
    (conversation: ConversationSummary) =>
      setState(conversation.id, { archived_at: conversation.archivedAt ? null : new Date().toISOString() }),
    [setState]
  );
  const removeFromList = React.useCallback(
    (conversation: ConversationSummary) => {
      Alert.alert(
        'Supprimer de ma liste ?',
        `La conversation avec ${conversation.otherFullName} disparaîtra de votre liste. ${conversation.otherFullName.split(' ')[0]} garde ses messages. Elle reviendra si un nouveau message arrive.`,
        [
          { text: 'Annuler', style: 'cancel' },
          {
            text: 'Supprimer',
            style: 'destructive',
            onPress: async () => {
              const result = await setState(conversation.id, { hidden_at: new Date().toISOString() });
              if (!result.ok) Alert.alert('Messages', result.message);
            },
          },
        ]
      );
    },
    [setState]
  );

  function onContactPress(contact: Contact) {
    if (contact.conversations.length === 1) openConversation(contact.conversations[0]);
    else setContactChoice(contact);
  }

  async function onRefresh() {
    setIsRefreshing(true);
    await refresh();
    setIsRefreshing(false);
  }

  function markAllRead() {
    setIsOptionsOpen(false);
    conversations.filter((item) => item.unreadCount > 0 || item.markedUnread).forEach((item) => markRead(item.id));
  }

  const renderItem = React.useCallback(
    ({ item, index }: { item: ConversationSummary; index: number }) => {
      const row = (
        <ConversationItem
          conversation={item}
          userId={userId ?? ''}
          online={presenceAvailable && isOnline(item.otherUserId)}
          onPress={openConversation}
          onLongPress={setMenuFor}
          onToggleRead={toggleRead}
          onTogglePin={togglePin}
          onToggleArchive={toggleArchive}
          onDelete={removeFromList}
        />
      );
      return animateEntrance.current && !reduced && index < 9 ? (
        <Animated.View entering={FadeInDown.duration(300).delay(140 + index * 40)}>{row}</Animated.View>
      ) : (
        row
      );
    },
    [userId, presenceAvailable, isOnline, openConversation, toggleRead, togglePin, toggleArchive, removeFromList, reduced]
  );

  if (!session) {
    return (
      <View className="flex-1 bg-background" style={{ paddingTop: insets.top + 12 }}>
        <MessagesHeader onOptions={() => router.push('/sign-in')} />
        <EmptyMessagesState kind="signed-out" onSignIn={() => router.push('/sign-in')} />
      </View>
    );
  }

  const isInitialLoading = !hasLoadedOnce && (status === 'loading' || status === 'idle');
  const filterLabel =
    filters.status === 'archived' ? 'Conversations archivées' : filters.status === 'unread' ? 'Non lues' : filters.status === 'pinned' ? 'Épinglées' : null;

  const header = (
    <View>
      <MessagesHeader onCompose={isOwner ? undefined : () => router.navigate('/explore')} onOptions={() => setIsOptionsOpen(true)} />
      <ConversationSearchBar
        value={query}
        onChangeText={setQuery}
        onFiltersPress={() => setIsFiltersOpen(true)}
        filtersActive={isFiltering(filters)}
      />
      {showContacts && hasLoadedOnce && (
        <RecentContacts
          conversations={active}
          archivedCount={archivedCount}
          isOnline={isOnline}
          presenceAvailable={presenceAvailable}
          animate={animateEntrance.current}
          onContactPress={onContactPress}
          onArchivesPress={() => setFilters({ status: 'archived', listingId: null })}
        />
      )}
      {(filterLabel || filters.listingId) && (
        <View className="flex-row items-center justify-between px-5 pb-2 pt-1">
          <Text className="text-[15px] font-semibold text-foreground">{filterLabel ?? 'Annonce sélectionnée'}</Text>
          <Text onPress={() => setFilters(DEFAULT_FILTERS)} className="text-sm font-medium text-primary">
            Tout afficher
          </Text>
        </View>
      )}
      {showContacts && hasLoadedOnce && results.length > 0 && !filterLabel && (
        <Text className="px-5 pb-1 pt-3 text-[15px] font-semibold text-foreground">Conversations</Text>
      )}
    </View>
  );

  const empty = isInitialLoading ? (
    <ConversationSkeleton />
  ) : status === 'error' ? (
    <EmptyMessagesState kind="error" message={error ?? 'Vérifiez votre connexion Internet.'} onRetry={refresh} />
  ) : conversations.length === 0 ? (
    <EmptyMessagesState kind="empty" isOwner={isOwner} onExplore={() => router.navigate('/explore')} />
  ) : (
    <EmptyMessagesState
      kind="no-results"
      onClear={() => {
        setQuery('');
        setFilters(DEFAULT_FILTERS);
      }}
    />
  );

  return (
    <View className="flex-1 bg-background">
      <Animated.FlatList
        data={isInitialLoading || status === 'error' ? [] : results}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        // New message: the conversation glides to its new place instead of jumping.
        itemLayoutAnimation={reduced ? undefined : LinearTransition.duration(260)}
        ListHeaderComponent={header}
        ListEmptyComponent={empty}
        contentContainerStyle={{ paddingTop: insets.top + 12, paddingBottom: BOTTOM_SPACE }}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
        initialNumToRender={12}
        windowSize={9}
        refreshControl={
          <RefreshControl refreshing={isRefreshing} onRefresh={onRefresh} tintColor={colors.primary} colors={[colors.primary]} progressViewOffset={insets.top} />
        }
      />

      <MessageFiltersSheet
        visible={isFiltersOpen}
        value={filters}
        conversations={conversations}
        isOwner={isOwner}
        onClose={() => setIsFiltersOpen(false)}
        onApply={(next) => {
          setFilters(next);
          setIsFiltersOpen(false);
        }}
      />

      <Sheet visible={isOptionsOpen} onClose={() => setIsOptionsOpen(false)} title="Options">
        {conversations.some((item) => item.unreadCount > 0 || item.markedUnread) && (
          <SheetAction icon={<CheckCheck size={19} color={colors.foreground} />} label="Tout marquer comme lu" onPress={markAllRead} />
        )}
        <SheetAction
          icon={<Archive size={19} color={colors.foreground} />}
          label={`Conversations archivées (${archivedCount})`}
          onPress={() => {
            setIsOptionsOpen(false);
            setFilters({ status: 'archived', listingId: null });
          }}
        />
        <SheetAction
          icon={<SlidersHorizontal size={19} color={colors.foreground} />}
          label="Filtrer les conversations"
          onPress={() => {
            setIsOptionsOpen(false);
            setIsFiltersOpen(true);
          }}
        />
      </Sheet>

      <Sheet visible={menuFor !== null} onClose={() => setMenuFor(null)} title={menuFor?.otherFullName}>
        {menuFor && (
          <>
            <SheetAction
              icon={menuFor.pinnedAt ? <PinOff size={19} color={colors.foreground} /> : <Pin size={19} color={colors.foreground} />}
              label={menuFor.pinnedAt ? 'Désépingler' : 'Épingler la conversation'}
              onPress={() => {
                togglePin(menuFor);
                setMenuFor(null);
              }}
            />
            <SheetAction
              icon={
                menuFor.unreadCount > 0 || menuFor.markedUnread ? (
                  <MailOpen size={19} color={colors.foreground} />
                ) : (
                  <Mail size={19} color={colors.foreground} />
                )
              }
              label={menuFor.unreadCount > 0 || menuFor.markedUnread ? 'Marquer comme lu' : 'Marquer comme non lu'}
              onPress={() => {
                toggleRead(menuFor);
                setMenuFor(null);
              }}
            />
            <SheetAction
              icon={menuFor.archivedAt ? <ArchiveRestore size={19} color={colors.foreground} /> : <Archive size={19} color={colors.foreground} />}
              label={menuFor.archivedAt ? 'Désarchiver' : 'Archiver'}
              onPress={() => {
                toggleArchive(menuFor);
                setMenuFor(null);
              }}
            />
            {menuFor.listingId && menuFor.listingTitle && (menuFor.listingStatus === 'published' || menuFor.iAmOwner) && (
              <SheetAction
                icon={<Eye size={19} color={colors.foreground} />}
                label="Consulter l’annonce"
                onPress={() => {
                  const listingId = menuFor.listingId;
                  setMenuFor(null);
                  if (listingId) router.push({ pathname: '/listing/[id]', params: { id: listingId } });
                }}
              />
            )}
            <SheetAction
              destructive
              icon={<Trash2 size={19} color={colors.destructive} />}
              label="Supprimer de ma liste"
              onPress={() => {
                const target = menuFor;
                setMenuFor(null);
                removeFromList(target);
              }}
            />
          </>
        )}
      </Sheet>

      <Sheet visible={contactChoice !== null} onClose={() => setContactChoice(null)} title={contactChoice ? `Avec ${contactChoice.name}` : undefined}>
        {contactChoice?.conversations.map((conversation) => (
          <SheetAction
            key={conversation.id}
            icon={<Home size={19} color={colors.foreground} />}
            label={conversation.listingTitle ? `${conversation.listingTitle} · ${listingLine(conversation)}` : listingLine(conversation)}
            onPress={() => {
              setContactChoice(null);
              openConversation(conversation);
            }}
          />
        ))}
      </Sheet>
    </View>
  );
}
