-- Property visits: requests, confirmations, reschedules, owner availability,
-- private tenant reviews and visit cards in the chat.
-- Non-destructive: creates new tables, functions and policies, and adds two columns to messages.
-- Run it once in the Supabase SQL Editor, after 20261218000000_messaging.sql.
--
-- All times are stored as timestamptz (an exact instant) and interpreted in Africa/Casablanca.
-- Clients never write visits directly: every change goes through request_visit() or visit_action(),
-- which check who may do what, and the database refuses two overlapping confirmed visits
-- (exclusion constraints), even when two requests are accepted at the same moment.

create extension if not exists btree_gist with schema extensions;

-- ---------------------------------------------------------------------------
-- 1. Owner availability
-- ---------------------------------------------------------------------------
create table if not exists public.visit_settings (
  owner_id uuid primary key references public.profiles(id) on delete cascade,
  slot_minutes smallint not null default 30 check (slot_minutes in (15, 30, 45, 60)),
  buffer_minutes smallint not null default 0 check (buffer_minutes between 0 and 60),
  updated_at timestamptz not null default now()
);

-- Weekly recurring ranges. weekday: 1 = Monday ... 7 = Sunday (ISO). Times are Casablanca local time.
create table if not exists public.visit_availability (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  weekday smallint not null check (weekday between 1 and 7),
  start_time time not null,
  end_time time not null,
  check (start_time < end_time)
);
create index if not exists visit_availability_owner_idx on public.visit_availability (owner_id, weekday);

-- Days off (holidays, travel): no slot is offered that day.
create table if not exists public.visit_availability_exceptions (
  owner_id uuid not null references public.profiles(id) on delete cascade,
  day date not null,
  primary key (owner_id, day)
);

-- ---------------------------------------------------------------------------
-- 2. Visits
-- ---------------------------------------------------------------------------
create table if not exists public.visits (
  id uuid primary key default gen_random_uuid(),
  -- Kept when the listing is deleted, so the history stays readable.
  listing_id uuid references public.listings(id) on delete set null,
  tenant_id uuid not null references public.profiles(id) on delete cascade,
  owner_id uuid not null references public.profiles(id) on delete cascade,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  status text not null default 'pending' check (status in (
    'pending', 'confirmed', 'reschedule_requested', 'rejected', 'cancelled', 'completed', 'no_show'
  )),
  message text check (message is null or char_length(message) <= 500),
  -- Reason given when refusing or cancelling (optional).
  status_reason text check (status_reason is null or char_length(status_reason) <= 500),
  -- Reschedule: the current slot stays booked until the other person accepts the new one.
  proposed_starts_at timestamptz,
  proposed_ends_at timestamptz,
  proposed_by uuid references public.profiles(id) on delete set null,
  previous_status text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at > starts_at),
  check (tenant_id <> owner_id),
  check ((proposed_starts_at is null) = (proposed_ends_at is null))
);

-- The same owner (even on two listings) or the same tenant can never have two booked visits that overlap.
-- "Booked" = confirmed, or confirmed with a reschedule under discussion.
alter table public.visits drop constraint if exists visits_owner_no_overlap;
alter table public.visits add constraint visits_owner_no_overlap
  exclude using gist (owner_id with =, tstzrange(starts_at, ends_at, '[)') with &&)
  where (status in ('confirmed', 'reschedule_requested'));
alter table public.visits drop constraint if exists visits_tenant_no_overlap;
alter table public.visits add constraint visits_tenant_no_overlap
  exclude using gist (tenant_id with =, tstzrange(starts_at, ends_at, '[)') with &&)
  where (status in ('confirmed', 'reschedule_requested'));

-- One active request per tenant and listing.
create unique index if not exists visits_one_active_per_listing
  on public.visits (listing_id, tenant_id)
  where listing_id is not null and status in ('pending', 'confirmed', 'reschedule_requested');
create index if not exists visits_tenant_idx on public.visits (tenant_id, starts_at);
create index if not exists visits_owner_idx on public.visits (owner_id, starts_at);

