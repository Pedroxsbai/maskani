-- Messaging between tenants and owners, about a listing.
-- Non-destructive: only creates new tables, functions, policies and indexes.
-- Run it once in the Supabase SQL Editor, after 20261217000000_search_map_location.sql.
--
-- Model (follows types/conversation.ts and types/message.ts):
--   conversations              one per (listing, tenant); the owner comes from the listing
--   messages                   text messages; read_at is set when the recipient opens the chat
--   conversation_user_state    each user's own settings: archived, pinned, marked unread,
--                              removed from my list. Never shared with the other person.
-- Nobody can delete a message: removing a conversation only hides it from your own list.

-- ---------------------------------------------------------------------------
-- 1. Tables
-- ---------------------------------------------------------------------------
create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  -- Kept when the listing is deleted, so the history stays readable.
  listing_id uuid references public.listings(id) on delete set null,
  tenant_id uuid not null references public.profiles(id) on delete cascade,
  owner_id uuid not null references public.profiles(id) on delete cascade,
  last_message_at timestamptz,
  created_at timestamptz not null default now(),
  check (tenant_id <> owner_id)
);

-- One conversation per listing and tenant: "Contacter" always reopens the same one.
create unique index if not exists conversations_listing_tenant_key
  on public.conversations (listing_id, tenant_id) where listing_id is not null;
create index if not exists conversations_tenant_idx on public.conversations (tenant_id, last_message_at desc);
create index if not exists conversations_owner_idx on public.conversations (owner_id, last_message_at desc);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists messages_conversation_idx on public.messages (conversation_id, created_at desc);
-- Fast unread counts: only unread rows are indexed.
create index if not exists messages_unread_idx on public.messages (conversation_id, sender_id) where read_at is null;

create table if not exists public.conversation_user_state (
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  archived_at timestamptz,
  pinned_at timestamptz,
  marked_unread boolean not null default false,
  -- "Supprimer de ma liste": hides the conversation and older messages for this user only.
  -- A newer message makes the conversation reappear.
  hidden_at timestamptz,
  primary key (conversation_id, user_id)
);

-- ---------------------------------------------------------------------------
-- 2. Helpers
-- ---------------------------------------------------------------------------
create or replace function public.is_conversation_participant(p_conversation_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.conversations c
    where c.id = p_conversation_id
      and (select auth.uid()) in (c.tenant_id, c.owner_id)
  );
$$;

-- New message: move the conversation to the top for both people.
create or replace function public.touch_conversation_on_message()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.conversations set last_message_at = new.created_at where id = new.conversation_id;
  -- The sender has obviously read the conversation.
  update public.conversation_user_state set marked_unread = false
    where conversation_id = new.conversation_id and user_id = new.sender_id;
  return new;
end;
$$;

drop trigger if exists messages_touch_conversation on public.messages;
create trigger messages_touch_conversation
  after insert on public.messages
  for each row execute function public.touch_conversation_on_message();

-- ---------------------------------------------------------------------------
-- 3. Row Level Security: each user only reaches the conversations they take part in
-- ---------------------------------------------------------------------------
alter table public.conversations enable row level security;
alter table public.messages enable row level security;
alter table public.conversation_user_state enable row level security;

drop policy if exists "Participants can read their conversations" on public.conversations;
create policy "Participants can read their conversations"
  on public.conversations for select
  to authenticated
  using ((select auth.uid()) in (tenant_id, owner_id));
-- No insert/update/delete policy: conversations are created only by start_conversation().

drop policy if exists "Participants can read messages" on public.messages;
create policy "Participants can read messages"
  on public.messages for select
  to authenticated
  using (public.is_conversation_participant(conversation_id));

drop policy if exists "Participants can send messages" on public.messages;
create policy "Participants can send messages"
  on public.messages for insert
  to authenticated
  with check (
    sender_id = (select auth.uid())
    and read_at is null
    and public.is_conversation_participant(conversation_id)
  );
-- No update/delete policy: messages cannot be edited or deleted by clients.
-- read_at is set only through mark_conversation_read().

drop policy if exists "Users can read their conversation settings" on public.conversation_user_state;
create policy "Users can read their conversation settings"
  on public.conversation_user_state for select
  to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "Users can create their conversation settings" on public.conversation_user_state;
create policy "Users can create their conversation settings"
  on public.conversation_user_state for insert
  to authenticated
  with check (user_id = (select auth.uid()) and public.is_conversation_participant(conversation_id));

drop policy if exists "Users can change their conversation settings" on public.conversation_user_state;
create policy "Users can change their conversation settings"
  on public.conversation_user_state for update
  to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and public.is_conversation_participant(conversation_id));

-- Supabase grants new tables to anon and authenticated by default: keep only what is needed.
revoke all on public.conversations, public.messages, public.conversation_user_state from anon, authenticated;
grant select on public.conversations to authenticated;
grant select on public.messages to authenticated;
grant insert (conversation_id, sender_id, body) on public.messages to authenticated;
grant select on public.conversation_user_state to authenticated;
grant insert (conversation_id, user_id, archived_at, pinned_at, marked_unread, hidden_at)
  on public.conversation_user_state to authenticated;
grant update (archived_at, pinned_at, marked_unread, hidden_at)
  on public.conversation_user_state to authenticated;

-- ---------------------------------------------------------------------------
-- 4. Functions called by the app
-- ---------------------------------------------------------------------------

