import {
  fetchConversation,
  fetchConversations,
  markConversationRead,
  updateConversationState,
  type ConversationStatePatch,
  type ConversationSummary,
  type Result,
} from '@/lib/messages';
import { supabase } from '@/lib/supabase';
import { useSession } from '@/providers/session-provider';
import type { RealtimeChannel } from '@supabase/supabase-js';
import * as React from 'react';
import { AppState } from 'react-native';

type LoadStatus = 'idle' | 'loading' | 'ready' | 'error';

type MessagesContextValue = {
  conversations: ConversationSummary[];
  status: LoadStatus;
  error: string | null;
  /** True after the first successful load: list animations play only once. */
  hasLoadedOnce: boolean;
  /** Unread messages outside archived conversations: the badge on the Messages tab. */
  unreadTotal: number;
  userId: string | null;
  refresh: () => Promise<void>;
  refreshOne: (conversationId: string) => Promise<void>;
  markRead: (conversationId: string) => void;
  setState: (conversationId: string, patch: ConversationStatePatch) => Promise<Result<null>>;
  /** Online status from Supabase Realtime Presence. Unknown users are "not online", never guessed. */
  isOnline: (userId: string) => boolean;
  presenceAvailable: boolean;
};

const MessagesContext = React.createContext<MessagesContextValue | null>(null);

function sortConversations(list: ConversationSummary[]): ConversationSummary[] {
  return [...list].sort((a, b) => {
    if (!!a.pinnedAt !== !!b.pinnedAt) return a.pinnedAt ? -1 : 1;
    return b.lastMessageAt.localeCompare(a.lastMessageAt);
  });
}

/**
 * One shared source for the conversation list, the Messages tab badge and online status.
 * Realtime: a new message or a read receipt refreshes only the conversation concerned.
 */
