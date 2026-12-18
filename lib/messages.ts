import { PROPERTY_TYPE_LABELS } from '@/lib/listing-form';
import { supabase } from '@/lib/supabase';
import type { Message } from '@/types/message';
import type { PropertyType } from '@/types/listing';
import type { PostgrestError } from '@supabase/supabase-js';

type Result<T> = { ok: true; data: T } | { ok: false; message: string };

/** One row of the conversation list, as returned by get_my_conversations() (one request for all). */
type ConversationSummary = {
  id: string;
  listingId: string | null;
  listingTitle: string | null;
  listingPropertyType: PropertyType | null;
  listingCity: string | null;
  listingNeighbourhood: string | null;
  listingStatus: 'draft' | 'published' | 'rented' | null;
  iAmOwner: boolean;
  otherUserId: string;
  otherFullName: string;
  otherAvatarUrl: string | null;
  lastMessageId: string;
  lastMessageBody: string;
  lastMessageSenderId: string;
  lastMessageReadAt: string | null;
  lastMessageAt: string;
  unreadCount: number;
  archivedAt: string | null;
  pinnedAt: string | null;
  markedUnread: boolean;
};

/** Settings each user keeps for themselves (conversation_user_state). */
type ConversationStatePatch = Partial<{
  archived_at: string | null;
  pinned_at: string | null;
  marked_unread: boolean;
  hidden_at: string | null;
}>;

type ConversationRow = {
  id: string;
  listing_id: string | null;
  listing_title: string | null;
  listing_property_type: string | null;
  listing_city: string | null;
  listing_neighbourhood: string | null;
  listing_status: string | null;
  i_am_owner: boolean;
  other_user_id: string;
  other_full_name: string;
  other_avatar_url: string | null;
  last_message_id: string;
  last_message_body: string;
  last_message_sender_id: string;
  last_message_read_at: string | null;
  last_message_at: string;
  unread_count: number;
  archived_at: string | null;
  pinned_at: string | null;
  marked_unread: boolean;
};

type MessageRow = {
  kind?: 'text' | 'visit';
  visit_id?: string | null;
  id: string;
  conversation_id: string;
  sender_id: string;
  body: string;
  read_at: string | null;
  created_at: string;
};

// '*': also returns kind / visit_id once the visits migration is applied, without failing before.
const MESSAGE_COLUMNS = '*';
const MESSAGES_PAGE_SIZE = 40;
const MAX_MESSAGE_LENGTH = 2000;

function toError(error: PostgrestError | null | undefined, fallback: string): string {
  // Missing function or table: the messaging migration has not been applied yet.
  if (error?.code === 'PGRST202' || error?.code === '42P01' || error?.code === '42883') {
    return 'La messagerie n’est pas encore activée sur le serveur.';
  }
  if (error?.code === 'P0002' || error?.code === '22023') return error.message;
  if (error?.message?.toLowerCase().includes('network')) return 'Connexion impossible. Vérifiez votre accès à Internet.';
  return fallback;
}

function toSummary(row: ConversationRow): ConversationSummary {
  return {
    id: row.id,
    listingId: row.listing_id,
    listingTitle: row.listing_title,
    listingPropertyType: (row.listing_property_type as PropertyType | null) ?? null,
    listingCity: row.listing_city,
    listingNeighbourhood: row.listing_neighbourhood,
    listingStatus: (row.listing_status as ConversationSummary['listingStatus']) ?? null,
    iAmOwner: row.i_am_owner,
    otherUserId: row.other_user_id,
    otherFullName: row.other_full_name?.trim() || 'Utilisateur',
    otherAvatarUrl: row.other_avatar_url,
    lastMessageId: row.last_message_id,
    lastMessageBody: row.last_message_body,
    lastMessageSenderId: row.last_message_sender_id,
    lastMessageReadAt: row.last_message_read_at,
    lastMessageAt: row.last_message_at,
    unreadCount: row.unread_count ?? 0,
    archivedAt: row.archived_at,
    pinnedAt: row.pinned_at,
    markedUnread: row.marked_unread ?? false,
  };
}