drop trigger if exists visits_set_updated_at on public.visits;
create trigger visits_set_updated_at
  before update on public.visits
  for each row execute function public.set_updated_at();

-- Every important change, kept forever (who, when, from which status to which).
create table if not exists public.visit_status_history (
  id uuid primary key default gen_random_uuid(),
  visit_id uuid not null references public.visits(id) on delete cascade,
  actor_id uuid references public.profiles(id) on delete set null,
  action text not null,
  from_status text,
  to_status text not null,
  starts_at timestamptz not null,
  note text,
  created_at timestamptz not null default now()
);
create index if not exists visit_status_history_visit_idx on public.visit_status_history (visit_id, created_at);

-- Private evaluation written by the tenant after a completed visit. Never visible to the owner.
create table if not exists public.visit_reviews (
  visit_id uuid primary key references public.visits(id) on delete cascade,
  tenant_id uuid not null references public.profiles(id) on delete cascade,
  cleanliness smallint check (cleanliness between 1 and 5),
  condition smallint check (condition between 1 and 5),
  neighbourhood smallint check (neighbourhood between 1 and 5),
  safety smallint check (safety between 1 and 5),
  brightness smallint check (brightness between 1 and 5),
  soundproofing smallint check (soundproofing between 1 and 5),
  equipment smallint check (equipment between 1 and 5),
  value_for_money smallint check (value_for_money between 1 and 5),
  transport smallint check (transport between 1 and 5),
  overall smallint check (overall between 1 and 5),
  notes text check (notes is null or char_length(notes) <= 2000),
  pros text check (pros is null or char_length(pros) <= 1000),
  cons text check (cons is null or char_length(cons) <= 1000),
  decision text check (decision in ('interested', 'thinking', 'not_interested')),
  updated_at timestamptz not null default now()
);

-- Visit cards in the chat: a message can describe a visit event.
alter table public.messages
  add column if not exists kind text not null default 'text' check (kind in ('text', 'visit')),
  add column if not exists visit_id uuid references public.visits(id) on delete set null;

-- ---------------------------------------------------------------------------
-- 3. Row Level Security
-- ---------------------------------------------------------------------------
alter table public.visit_settings enable row level security;
alter table public.visit_availability enable row level security;
alter table public.visit_availability_exceptions enable row level security;
alter table public.visits enable row level security;
alter table public.visit_status_history enable row level security;
alter table public.visit_reviews enable row level security;

drop policy if exists "Owners read their visit settings" on public.visit_settings;
create policy "Owners read their visit settings" on public.visit_settings
  for select to authenticated using (owner_id = (select auth.uid()));

drop policy if exists "Owners read their availability" on public.visit_availability;
create policy "Owners read their availability" on public.visit_availability
  for select to authenticated using (owner_id = (select auth.uid()));

drop policy if exists "Owners read their days off" on public.visit_availability_exceptions;
create policy "Owners read their days off" on public.visit_availability_exceptions
  for select to authenticated using (owner_id = (select auth.uid()));
drop policy if exists "Owners add their days off" on public.visit_availability_exceptions;
create policy "Owners add their days off" on public.visit_availability_exceptions
  for insert to authenticated with check (owner_id = (select auth.uid()));
drop policy if exists "Owners remove their days off" on public.visit_availability_exceptions;
create policy "Owners remove their days off" on public.visit_availability_exceptions
  for delete to authenticated using (owner_id = (select auth.uid()));

drop policy if exists "Participants read their visits" on public.visits;
create policy "Participants read their visits" on public.visits
  for select to authenticated using ((select auth.uid()) in (tenant_id, owner_id));

drop policy if exists "Participants read visit history" on public.visit_status_history;
create policy "Participants read visit history" on public.visit_status_history
  for select to authenticated using (
    exists (select 1 from public.visits v where v.id = visit_id and (select auth.uid()) in (v.tenant_id, v.owner_id))
  );

drop policy if exists "Tenants read their reviews" on public.visit_reviews;
create policy "Tenants read their reviews" on public.visit_reviews
  for select to authenticated using (tenant_id = (select auth.uid()));
