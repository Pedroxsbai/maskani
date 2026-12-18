-- Map search, owner location, monthly-rental filters and favourites.
-- Non-destructive: only adds columns, constraints, a trigger, a table and indexes.
-- No existing row or column is removed. Run it once in the Supabase SQL Editor.

-- ---------------------------------------------------------------------------
-- 1. More property types
-- ---------------------------------------------------------------------------
-- The original check was declared inline, so its name was chosen by Postgres.
-- Drop every check constraint on property_type whatever its name, then add the new one.
do $$
declare
  constraint_name text;
begin
  for constraint_name in
    select c.conname
    from pg_constraint c
    join pg_attribute a on a.attrelid = c.conrelid and a.attnum = any (c.conkey)
    where c.conrelid = 'public.listings'::regclass
      and c.contype = 'c'
      and a.attname = 'property_type'
  loop
    execute format('alter table public.listings drop constraint %I', constraint_name);
  end loop;
end;
$$;
alter table public.listings
  add constraint listings_property_type_check
  check (property_type in ('apartment', 'house', 'studio', 'villa', 'room', 'shared'));

-- ---------------------------------------------------------------------------
-- 2. Monthly-rental details on the public listing
--    NULL always means "not provided by the owner", never zero.
-- ---------------------------------------------------------------------------
alter table public.listings
  add column if not exists available_from date,
  add column if not exists min_lease_months smallint
    check (min_lease_months is null or min_lease_months between 1 and 60),
  add column if not exists agency_fee numeric(12,2)
    check (agency_fee is null or agency_fee >= 0),
  add column if not exists charges_included boolean,
  add column if not exists amenities text[] not null default '{}'
    check (amenities <@ array[
      'wifi', 'parking', 'elevator', 'air_conditioning',
      'balcony', 'terrace', 'equipped_kitchen', 'security'
    ]::text[]),
  -- Approximate position shown on the public map (about 150 to 300 m from the real one).
  -- Written only by the trigger below, from the exact position.
  add column if not exists approx_latitude double precision
    check (approx_latitude is null or approx_latitude between -90 and 90),
  add column if not exists approx_longitude double precision
    check (approx_longitude is null or approx_longitude between -180 and 180);

-- ---------------------------------------------------------------------------
-- 3. Exact position: private, next to the exact address (owner-only RLS already applies)
-- ---------------------------------------------------------------------------
alter table public.listing_private_details
  add column if not exists latitude double precision
    check (latitude is null or latitude between -90 and 90),
  add column if not exists longitude double precision
    check (longitude is null or longitude between -180 and 180),
  -- Secret random value that sets the direction and size of the public offset.
  -- It must NOT come from the listing id: the id is public, so anyone could undo the offset.
  add column if not exists location_seed uuid not null default gen_random_uuid();

-- Derives the public approximate position from the private exact one.
-- The offset comes from a private random seed, fixed per listing, so it can neither be
-- recomputed from public data nor averaged out by saving the same place several times.
-- Then rounded to 3 decimals (about 100 m).
create or replace function public.sync_listing_approx_location()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  seed bytea := decode(md5(new.location_seed::text), 'hex');
  angle double precision;
  distance_m double precision;
  lat double precision;
  lng double precision;
begin
  if new.latitude is null or new.longitude is null then
    update public.listings
      set approx_latitude = null, approx_longitude = null
      where id = new.listing_id;
    return new;
  end if;

  angle := (get_byte(seed, 0) * 256 + get_byte(seed, 1)) / 65535.0 * 2 * pi();
  distance_m := 150 + (get_byte(seed, 2) / 255.0) * 150;
  lat := new.latitude + (distance_m * cos(angle)) / 111320.0;
  lng := new.longitude + (distance_m * sin(angle)) / (111320.0 * cos(radians(new.latitude)));

  update public.listings
    set approx_latitude = round(lat::numeric, 3)::double precision,
        approx_longitude = round(lng::numeric, 3)::double precision
    where id = new.listing_id;
  return new;
end;
$$;

-- Only the trigger calls it: nobody may run it directly.
revoke execute on function public.sync_listing_approx_location() from public, anon, authenticated;

drop trigger if exists listing_private_details_sync_location on public.listing_private_details;
create trigger listing_private_details_sync_location
  after insert or update of latitude, longitude on public.listing_private_details
  for each row execute function public.sync_listing_approx_location();

-- The approximate position can only come from the trigger, never from the app.
-- Table-wide grants become column lists that leave out approx_* (and owner_id on update).
revoke insert, update on public.listings from anon, authenticated;
grant insert (
  owner_id, title, description, property_type, city, neighbourhood,
  monthly_rent, monthly_charges, deposit, surface_area, bedrooms, bathrooms, floor,
  is_furnished, status, available_from, min_lease_months, agency_fee,
  charges_included, amenities
) on public.listings to authenticated;
grant update (
  title, description, property_type, city, neighbourhood,
  monthly_rent, monthly_charges, deposit, surface_area, bedrooms, bathrooms, floor,
  is_furnished, status, available_from, min_lease_months, agency_fee,
  charges_included, amenities
) on public.listings to authenticated;

-- ---------------------------------------------------------------------------
-- 4. Indexes for search and map queries
-- ---------------------------------------------------------------------------
create index if not exists listings_published_recent_idx
  on public.listings (created_at desc) where status = 'published';
create index if not exists listings_published_location_idx
  on public.listings (approx_latitude, approx_longitude) where status = 'published';
create index if not exists listings_owner_idx on public.listings (owner_id);
create index if not exists listings_city_idx on public.listings (city);

-- ---------------------------------------------------------------------------
-- 5. Favourites
-- ---------------------------------------------------------------------------
create table if not exists public.favourites (
  user_id uuid not null references public.profiles(id) on delete cascade,
  listing_id uuid not null references public.listings(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, listing_id)
);

create index if not exists favourites_listing_id_idx on public.favourites (listing_id);

alter table public.favourites enable row level security;

drop policy if exists "Users can read their favourites" on public.favourites;
create policy "Users can read their favourites"
  on public.favourites for select
  to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "Users can add published listings to favourites" on public.favourites;
create policy "Users can add published listings to favourites"
  on public.favourites for insert
  to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.listings l
      where l.id = listing_id and l.status = 'published'
    )
  );

drop policy if exists "Users can remove their favourites" on public.favourites;
create policy "Users can remove their favourites"
  on public.favourites for delete
  to authenticated
  using (user_id = (select auth.uid()));

-- Supabase grants every new table to anon and authenticated by default. Keep only what is needed:
-- visitors get nothing, signed-in users can read, add and remove (no update).
revoke all on public.favourites from anon, authenticated;
grant select, insert, delete on public.favourites to authenticated;

-- The private details now hold the exact position: visitors have no reason to reach this table.
-- (RLS already returned no row to them; this also removes the table-level right.)
revoke all on public.listing_private_details from anon;