/** A chat message; kind 'visit' is a visit card written by the database (request, confirmation…). */
type ChatMessageData = Message & { kind: 'text' | 'visit'; visitId: string | null };

function toMessage(row: MessageRow): ChatMessageData {
  return {
    kind: row.kind ?? 'text',
    visitId: row.visit_id ?? null,
    id: row.id,
    conversationId: row.conversation_id,
    senderId: row.sender_id,
    body: row.body,
    readAt: row.read_at,
    createdAt: row.created_at,
  };
}

async function fetchConversations(): Promise<Result<ConversationSummary[]>> {
  const { data, error } = await supabase.rpc('get_my_conversations');
  if (error) return { ok: false, message: toError(error, 'Impossible de charger vos conversations.') };
  return { ok: true, data: ((data ?? []) as ConversationRow[]).map(toSummary) };
}

/** Refreshes a single conversation (null when it is no longer visible to the user). */
async function fetchConversation(conversationId: string): Promise<Result<ConversationSummary | null>> {
  const { data, error } = await supabase.rpc('get_my_conversations', { p_conversation_id: conversationId });
  if (error) return { ok: false, message: toError(error, 'Impossible de charger la conversation.') };
  const rows = (data ?? []) as ConversationRow[];
  return { ok: true, data: rows[0] ? toSummary(rows[0]) : null };
}

/** Conversations whose messages contain the text (searched on the server, RLS-safe). */
async function searchConversationIds(query: string): Promise<Result<string[]>> {
  const { data, error } = await supabase.rpc('search_my_conversations', { p_query: query });
  if (error) return { ok: false, message: toError(error, 'Recherche impossible.') };
  return { ok: true, data: (data ?? []) as string[] };
}

/** Existing conversation of the signed-in tenant about a listing, without creating anything. */
async function findConversationForListing(listingId: string, tenantId: string): Promise<string | null> {
  const { data } = await supabase
    .from('conversations')
    .select('id')
    .eq('listing_id', listingId)
    .eq('tenant_id', tenantId)
    .maybeSingle();
  return (data?.id as string | undefined) ?? null;
}

/** Returns the conversation about the listing, creating it (called on the first message only). */
async function startConversation(listingId: string): Promise<Result<string>> {
  const { data, error } = await supabase.rpc('start_conversation', { p_listing_id: listingId });
  if (error || !data) return { ok: false, message: toError(error, 'Impossible de contacter le propriétaire.') };
  return { ok: true, data: data as string };
}

async function sendMessage(conversationId: string, senderId: string, body: string): Promise<Result<ChatMessageData>> {
  const text = body.trim().slice(0, MAX_MESSAGE_LENGTH);
  if (!text) return { ok: false, message: 'Le message est vide.' };
  const { data, error } = await supabase
    .from('messages')
    .insert({ conversation_id: conversationId, sender_id: senderId, body: text })
    .select(MESSAGE_COLUMNS)
    .single();
  if (error || !data) return { ok: false, message: toError(error, 'Le message n’a pas pu être envoyé.') };
  return { ok: true, data: toMessage(data as MessageRow) };
}

/** Messages newest first, 40 at a time. `before`: load older messages than this date. */
async function fetchMessages(
  conversationId: string,
  options: { before?: string; after?: string | null } = {}
): Promise<Result<{ items: ChatMessageData[]; hasMore: boolean }>> {
  let request = supabase
    .from('messages')
    .select(MESSAGE_COLUMNS)
    .eq('conversation_id', conversationId)
    .order('created_at', { ascending: false })
    .limit(MESSAGES_PAGE_SIZE);
  if (options.before) request = request.lt('created_at', options.before);
  if (options.after) request = request.gt('created_at', options.after);
  const { data, error } = await request;
  if (error) return { ok: false, message: toError(error, 'Impossible de charger les messages.') };
  const items = ((data ?? []) as MessageRow[]).map(toMessage);
  return { ok: true, data: { items, hasMore: items.length === MESSAGES_PAGE_SIZE } };
}

async function markConversationRead(conversationId: string): Promise<void> {
  await supabase.rpc('mark_conversation_read', { p_conversation_id: conversationId });
}