drop policy if exists "Tenants write reviews of completed visits" on public.visit_reviews;
create policy "Tenants write reviews of completed visits" on public.visit_reviews
  for insert to authenticated with check (
    tenant_id = (select auth.uid())
    and exists (select 1 from public.visits v where v.id = visit_id and v.tenant_id = (select auth.uid()) and v.status = 'completed')
  );
drop policy if exists "Tenants update their reviews" on public.visit_reviews;
create policy "Tenants update their reviews" on public.visit_reviews
  for update to authenticated
  using (tenant_id = (select auth.uid()))
  with check (tenant_id = (select auth.uid()));
drop policy if exists "Tenants delete their reviews" on public.visit_reviews;
create policy "Tenants delete their reviews" on public.visit_reviews
  for delete to authenticated using (tenant_id = (select auth.uid()));

revoke all on public.visit_settings, public.visit_availability, public.visit_availability_exceptions,
  public.visits, public.visit_status_history, public.visit_reviews from anon, authenticated;
grant select on public.visit_settings, public.visit_availability, public.visits, public.visit_status_history to authenticated;
grant select, insert, delete on public.visit_availability_exceptions to authenticated;
grant select, delete on public.visit_reviews to authenticated;
grant insert (visit_id, tenant_id, cleanliness, condition, neighbourhood, safety, brightness, soundproofing,
  equipment, value_for_money, transport, overall, notes, pros, cons, decision, updated_at)
  on public.visit_reviews to authenticated;
grant update (cleanliness, condition, neighbourhood, safety, brightness, soundproofing,
  equipment, value_for_money, transport, overall, notes, pros, cons, decision, updated_at)
  on public.visit_reviews to authenticated;

-- ---------------------------------------------------------------------------
-- 4. Internal helpers (not callable by the app)
-- ---------------------------------------------------------------------------

-- Serialises bookings of the same people inside one transaction (no race between two acceptances).
create or replace function public.lock_visit_people(p_owner uuid, p_tenant uuid)
returns void
language plpgsql
set search_path = ''
as $$
begin
  -- Always the same order, so two transactions never wait for each other in a circle.
  perform pg_advisory_xact_lock(hashtextextended(least(p_owner::text, p_tenant::text), 0));
  perform pg_advisory_xact_lock(hashtextextended(greatest(p_owner::text, p_tenant::text), 0));
end;
$$;

-- True when [starts, ends) is free for the owner (pause included) and for the tenant.
create or replace function public.visit_slot_is_free(
  p_owner uuid, p_tenant uuid, p_starts timestamptz, p_ends timestamptz, p_ignore uuid
)
returns boolean
language sql
stable
set search_path = ''
as $$
  select not exists (
    select 1 from public.visits v
    left join public.visit_settings s on s.owner_id = p_owner
    where v.id is distinct from p_ignore
      and v.status in ('confirmed', 'reschedule_requested')
      and (
        (v.owner_id = p_owner and tstzrange(v.starts_at, v.ends_at, '[)')
           && tstzrange(p_starts - make_interval(mins => coalesce(s.buffer_minutes, 0)),
                        p_ends + make_interval(mins => coalesce(s.buffer_minutes, 0)), '[)'))
        or (p_tenant is not null and v.tenant_id = p_tenant and tstzrange(v.starts_at, v.ends_at, '[)') && tstzrange(p_starts, p_ends, '[)'))
      )
  );
$$;

-- True when the slot fits one of the owner's weekly ranges and is not on a day off.
create or replace function public.visit_slot_in_availability(p_owner uuid, p_starts timestamptz, p_ends timestamptz)
returns boolean
language sql
stable
set search_path = ''
as $$
  select
    (p_starts at time zone 'Africa/Casablanca')::date = (p_ends at time zone 'Africa/Casablanca')::date
    and not exists (
      select 1 from public.visit_availability_exceptions e
      where e.owner_id = p_owner and e.day = (p_starts at time zone 'Africa/Casablanca')::date
    )
    and exists (
      select 1 from public.visit_availability a
      where a.owner_id = p_owner
        and a.weekday = extract(isodow from (p_starts at time zone 'Africa/Casablanca'))
        and a.start_time <= (p_starts at time zone 'Africa/Casablanca')::time
        and a.end_time >= (p_ends at time zone 'Africa/Casablanca')::time
    );