-- Returns the conversation of the signed-in tenant about a listing, creating it if needed.
-- Called when the first message is sent: just opening a listing creates nothing.
create or replace function public.start_conversation(p_listing_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  listing_owner uuid;
  conversation uuid;
begin
  if me is null then
    raise exception 'Connexion requise.' using errcode = '28000';
  end if;

  select id into conversation from public.conversations
    where listing_id = p_listing_id and tenant_id = me;
  if conversation is not null then
    return conversation;
  end if;

  select l.owner_id into listing_owner from public.listings l
    where l.id = p_listing_id and l.status = 'published';
  if listing_owner is null then
    raise exception 'Cette annonce n''est plus disponible.' using errcode = 'P0002';
  end if;
  if listing_owner = me then
    raise exception 'Vous ne pouvez pas vous écrire à vous-même.' using errcode = '22023';
  end if;

  insert into public.conversations (listing_id, tenant_id, owner_id)
    values (p_listing_id, me, listing_owner)
    on conflict (listing_id, tenant_id) where listing_id is not null do nothing
    returning id into conversation;

  if conversation is null then
    -- Created at the same moment by another device of the same user.
    select id into conversation from public.conversations
      where listing_id = p_listing_id and tenant_id = me;
  end if;
  return conversation;
end;
$$;

-- Marks the messages received in a conversation as read (the sender then sees "Vu").
create or replace function public.mark_conversation_read(p_conversation_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
begin
  if not public.is_conversation_participant(p_conversation_id) then
    raise exception 'Conversation introuvable.' using errcode = '42501';
  end if;
  update public.messages set read_at = now()
    where conversation_id = p_conversation_id and sender_id <> me and read_at is null;
  update public.conversation_user_state set marked_unread = false
    where conversation_id = p_conversation_id and user_id = me;
end;
$$;

-- The signed-in user's conversation list in ONE request: other person (name and photo only),
-- listing summary, last message, unread count and personal settings.
-- profiles stay private: only the name and photo of people you talk with are returned.
-- p_conversation_id: refresh a single row (used when a message arrives in real time).
create or replace function public.get_my_conversations(p_conversation_id uuid default null)
returns table (
  id uuid,
  listing_id uuid,
  listing_title text,
  listing_property_type text,
  listing_city text,
  listing_neighbourhood text,
  listing_status text,
  i_am_owner boolean,
  other_user_id uuid,
  other_full_name text,
  other_avatar_url text,
  last_message_id uuid,
  last_message_body text,
  last_message_sender_id uuid,
  last_message_read_at timestamptz,
  last_message_at timestamptz,
  unread_count integer,
  archived_at timestamptz,
  pinned_at timestamptz,
  marked_unread boolean,
  created_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    c.id,
    c.listing_id,
    l.title,
    l.property_type,
    l.city,
    l.neighbourhood,
    l.status,
    c.owner_id = (select auth.uid()),
    other.id,
    other.full_name,
    other.avatar_url,
    last_message.id,
    last_message.body,
    last_message.sender_id,
    last_message.read_at,
    coalesce(last_message.created_at, c.created_at),
    (
      select count(*)::integer from public.messages m
      where m.conversation_id = c.id
        and m.sender_id <> (select auth.uid())
        and m.read_at is null
        and (s.hidden_at is null or m.created_at > s.hidden_at)
    ),
    s.archived_at,
    s.pinned_at,
    coalesce(s.marked_unread, false),
    c.created_at
  from public.conversations c
  join public.profiles other
    on other.id = case when c.owner_id = (select auth.uid()) then c.tenant_id else c.owner_id end
  left join public.listings l on l.id = c.listing_id
  left join public.conversation_user_state s
    on s.conversation_id = c.id and s.user_id = (select auth.uid())
  left join lateral (
    select m.id, m.body, m.sender_id, m.read_at, m.created_at
    from public.messages m
    where m.conversation_id = c.id
      and (s.hidden_at is null or m.created_at > s.hidden_at)
    order by m.created_at desc
    limit 1
  ) last_message on true
  where (select auth.uid()) in (c.tenant_id, c.owner_id)
    and (p_conversation_id is null or c.id = p_conversation_id)
    -- Conversations without any visible message are not listed (removed, or never written to).
    and last_message.id is not null
  order by coalesce(last_message.created_at, c.created_at) desc;
$$;

-- Ids of the user's conversations containing a message that matches the text.
create or replace function public.search_my_conversations(p_query text)
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select distinct m.conversation_id
  from public.messages m
  join public.conversations c on c.id = m.conversation_id
  left join public.conversation_user_state s
    on s.conversation_id = c.id and s.user_id = (select auth.uid())
  where (select auth.uid()) in (c.tenant_id, c.owner_id)
    and char_length(btrim(p_query)) >= 2
    and m.body ilike '%' || replace(replace(replace(btrim(p_query), '\', '\\'), '%', '\%'), '_', '\_') || '%'
    and (s.hidden_at is null or m.created_at > s.hidden_at)
  limit 200;
$$;

revoke execute on function public.is_conversation_participant(uuid) from public, anon;
revoke execute on function public.touch_conversation_on_message() from public, anon, authenticated;
revoke execute on function public.start_conversation(uuid) from public, anon;
revoke execute on function public.mark_conversation_read(uuid) from public, anon;
revoke execute on function public.get_my_conversations(uuid) from public, anon;
revoke execute on function public.search_my_conversations(text) from public, anon;
grant execute on function public.is_conversation_participant(uuid) to authenticated;
grant execute on function public.start_conversation(uuid) to authenticated;
grant execute on function public.mark_conversation_read(uuid) to authenticated;
grant execute on function public.get_my_conversations(uuid) to authenticated;
grant execute on function public.search_my_conversations(text) to authenticated;

-- ---------------------------------------------------------------------------
-- 5. Realtime: new messages and read receipts reach the app instantly.
--    Supabase Realtime applies the RLS policies above: you only receive your own conversations.
-- ---------------------------------------------------------------------------
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1 from pg_publication_tables
       where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'messages'
     ) then
    alter publication supabase_realtime add table public.messages;
  end if;
end;
$$;