/** When the user removed the conversation from their list (older messages stay hidden for them). */
async function fetchHiddenAt(conversationId: string, userId: string): Promise<string | null> {
  const { data } = await supabase
    .from('conversation_user_state')
    .select('hidden_at')
    .eq('conversation_id', conversationId)
    .eq('user_id', userId)
    .maybeSingle();
  return (data?.hidden_at as string | null | undefined) ?? null;
}

async function updateConversationState(
  conversationId: string,
  userId: string,
  patch: ConversationStatePatch
): Promise<Result<null>> {
  const { error } = await supabase
    .from('conversation_user_state')
    .upsert({ conversation_id: conversationId, user_id: userId, ...patch }, { onConflict: 'conversation_id,user_id' });
  if (error) return { ok: false, message: toError(error, 'La modification n’a pas pu être enregistrée.') };
  return { ok: true, data: null };
}

// ---------------------------------------------------------------------------
// Display helpers
// ---------------------------------------------------------------------------

function startOfDay(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

/** "14:35" today, "Hier", weekday this week, then "12/11" or "12/11/25". */
function formatConversationTime(iso: string, now = new Date()): string {
  const date = new Date(iso);
  const days = Math.round((startOfDay(now) - startOfDay(date)) / 86_400_000);
  if (days <= 0) return date.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  if (days === 1) return 'Hier';
  if (days < 7) {
    const weekday = date.toLocaleDateString('fr-FR', { weekday: 'short' }).replace('.', '');
    return weekday.charAt(0).toUpperCase() + weekday.slice(1);
  }
  return date.toLocaleDateString('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    ...(date.getFullYear() === now.getFullYear() ? {} : { year: '2-digit' }),
  });
}

/** Separator label in the chat: "Aujourd'hui", "Hier" or "12 novembre". */
function formatDayLabel(iso: string, now = new Date()): string {
  const date = new Date(iso);
  const days = Math.round((startOfDay(now) - startOfDay(date)) / 86_400_000);
  if (days <= 0) return 'Aujourd’hui';
  if (days === 1) return 'Hier';
  return date.toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'long',
    ...(date.getFullYear() === now.getFullYear() ? {} : { year: 'numeric' }),
  });
}

/** "Appartement · Al Qods, Oujda", or a notice when the listing is gone or unavailable. */
function listingLine(conversation: ConversationSummary): string {
  if (!conversation.listingId || !conversation.listingTitle) return 'Annonce supprimée';
  const type = conversation.listingPropertyType ? PROPERTY_TYPE_LABELS[conversation.listingPropertyType] : null;
  const place = [conversation.listingNeighbourhood, conversation.listingCity].filter(Boolean).join(', ');
  const base = [type, place].filter(Boolean).join(' · ') || conversation.listingTitle;
  if (conversation.listingStatus === 'rented') return `${base} · Loué`;
  if (conversation.listingStatus !== 'published') return `${base} · Indisponible`;
  return base;
}

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return (parts.slice(0, 2).map((part) => part[0]?.toUpperCase() ?? '').join('') || '?').slice(0, 2);
}

function firstNameOf(name: string): string {
  return name.trim().split(/\s+/)[0] || name;
}

const FEMININE_TYPES: PropertyType[] = ['house', 'villa', 'room', 'shared'];

/** Editable message suggested when a tenant contacts an owner. Never sent automatically. */
function contactMessageFor(propertyType: PropertyType): string {
  const label = PROPERTY_TYPE_LABELS[propertyType].toLowerCase();
  const feminine = FEMININE_TYPES.includes(propertyType);
  return `Bonjour, je suis intéressé par votre ${label}. ${feminine ? 'Est-elle' : 'Est-il'} toujours disponible ?`;
}

export {
  MAX_MESSAGE_LENGTH,
  contactMessageFor,
  fetchConversation,
  fetchConversations,
  fetchHiddenAt,
  fetchMessages,
  findConversationForListing,
  firstNameOf,
  formatConversationTime,
  formatDayLabel,
  initialsOf,
  listingLine,
  markConversationRead,
  searchConversationIds,
  sendMessage,
  startConversation,
  updateConversationState,
};
export type { ChatMessageData, ConversationStatePatch, ConversationSummary, Result };
