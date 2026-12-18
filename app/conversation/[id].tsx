import { UserAvatar } from '@/components/messages/user-avatar';
import { Text } from '@/components/ui/text';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { fetchListing } from '@/lib/listings';
import { PROPERTY_TYPE_LABELS } from '@/lib/listing-form';
import {
  MAX_MESSAGE_LENGTH,
  fetchConversation,
  fetchHiddenAt,
  fetchMessages,
  findConversationForListing,
  formatDayLabel,
  listingLine,
  sendMessage,
  startConversation,
  type ChatMessageData,
  type ConversationSummary,
} from '@/lib/messages';
import { supabase } from '@/lib/supabase';
import { useMessages } from '@/providers/messages-provider';
import { VisitChatCard } from '@/components/visits/visit-chat-card';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { AlertCircle, ArrowLeft, ArrowUp, ChevronRight } from 'lucide-react-native';
import * as React from 'react';
import { ActivityIndicator, FlatList, KeyboardAvoidingView, Platform, Pressable, TextInput, View } from 'react-native';
import Animated, { FadeIn, LinearTransition, useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

type ChatMessage = ChatMessageData & { pending?: boolean; failed?: boolean };

type Header = {
  name: string;
  avatarUrl: string | null;
  otherUserId: string | null;
  subtitle: string;
  listingId: string | null;
  canOpenListing: boolean;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function sameDay(a: string, b: string): boolean {
  return new Date(a).toDateString() === new Date(b).toDateString();
}

function headerFrom(summary: ConversationSummary): Header {
  return {
    name: summary.otherFullName,
    avatarUrl: summary.otherAvatarUrl,
    otherUserId: summary.otherUserId,
    subtitle: summary.listingTitle ? `${summary.listingTitle} · ${listingLine(summary)}` : listingLine(summary),
    listingId: summary.listingId,
    canOpenListing: !!summary.listingId && (summary.listingStatus === 'published' || summary.iAmOwner),
  };
}

/**
 * One conversation. Opened from the list (id = conversation) or from a listing
 * (id = "new" + listingId): nothing is created until the first message is sent.
 */
export default function ConversationScreen() {
  const params = useLocalSearchParams<{ id: string; listingId?: string; prefill?: string }>();
  const insets = useSafeAreaInsets();
  const colors = useThemeColors();
  const reduced = useReducedMotion();
  const { userId, conversations, markRead, refreshOne, isOnline, presenceAvailable } = useMessages();

  const [conversationId, setConversationId] = React.useState<string | null>(
    params.id && UUID.test(params.id) ? params.id : null
  );
  const [messages, setMessages] = React.useState<ChatMessage[]>([]);
  const [hasMore, setHasMore] = React.useState(false);
  const [isLoading, setIsLoading] = React.useState(true);
  const [isLoadingOlder, setIsLoadingOlder] = React.useState(false);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  // A draft prepared elsewhere (e.g. sharing a visit decision) is only a suggestion: never sent automatically.
  const [draft, setDraft] = React.useState(params.id && UUID.test(params.id) ? (params.prefill ?? '') : '');
  const [sendError, setSendError] = React.useState<string | null>(null);
  const [isSending, setIsSending] = React.useState(false);
  const [header, setHeader] = React.useState<Header | null>(null);
  const [hiddenAt, setHiddenAt] = React.useState<string | null>(null);
  const [reloadKey, setReloadKey] = React.useState(0);
  const mountedIds = React.useRef<Set<string> | null>(null);

  const summary = conversations.find((item) => item.id === conversationId) ?? null;

  // Header: from the shared list, else from the server, else from the listing (new conversation).
  React.useEffect(() => {
    if (summary) {
      setHeader(headerFrom(summary));
      return;
    }
    let cancelled = false;
    (async () => {
      if (conversationId) {
        const result = await fetchConversation(conversationId);
        if (!cancelled && result.ok && result.data) {
          setHeader(headerFrom(result.data));
          return;
        }
      }
      if (params.listingId) {
        const listing = await fetchListing(params.listingId);
        if (!cancelled && listing.ok && listing.data) {
          setHeader({
            name: 'Propriétaire',
            avatarUrl: null,
            otherUserId: null,
            subtitle: `${listing.data.title} · ${PROPERTY_TYPE_LABELS[listing.data.propertyType]}, ${listing.data.city}`,
            listingId: listing.data.id,
            canOpenListing: listing.data.status === 'published',
          });
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [summary, conversationId, params.listingId]);

  // Opened from a listing: reuse the existing conversation (never a duplicate), else prefill.
  React.useEffect(() => {
    if (conversationId || !params.listingId || !userId) {
      if (!conversationId) setIsLoading(false);
      return;
    }
    let cancelled = false;
    findConversationForListing(params.listingId, userId).then((existing) => {
      if (cancelled) return;
      if (existing) {
        setConversationId(existing);
        router.setParams({ id: existing });
      } else {
        setDraft(params.prefill ?? '');
        setIsLoading(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [conversationId, params.listingId, params.prefill, userId]);

  // Messages (newest first) + real time for this conversation only.
  React.useEffect(() => {
    if (!conversationId || !userId) return;
    let cancelled = false;
    setIsLoading(true);
    setLoadError(null);
    (async () => {
      const hidden = await fetchHiddenAt(conversationId, userId);
      const result = await fetchMessages(conversationId, { after: hidden });
      if (cancelled) return;
      setHiddenAt(hidden);
      if (result.ok) {
        setMessages(result.data.items);
        setHasMore(result.data.hasMore);
        mountedIds.current = new Set(result.data.items.map((item) => item.id));
        if (result.data.items.some((item) => item.senderId !== userId && !item.readAt)) markRead(conversationId);
      } else {
        setLoadError(result.message);
      }
      setIsLoading(false);
    })();

    const channel = supabase
      .channel(`chat:${conversationId}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'messages', filter: `conversation_id=eq.${conversationId}` },
        (payload) => {
          const row = payload.new as {
            id: string;
            sender_id: string;
            body: string;
            read_at: string | null;
            created_at: string;
            kind?: 'text' | 'visit';
            visit_id?: string | null;
          };
          const incoming: ChatMessage = {
            kind: row.kind ?? 'text',
            visitId: row.visit_id ?? null,
            id: row.id,
            conversationId,
            senderId: row.sender_id,
            body: row.body,
            readAt: row.read_at,
            createdAt: row.created_at,
          };
          setMessages((current) => (current.some((item) => item.id === incoming.id) ? current : [incoming, ...current]));
          if (incoming.senderId !== userId) {
            markRead(conversationId);
            Haptics.selectionAsync().catch(() => {});
          }
        }
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'messages', filter: `conversation_id=eq.${conversationId}` },
        (payload) => {
          const row = payload.new as { id: string; read_at: string | null };
          setMessages((current) => current.map((item) => (item.id === row.id ? { ...item, readAt: row.read_at } : item)));
        }
      )
      .subscribe();

    return () => {
      cancelled = true;
      supabase.removeChannel(channel);
    };
  }, [conversationId, userId, markRead, reloadKey]);

  async function loadOlder() {
    if (!conversationId || !hasMore || isLoadingOlder) return;
    const oldest = messages[messages.length - 1];
    if (!oldest) return;
    setIsLoadingOlder(true);
    const result = await fetchMessages(conversationId, { before: oldest.createdAt, after: hiddenAt });
    if (result.ok) {
      setMessages((current) => [...current, ...result.data.items.filter((item) => !current.some((existing) => existing.id === item.id))]);
      setHasMore(result.data.hasMore);
    }
    setIsLoadingOlder(false);
  }

  async function send(text: string, retryId?: string) {
    const body = text.trim();
    if (!body || !userId || isSending) return;
    setSendError(null);
    setIsSending(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});

    const tempId = retryId ?? `temp-${Date.now()}`;
    const optimistic: ChatMessage = {
      kind: 'text',
      visitId: null,
      id: tempId,
      conversationId: conversationId ?? '',
      senderId: userId,
      body,
      readAt: null,
      createdAt: new Date().toISOString(),
      pending: true,
    };
    setMessages((current) => [optimistic, ...current.filter((item) => item.id !== tempId)]);
    if (!retryId) setDraft('');

    let targetId = conversationId;
    if (!targetId) {
      if (!params.listingId) {
        setIsSending(false);
        return;
      }
      const started = await startConversation(params.listingId);
      if (!started.ok) {
        setMessages((current) => current.map((item) => (item.id === tempId ? { ...item, pending: false, failed: true } : item)));
        setSendError(started.message);
        setIsSending(false);
        return;
      }
      targetId = started.data;
      mountedIds.current = new Set([tempId]);
      setConversationId(targetId);
      router.setParams({ id: targetId });
    }

    const result = await sendMessage(targetId, userId, body);
    if (result.ok) {
      setMessages((current) => {
        const withoutTemp = current.filter((item) => item.id !== tempId);
        return withoutTemp.some((item) => item.id === result.data.id) ? withoutTemp : [result.data, ...withoutTemp];
      });
      mountedIds.current?.add(result.data.id);
      refreshOne(targetId);
    } else {
      setMessages((current) => current.map((item) => (item.id === tempId ? { ...item, pending: false, failed: true } : item)));
      setSendError(result.message);
    }
    setIsSending(false);
  }

  const lastMineIndex = messages.findIndex((item) => item.senderId === userId && item.kind !== 'visit');
  const online = !!header?.otherUserId && presenceAvailable && isOnline(header.otherUserId);

  return (
    <KeyboardAvoidingView className="flex-1 bg-background" behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      {/* Header */}
      <View style={{ paddingTop: insets.top + 6 }} className="flex-row items-center gap-3 border-b border-border/60 px-3 pb-3">
        <Pressable
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/messages'))}
          hitSlop={8}
          accessibilityLabel="Retour"
          className="h-10 w-10 items-center justify-center rounded-full active:bg-muted">
          <ArrowLeft size={22} color={colors.foreground} />
        </Pressable>
        {header ? (
          <Pressable
            onPress={() => header.listingId && header.canOpenListing && router.push({ pathname: '/listing/[id]', params: { id: header.listingId } })}
            disabled={!header.canOpenListing}
            accessibilityRole="button"
            accessibilityLabel={header.canOpenListing ? `Voir l’annonce ${header.subtitle}` : header.name}
            className="flex-1 flex-row items-center gap-3 active:opacity-70">
            <UserAvatar name={header.name} avatarUrl={header.avatarUrl} size={42} online={online} />
            <View className="flex-1">
              <Text numberOfLines={1} className="text-base font-semibold text-foreground">
                {header.name}
              </Text>
              <Text numberOfLines={1} className="text-xs text-muted-foreground">
                {online ? 'En ligne · ' : ''}
                {header.subtitle}
              </Text>
            </View>
            {header.canOpenListing && <ChevronRight size={18} color={colors.mutedForeground} />}
          </Pressable>
        ) : (
          <View className="h-11 flex-1" />
        )}
      </View>

      {/* Messages */}
      {isLoading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator color={colors.primary} />
        </View>
      ) : loadError ? (
        <View className="flex-1 items-center justify-center gap-3 px-10">
          <Text className="text-center text-sm text-muted-foreground">{loadError}</Text>
          <Pressable onPress={() => setReloadKey((key) => key + 1)} className="rounded-full bg-muted px-5 py-2.5">
            <Text className="font-semibold text-foreground">Réessayer</Text>
          </Pressable>
        </View>
      ) : (
        <FlatList
          data={messages}
          inverted
          keyExtractor={(item) => item.id}
          onEndReached={loadOlder}
          onEndReachedThreshold={0.4}
          keyboardDismissMode="interactive"
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingHorizontal: 14, paddingVertical: 12, flexGrow: 1 }}
          ListFooterComponent={isLoadingOlder ? <ActivityIndicator style={{ marginVertical: 12 }} color={colors.primary} /> : undefined}
          ListEmptyComponent={
            <View className="flex-1 items-center justify-center px-8" style={{ transform: [{ scaleY: -1 }] }}>
              <Text className="text-center text-sm text-muted-foreground">
                Présentez-vous et posez vos questions sur le logement. Rien n’est envoyé tant que vous n’appuyez pas sur la flèche.
              </Text>
            </View>
          }
          renderItem={({ item, index }) => {
            const mine = item.senderId === userId;
            const older = messages[index + 1];
            const newer = messages[index - 1];
            const showDay = !older || !sameDay(older.createdAt, item.createdAt);
            const groupedWithNewer = newer && newer.senderId === item.senderId && sameDay(newer.createdAt, item.createdAt);
            const isNew = !mountedIds.current?.has(item.id);
            const bubble = item.kind === 'visit' ? (
              <View>
                {showDay && (
                  <Text className="my-3 self-center rounded-full bg-muted px-3 py-1 text-[11px] font-medium text-muted-foreground">
                    {formatDayLabel(item.createdAt)}
                  </Text>
                )}
                <VisitChatCard visitId={item.visitId} body={item.body} createdAt={item.createdAt} />
              </View>
            ) : (
              <View>
                {showDay && (
                  <Text className="my-3 self-center rounded-full bg-muted px-3 py-1 text-[11px] font-medium text-muted-foreground">
                    {formatDayLabel(item.createdAt)}
                  </Text>
                )}
                <Pressable
                  disabled={!item.failed}
                  onPress={() => send(item.body, item.id)}
                  className={`max-w-[80%] ${mine ? 'self-end' : 'self-start'} ${groupedWithNewer ? 'mb-1' : 'mb-2.5'}`}>
                  <View
                    className={`rounded-[20px] px-3.5 py-2.5 ${mine ? 'rounded-br-md bg-primary' : 'rounded-bl-md bg-muted'} ${
                      item.pending ? 'opacity-70' : ''
                    }`}>
                    <Text className={`text-[15px] leading-5 ${mine ? 'text-primary-foreground' : 'text-foreground'}`}>{item.body}</Text>
                    <Text className={`mt-1 self-end text-[10px] ${mine ? 'text-primary-foreground/75' : 'text-muted-foreground'}`}>
                      {new Date(item.createdAt).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}
                    </Text>
                  </View>
                  {item.failed ? (
                    <View className="mt-1 flex-row items-center gap-1 self-end">
                      <AlertCircle size={12} color={colors.destructive} />
                      <Text className="text-[11px] text-destructive">Non envoyé · toucher pour réessayer</Text>
                    </View>
                  ) : (
                    mine &&
                    index === lastMineIndex && (
                      <Text className="mt-1 self-end text-[11px] text-muted-foreground">
                        {item.pending ? 'Envoi…' : item.readAt ? 'Vu' : 'Envoyé'}
                      </Text>
                    )
                  )}
                </Pressable>
              </View>
            );
            return isNew && !reduced ? (
              <Animated.View entering={FadeIn.duration(200)} layout={LinearTransition.duration(200)}>
                {bubble}
              </Animated.View>
            ) : (
              bubble
            );
          }}
        />
      )}

      {/* Composer */}
      {sendError && <Text className="px-5 pb-1 text-xs text-destructive">{sendError}</Text>}
      <View style={{ paddingBottom: Math.max(insets.bottom, 10) }} className="flex-row items-end gap-2 border-t border-border/60 px-3 pt-2.5">
        <TextInput
          value={draft}
          onChangeText={setDraft}
          placeholder="Écrire un message…"
          placeholderTextColor={colors.mutedForeground}
          multiline
          maxLength={MAX_MESSAGE_LENGTH}
          className="max-h-32 min-h-[44px] flex-1 rounded-[22px] bg-muted px-4 py-3 text-[15px] text-foreground"
          accessibilityLabel="Message"
        />
        <Pressable
          onPress={() => send(draft)}
          disabled={!draft.trim() || isSending || (!conversationId && !params.listingId)}
          accessibilityRole="button"
          accessibilityLabel="Envoyer"
          className={`h-11 w-11 items-center justify-center rounded-full ${draft.trim() ? 'bg-primary' : 'bg-muted'} active:opacity-80`}>
          <ArrowUp size={20} color={draft.trim() ? colors.primaryForeground : colors.mutedForeground} strokeWidth={2.4} />
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}