function MessagesProvider({ children }: { children: React.ReactNode }) {
  const { session } = useSession();
  const userId = session?.user.id ?? null;
  const [conversations, setConversations] = React.useState<ConversationSummary[]>([]);
  const [status, setStatus] = React.useState<LoadStatus>('idle');
  const [error, setError] = React.useState<string | null>(null);
  const [hasLoadedOnce, setHasLoadedOnce] = React.useState(false);
  const [onlineIds, setOnlineIds] = React.useState<Set<string>>(() => new Set());
  const [presenceAvailable, setPresenceAvailable] = React.useState(false);

  const refresh = React.useCallback(async () => {
    if (!userId) return;
    setStatus((current) => (current === 'ready' ? current : 'loading'));
    const result = await fetchConversations();
    if (result.ok) {
      setConversations(sortConversations(result.data));
      setStatus('ready');
      setError(null);
      setHasLoadedOnce(true);
    } else {
      setStatus((current) => (current === 'ready' ? current : 'error'));
      setError(result.message);
    }
  }, [userId]);

  const refreshOne = React.useCallback(async (conversationId: string) => {
    const result = await fetchConversation(conversationId);
    if (!result.ok) return;
    setConversations((current) => {
      const others = current.filter((item) => item.id !== conversationId);
      return sortConversations(result.data ? [...others, result.data] : others);
    });
  }, []);

  // Reset when the account changes, then load.
  React.useEffect(() => {
    setConversations([]);
    setHasLoadedOnce(false);
    setError(null);
    setStatus('idle');
    if (userId) refresh();
  }, [userId, refresh]);

  // Realtime: new messages and read receipts of the user's conversations (RLS filters the stream).
  React.useEffect(() => {
    if (!userId) return;
    let wasSubscribed = false;
    const channel = supabase
      .channel(`messages-list:${userId}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, (payload) => {
        const conversationId = (payload.new as { conversation_id?: string }).conversation_id;
        if (conversationId) refreshOne(conversationId);
      })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'messages' }, (payload) => {
        const conversationId = (payload.new as { conversation_id?: string }).conversation_id;
        if (conversationId) refreshOne(conversationId);
      })
      .subscribe((state) => {
        if (state === 'SUBSCRIBED') {
          // Reconnected after a network loss: catch up on what was missed.
          if (wasSubscribed) refresh();
          wasSubscribed = true;
        }
      });
    return () => {
      supabase.removeChannel(channel);
    };
  }, [userId, refresh, refreshOne]);

  // Back to the app: sync (messages may have arrived while it was in the background).
  React.useEffect(() => {
    if (!userId) return;
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') refresh();
    });
    return () => subscription.remove();
  }, [userId, refresh]);

  // Presence: each signed-in user announces itself while the app is open.
  React.useEffect(() => {
    if (!userId) {
      setOnlineIds(new Set());
      setPresenceAvailable(false);
      return;
    }
    let channel: RealtimeChannel | null = supabase.channel('presence:online', { config: { presence: { key: userId } } });
    const sync = () => {
      if (!channel) return;
      setOnlineIds(new Set(Object.keys(channel.presenceState())));
    };
    channel
      .on('presence', { event: 'sync' }, sync)
      .subscribe(async (state) => {
        if (state === 'SUBSCRIBED' && channel) {
          setPresenceAvailable(true);
          if (AppState.currentState === 'active') await channel.track({ online_at: new Date().toISOString() });
        } else if (state === 'CHANNEL_ERROR' || state === 'TIMED_OUT') {
          setPresenceAvailable(false);
        }
      });
    const appState = AppState.addEventListener('change', (state) => {
      if (!channel) return;
      if (state === 'active') channel.track({ online_at: new Date().toISOString() });
      else channel.untrack();
    });
    return () => {
      appState.remove();
      const current = channel;
      channel = null;
      if (current) {
        current.untrack();
        supabase.removeChannel(current);
      }
    };
  }, [userId]);

  const markRead = React.useCallback((conversationId: string) => {
    setConversations((current) =>
      current.map((item) => (item.id === conversationId ? { ...item, unreadCount: 0, markedUnread: false } : item))
    );
    markConversationRead(conversationId);
  }, []);

  const conversationsRef = React.useRef(conversations);
  conversationsRef.current = conversations;

  /** Optimistic: the list changes at once and goes back if the server refuses. */
  const setState = React.useCallback(
    async (conversationId: string, patch: ConversationStatePatch): Promise<Result<null>> => {
      if (!userId) return { ok: false, message: 'Connectez-vous pour gérer vos conversations.' };
      const previous = conversationsRef.current;
      setConversations((current) => {
        if (patch.hidden_at) return current.filter((item) => item.id !== conversationId);
        return sortConversations(
          current.map((item) =>
            item.id !== conversationId
              ? item
              : {
                  ...item,
                  archivedAt: patch.archived_at !== undefined ? patch.archived_at : item.archivedAt,
                  pinnedAt: patch.pinned_at !== undefined ? patch.pinned_at : item.pinnedAt,
                  markedUnread: patch.marked_unread !== undefined ? patch.marked_unread : item.markedUnread,
                }
          )
        );
      });
      const result = await updateConversationState(conversationId, userId, patch);
      if (!result.ok) setConversations(previous);
      return result;
    },
    [userId]
  );

  const unreadTotal = React.useMemo(
    () =>
      conversations.reduce(
        (sum, item) => (item.archivedAt ? sum : sum + item.unreadCount + (item.markedUnread && item.unreadCount === 0 ? 1 : 0)),
        0
      ),
    [conversations]
  );

  const isOnline = React.useCallback((id: string) => onlineIds.has(id), [onlineIds]);

  const value = React.useMemo<MessagesContextValue>(
    () => ({
      conversations,
      status,
      error,
      hasLoadedOnce,
      unreadTotal,
      userId,
      refresh,
      refreshOne,
      markRead,
      setState,
      isOnline,
      presenceAvailable,
    }),
    [conversations, status, error, hasLoadedOnce, unreadTotal, userId, refresh, refreshOne, markRead, setState, isOnline, presenceAvailable]
  );

  return <MessagesContext.Provider value={value}>{children}</MessagesContext.Provider>;
}

function useMessages(): MessagesContextValue {
  const context = React.useContext(MessagesContext);
  if (!context) throw new Error('useMessages must be used inside MessagesProvider.');
  return context;
}

export { MessagesProvider, useMessages };