$$;

-- Writes the visit card in the conversation of the listing (created if needed).
create or replace function public.post_visit_message(p_visit public.visits, p_actor uuid, p_body text)
returns void
language plpgsql
set search_path = ''
as $$
declare
  conversation uuid;
begin
  if p_visit.listing_id is null then
    return;
  end if;
  select id into conversation from public.conversations
    where listing_id = p_visit.listing_id and tenant_id = p_visit.tenant_id;
  if conversation is null then
    insert into public.conversations (listing_id, tenant_id, owner_id)
      values (p_visit.listing_id, p_visit.tenant_id, p_visit.owner_id)
      on conflict (listing_id, tenant_id) where listing_id is not null do nothing
      returning id into conversation;
    if conversation is null then
      select id into conversation from public.conversations
        where listing_id = p_visit.listing_id and tenant_id = p_visit.tenant_id;
    end if;
  end if;
  insert into public.messages (conversation_id, sender_id, body, kind, visit_id)
    values (conversation, p_actor, p_body, 'visit', p_visit.id);
end;
$$;

create or replace function public.visit_when(p_starts timestamptz)
returns text
language sql
immutable
set search_path = ''
as $$
  select to_char(p_starts at time zone 'Africa/Casablanca', 'DD/MM/YYYY "à" HH24"h"MI');
$$;

-- ---------------------------------------------------------------------------
-- 5. Functions called by the app
-- ---------------------------------------------------------------------------

-- Free slots of a listing's owner between p_from and p_from + p_days (Casablanca days).
-- Empty when the owner has not set any availability: the app then lets the tenant propose a time.
create or replace function public.get_available_slots(p_listing_id uuid, p_from date, p_days integer default 21)
returns table (starts_at timestamptz, ends_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  with listing as (
    select l.owner_id from public.listings l
    where l.id = p_listing_id and (l.status = 'published' or l.owner_id = (select auth.uid()))
  ),
  settings as (
    select coalesce(s.slot_minutes, 30) as slot, coalesce(s.buffer_minutes, 0) as buffer
    from listing left join public.visit_settings s on s.owner_id = listing.owner_id
  ),
  days as (
    select d::date as day
    from generate_series(p_from, p_from + least(greatest(p_days, 1), 60) - 1, interval '1 day') d
  ),
  candidates as (
    -- t is a Casablanca local date-time; "at time zone" turns it into an exact instant.
    select (t at time zone 'Africa/Casablanca') as starts_at,
           ((t + make_interval(mins => settings.slot)) at time zone 'Africa/Casablanca') as ends_at
    from listing
    cross join settings
    join public.visit_availability a on a.owner_id = listing.owner_id
    join days on extract(isodow from days.day) = a.weekday
    cross join lateral generate_series(
      days.day + a.start_time,
      days.day + a.end_time - make_interval(mins => settings.slot),
      make_interval(mins => settings.slot + settings.buffer)
    ) t
    where not exists (
      select 1 from public.visit_availability_exceptions e where e.owner_id = listing.owner_id and e.day = days.day
    )
  )
  select c.starts_at, c.ends_at
  from candidates c, listing
  where c.starts_at > now() + interval '30 minutes'
    and public.visit_slot_is_free(listing.owner_id, (select auth.uid()), c.starts_at, c.ends_at, null)
  order by c.starts_at;
$$;

-- A tenant asks to visit a listing. Returns the new visit id.
create or replace function public.request_visit(p_listing_id uuid, p_starts_at timestamptz, p_message text default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  listing_owner uuid;
  slot integer;
  has_rules boolean;
  local_time time;
  visit public.visits;
begin
  if me is null then
    raise exception 'Connexion requise.' using errcode = '28000';
  end if;
  select l.owner_id into listing_owner from public.listings l where l.id = p_listing_id and l.status = 'published';
  if listing_owner is null then
    raise exception 'Cette annonce n''est plus disponible.' using errcode = 'P0002';
  end if;
  if listing_owner = me then
    raise exception 'Vous ne pouvez pas visiter votre propre logement.' using errcode = '22023';
  end if;
  if p_starts_at <= now() + interval '30 minutes' then
    raise exception 'Choisissez un horaire à venir.' using errcode = '22023';
  end if;
  if exists (
    select 1 from public.visits v where v.listing_id = p_listing_id and v.tenant_id = me
      and v.status in ('pending', 'confirmed', 'reschedule_requested')
  ) then
    raise exception 'Vous avez déjà une demande en cours pour ce logement.' using errcode = '23505';
  end if;

  select coalesce(s.slot_minutes, 30) into slot from (select 1) one
    left join public.visit_settings s on s.owner_id = listing_owner;
  select exists (select 1 from public.visit_availability a where a.owner_id = listing_owner) into has_rules;

  perform public.lock_visit_people(listing_owner, me);
  if has_rules then
    if not public.visit_slot_in_availability(listing_owner, p_starts_at, p_starts_at + make_interval(mins => slot)) then
      raise exception 'Ce créneau ne fait pas partie des disponibilités du propriétaire.' using errcode = '22023';
    end if;
  else
    -- No availability set: free proposal, between 07:00 and 22:00, to be validated by the owner.
    local_time := (p_starts_at at time zone 'Africa/Casablanca')::time;
    if local_time < time '07:00' or local_time > time '21:30' then
      raise exception 'Proposez un horaire entre 7 h et 21 h 30.' using errcode = '22023';
    end if;
  end if;
  if not public.visit_slot_is_free(listing_owner, me, p_starts_at, p_starts_at + make_interval(mins => slot), null) then
    raise exception 'Ce créneau vient d''être réservé. Choisissez-en un autre.' using errcode = '23P01';
  end if;

  insert into public.visits (listing_id, tenant_id, owner_id, starts_at, ends_at, message)
    values (p_listing_id, me, listing_owner, p_starts_at, p_starts_at + make_interval(mins => slot),
            nullif(btrim(coalesce(p_message, '')), ''))
    returning * into visit;
  insert into public.visit_status_history (visit_id, actor_id, action, from_status, to_status, starts_at, note)
    values (visit.id, me, 'request', null, 'pending', visit.starts_at, visit.message);
  perform public.post_visit_message(visit, me, 'Demande de visite · ' || public.visit_when(visit.starts_at));
  return visit.id;
end;
$$;

-- Every other change. p_action:
--   accept / reject                 owner, on a pending request
--   propose                         either person: suggest another time (tenant + pending = edit the request)
--   accept_proposal                 the other person accepts the suggested time
--   decline_proposal                the other person refuses it (or the author withdraws it): the old slot stays
--   cancel                          either person, before the visit
--   complete                        either person, once the visit has started
--   no_show                         owner, once the visit has started
create or replace function public.visit_action(
  p_visit_id uuid,
  p_action text,
  p_starts_at timestamptz default null,
  p_reason text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  v public.visits;
  is_owner boolean;
  duration interval;
  new_status text;
  reason text := nullif(btrim(coalesce(p_reason, '')), '');
  body text;
begin
  select * into v from public.visits where id = p_visit_id;
  if v.id is null or me is null or me not in (v.tenant_id, v.owner_id) then
    raise exception 'Visite introuvable.' using errcode = '42501';
  end if;
  is_owner := me = v.owner_id;
  duration := v.ends_at - v.starts_at;
  perform public.lock_visit_people(v.owner_id, v.tenant_id);
  -- Re-read under the lock: another device may have changed it meanwhile.
  select * into v from public.visits where id = p_visit_id for update;

  if p_action = 'accept' then
    if not is_owner or v.status <> 'pending' then
      raise exception 'Cette demande ne peut plus être acceptée.' using errcode = '22023';
    end if;
    if v.starts_at <= now() then
      raise exception 'Cet horaire est déjà passé. Proposez-en un autre.' using errcode = '22023';
    end if;
    if not public.visit_slot_is_free(v.owner_id, v.tenant_id, v.starts_at, v.ends_at, v.id) then
      raise exception 'Vous avez déjà une visite confirmée à cet horaire.' using errcode = '23P01';
    end if;
    update public.visits set status = 'confirmed', status_reason = null where id = v.id;
    new_status := 'confirmed';
    body := 'Visite confirmée · ' || public.visit_when(v.starts_at);

  elsif p_action = 'reject' then
    if not is_owner or v.status <> 'pending' then
      raise exception 'Cette demande ne peut plus être refusée.' using errcode = '22023';
    end if;
    update public.visits set status = 'rejected', status_reason = reason where id = v.id;
    new_status := 'rejected';
    body := 'Demande de visite refusée' || coalesce(' · ' || reason, '');

  elsif p_action = 'propose' then
    if v.status not in ('pending', 'confirmed') then
      raise exception 'Impossible de proposer un autre horaire pour cette visite.' using errcode = '22023';
    end if;
    if p_starts_at is null or p_starts_at <= now() + interval '30 minutes' then
      raise exception 'Choisissez un horaire à venir.' using errcode = '22023';
    end if;
    if not is_owner
       and exists (select 1 from public.visit_availability a where a.owner_id = v.owner_id)
       and not public.visit_slot_in_availability(v.owner_id, p_starts_at, p_starts_at + duration) then
      raise exception 'Ce créneau ne fait pas partie des disponibilités du propriétaire.' using errcode = '22023';
    end if;
    if not public.visit_slot_is_free(v.owner_id, v.tenant_id, p_starts_at, p_starts_at + duration, v.id) then
      raise exception 'Ce créneau n''est pas libre. Choisissez-en un autre.' using errcode = '23P01';
    end if;
    if v.status = 'pending' and not is_owner then
      -- The tenant edits their own request: still pending, nothing to accept.
      update public.visits set starts_at = p_starts_at, ends_at = p_starts_at + duration where id = v.id;
      new_status := 'pending';
      body := 'Demande de visite modifiée · ' || public.visit_when(p_starts_at);
    else
      update public.visits
        set proposed_starts_at = p_starts_at, proposed_ends_at = p_starts_at + duration,
            proposed_by = me, previous_status = v.status, status = 'reschedule_requested', status_reason = reason
        where id = v.id;
      new_status := 'reschedule_requested';
      body := 'Nouvel horaire proposé · ' || public.visit_when(p_starts_at);
    end if;

  elsif p_action = 'accept_proposal' then
    if v.status <> 'reschedule_requested' or v.proposed_by = me then
      raise exception 'Il n''y a pas de proposition à accepter.' using errcode = '22023';
    end if;
    if v.proposed_starts_at <= now() then
      raise exception 'L''horaire proposé est déjà passé.' using errcode = '22023';
    end if;
    if not public.visit_slot_is_free(v.owner_id, v.tenant_id, v.proposed_starts_at, v.proposed_ends_at, v.id) then
      raise exception 'Ce créneau n''est plus libre.' using errcode = '23P01';
    end if;
    update public.visits
      set starts_at = v.proposed_starts_at, ends_at = v.proposed_ends_at, status = 'confirmed',
          proposed_starts_at = null, proposed_ends_at = null, proposed_by = null, previous_status = null
      where id = v.id;
    v.starts_at := v.proposed_starts_at;
    new_status := 'confirmed';
    body := 'Nouvel horaire accepté · ' || public.visit_when(v.starts_at);

  elsif p_action = 'decline_proposal' then
    if v.status <> 'reschedule_requested' then
      raise exception 'Il n''y a pas de proposition en cours.' using errcode = '22023';
    end if;
    update public.visits
      set status = coalesce(v.previous_status, 'pending'),
          proposed_starts_at = null, proposed_ends_at = null, proposed_by = null, previous_status = null
      where id = v.id;
    new_status := coalesce(v.previous_status, 'pending');
    body := null; -- No chat card: the visit simply goes back to its previous state.

  elsif p_action = 'cancel' then
    if v.status not in ('pending', 'confirmed', 'reschedule_requested') then
      raise exception 'Cette visite ne peut plus être annulée.' using errcode = '22023';
    end if;
    if v.status <> 'pending' and v.starts_at <= now() then
      raise exception 'La visite a déjà commencé.' using errcode = '22023';
    end if;
    update public.visits
      set status = 'cancelled', status_reason = reason,
          proposed_starts_at = null, proposed_ends_at = null, proposed_by = null, previous_status = null
      where id = v.id;
    new_status := 'cancelled';
    body := 'Visite annulée' || coalesce(' · ' || reason, '');

  elsif p_action in ('complete', 'no_show') then
    if v.status not in ('confirmed', 'reschedule_requested') or v.starts_at > now() then
      raise exception 'Disponible une fois l''heure de la visite passée.' using errcode = '22023';
    end if;
    if p_action = 'no_show' and not is_owner then
      raise exception 'Seul le propriétaire peut signaler une absence.' using errcode = '42501';
    end if;
    new_status := case when p_action = 'complete' then 'completed' else 'no_show' end;
    update public.visits
      set status = new_status, proposed_starts_at = null, proposed_ends_at = null, proposed_by = null, previous_status = null
      where id = v.id;
    body := null;

  else
    raise exception 'Action inconnue.' using errcode = '22023';
  end if;

  insert into public.visit_status_history (visit_id, actor_id, action, from_status, to_status, starts_at, note)
    values (v.id, me, p_action, v.status, new_status, coalesce(p_starts_at, v.starts_at), reason);
  if body is not null then
    select * into v from public.visits where id = p_visit_id;
    perform public.post_visit_message(v, me, body);
  end if;
exception
  when exclusion_violation then
    raise exception 'Ce créneau chevauche une autre visite confirmée.' using errcode = '23P01';
end;
$$;

-- The signed-in user's visits with everything the screens need, in one request.
-- The other person's name and photo only; the private review only for its author.
create or replace function public.get_my_visits()
returns table (
  id uuid,
  listing_id uuid,
  tenant_id uuid,
  owner_id uuid,
  starts_at timestamptz,
  ends_at timestamptz,
  status text,
  message text,
  status_reason text,
  proposed_starts_at timestamptz,
  proposed_ends_at timestamptz,
  proposed_by uuid,
  created_at timestamptz,
  updated_at timestamptz,
  i_am_owner boolean,
  other_user_id uuid,
  other_full_name text,
  other_avatar_url text,
  listing_title text,
  listing_property_type text,
  listing_city text,
  listing_neighbourhood text,
  listing_monthly_rent numeric,
  listing_surface_area numeric,
  listing_bedrooms integer,
  listing_status text,
  listing_photo_path text,
  review_average numeric,
  review_decision text
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    v.id, v.listing_id, v.tenant_id, v.owner_id, v.starts_at, v.ends_at, v.status, v.message, v.status_reason,
    v.proposed_starts_at, v.proposed_ends_at, v.proposed_by, v.created_at, v.updated_at,
    v.owner_id = (select auth.uid()),
    other.id, other.full_name, other.avatar_url,
    l.title, l.property_type, l.city, l.neighbourhood, l.monthly_rent, l.surface_area, l.bedrooms, l.status,
    (select p.storage_path from public.listing_photos p where p.listing_id = l.id order by p.display_order limit 1),
    case when r.visit_id is null then null else (
      select round(avg(x), 1) from unnest(array[r.cleanliness, r.condition, r.neighbourhood, r.safety, r.brightness,
        r.soundproofing, r.equipment, r.value_for_money, r.transport, r.overall]) x
    ) end,
    r.decision
  from public.visits v
  join public.profiles other
    on other.id = case when v.owner_id = (select auth.uid()) then v.tenant_id else v.owner_id end
  left join public.listings l on l.id = v.listing_id
  left join public.visit_reviews r on r.visit_id = v.id and r.tenant_id = (select auth.uid())
  where (select auth.uid()) in (v.tenant_id, v.owner_id)
  order by v.starts_at;
$$;

-- Exact place of a booked visit, for directions. Only the two participants, only while it is booked.
create or replace function public.get_visit_location(p_visit_id uuid)
returns table (latitude double precision, longitude double precision, exact_address text)
language sql
stable
security definer
set search_path = ''
as $$
  select d.latitude, d.longitude, nullif(d.exact_address, '')
  from public.visits v
  join public.listing_private_details d on d.listing_id = v.listing_id
  where v.id = p_visit_id
    and (select auth.uid()) in (v.tenant_id, v.owner_id)
    and v.status in ('confirmed', 'reschedule_requested');
$$;

-- Replaces the owner's weekly availability in one step (all or nothing).
-- p_rules: [{"weekday": 1, "start": "09:00", "end": "12:00"}, ...]
create or replace function public.save_visit_availability(p_slot_minutes integer, p_buffer_minutes integer, p_rules jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
begin
  if me is null or not exists (
    select 1 from public.profiles p where p.id = me and p.owner_mode_enabled and p.status = 'active'
  ) then
    raise exception 'Activez le mode propriétaire pour définir vos disponibilités.' using errcode = '42501';
  end if;
  if jsonb_typeof(coalesce(p_rules, '[]'::jsonb)) <> 'array' or jsonb_array_length(coalesce(p_rules, '[]'::jsonb)) > 21 then
    raise exception 'Disponibilités invalides.' using errcode = '22023';
  end if;

  insert into public.visit_settings (owner_id, slot_minutes, buffer_minutes, updated_at)
    values (me, p_slot_minutes, p_buffer_minutes, now())
    on conflict (owner_id) do update
      set slot_minutes = excluded.slot_minutes, buffer_minutes = excluded.buffer_minutes, updated_at = now();

  delete from public.visit_availability where owner_id = me;
  insert into public.visit_availability (owner_id, weekday, start_time, end_time)
    select me, (r ->> 'weekday')::smallint, (r ->> 'start')::time, (r ->> 'end')::time
    from jsonb_array_elements(coalesce(p_rules, '[]'::jsonb)) r;
end;
$$;

-- Internal helpers: not callable through the API.
revoke execute on function public.lock_visit_people(uuid, uuid) from public, anon, authenticated;
revoke execute on function public.visit_slot_is_free(uuid, uuid, timestamptz, timestamptz, uuid) from public, anon, authenticated;
revoke execute on function public.visit_slot_in_availability(uuid, timestamptz, timestamptz) from public, anon, authenticated;
revoke execute on function public.post_visit_message(public.visits, uuid, text) from public, anon, authenticated;
revoke execute on function public.visit_when(timestamptz) from public, anon, authenticated;
-- App functions: signed-in users only.
revoke execute on function public.get_available_slots(uuid, date, integer) from public, anon;
revoke execute on function public.request_visit(uuid, timestamptz, text) from public, anon;
revoke execute on function public.visit_action(uuid, text, timestamptz, text) from public, anon;
revoke execute on function public.get_my_visits() from public, anon;
revoke execute on function public.get_visit_location(uuid) from public, anon;
revoke execute on function public.save_visit_availability(integer, integer, jsonb) from public, anon;
grant execute on function public.get_available_slots(uuid, date, integer) to authenticated;
grant execute on function public.request_visit(uuid, timestamptz, text) to authenticated;
grant execute on function public.visit_action(uuid, text, timestamptz, text) to authenticated;
grant execute on function public.get_my_visits() to authenticated;
grant execute on function public.get_visit_location(uuid) to authenticated;
grant execute on function public.save_visit_availability(integer, integer, jsonb) to authenticated;

-- ---------------------------------------------------------------------------
-- 6. Realtime: visit changes reach both people instantly (RLS applies to the stream).
-- ---------------------------------------------------------------------------
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1 from pg_publication_tables
       where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'visits'
     ) then
    alter publication supabase_realtime add table public.visits;
  end if;
end;
$$;
