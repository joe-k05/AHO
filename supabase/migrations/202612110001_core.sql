create extension if not exists btree_gist;

create table organisations (
  id uuid primary key default gen_random_uuid(),
  name text not null
);
create table properties (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references organisations,
  slug text not null unique,
  name text not null,
  locality text,
  description text,
  contact_email text,
  contact_phone text,
  whatsapp text check (whatsapp ~ '^[1-9][0-9]{7,14}$'),
  latitude numeric check (latitude between -90 and 90),
  longitude numeric check (longitude between -180 and 180),
  timezone text not null default 'Asia/Kolkata',
  currency text not null default 'INR' check (currency = 'INR'),
  published boolean not null default false,
  booking_enabled boolean not null default false,
  launch_approved_at timestamptz,
  launch_approved_by uuid references auth.users,
  hold_minutes integer not null default 15 check (hold_minutes between 5 and 60),
  advance_bps integer check (advance_bps between 100 and 9999),
  gst_bps integer check (gst_bps between 0 and 10000),
  legal_name text,
  legal_address text,
  gstin text,
  check (not booking_enabled or (published and launch_approved_at is not null and launch_approved_by is not null
    and contact_email is not null and latitude is not null and longitude is not null and gst_bps is not null
    and legal_name is not null and legal_address is not null))
);
create table staff_assignments (
  user_id uuid not null references auth.users,
  property_id uuid not null references properties,
  role text not null check (role in ('owner','manager','front_desk','accountant','housekeeping','maintenance','kitchen','events','marketing','auditor')),
  active boolean not null default true,
  primary key (user_id,property_id)
);
create table houses (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references properties,
  internal_name text not null,
  name text,
  slug text not null,
  description text,
  image_url text,
  rules text,
  capacity integer check (capacity between 1 and 100),
  rate_paise integer check (rate_paise > 0),
  published boolean not null default false,
  whole_booking boolean not null default false,
  room_booking boolean not null default false,
  out_of_service boolean not null default false,
  unique (property_id,slug),
  unique (id,property_id),
  check (not published or (name is not null and capacity is not null and (not whole_booking or rate_paise is not null)))
);
create table bedrooms (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references properties,
  house_id uuid not null,
  internal_name text not null,
  name text,
  slug text not null,
  description text,
  bed_setup text,
  image_url text,
  capacity integer check (capacity between 1 and 30),
  rate_paise integer check (rate_paise > 0),
  published boolean not null default false,
  out_of_service boolean not null default false,
  foreign key (house_id,property_id) references houses(id,property_id),
  unique (house_id,slug),
  unique (id,property_id),
  check (not published or (name is not null and capacity is not null and rate_paise is not null))
);
create table amenities (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references organisations,
  name text not null,
  category text,
  description text,
  image_url text,
  unique(organisation_id,name)
);
create table amenity_locations (
  id uuid primary key default gen_random_uuid(),
  amenity_id uuid not null references amenities on delete cascade,
  property_id uuid not null references properties,
  house_id uuid,
  bedroom_id uuid,
  available boolean not null default true,
  chargeable boolean,
  operating_hours text,
  restrictions text,
  reservation_required boolean,
  foreign key (house_id,property_id) references houses(id,property_id),
  foreign key (bedroom_id,property_id) references bedrooms(id,property_id),
  check (house_id is null or bedroom_id is null),
  unique nulls not distinct (amenity_id,property_id,house_id,bedroom_id)
);
create table cms_entries (
  property_id uuid not null references properties,
  slug text not null,
  locale text not null default 'en' check (locale in ('en','kn','hi')),
  title text not null,
  body text not null,
  image_url text,
  published boolean not null default false,
  revision integer not null default 1,
  updated_at timestamptz not null default now(),
  primary key (property_id,slug,locale)
);
create table cms_revisions (
  property_id uuid not null, slug text not null, locale text not null, revision integer not null,
  snapshot jsonb not null, created_at timestamptz not null default now(),
  primary key (property_id,slug,locale,revision)
);
create function snapshot_cms() returns trigger language plpgsql set search_path = public as $$
begin
  if tg_op = 'UPDATE' then new.revision := old.revision + 1; end if;
  new.updated_at := now();
  insert into cms_revisions(property_id,slug,locale,revision,snapshot)
    values(new.property_id,new.slug,new.locale,new.revision,to_jsonb(new));
  return new;
end $$;
create trigger cms_history before insert or update on cms_entries for each row execute function snapshot_cms();
create table brand_settings (
  organisation_id uuid primary key references organisations,
  tagline text not null default 'A world away. A place within.',
  logo_url text,
  forest text not null default '#243D30' check (forest ~ '^#[0-9A-Fa-f]{6}$'),
  ivory text not null default '#F5F0E6' check (ivory ~ '^#[0-9A-Fa-f]{6}$')
);
create table rate_rules (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references properties,
  house_id uuid,
  bedroom_id uuid,
  label text not null,
  dates daterange not null check (not isempty(dates)),
  weekdays integer[] not null default '{1,2,3,4,5,6,7}' check (cardinality(weekdays)>0 and weekdays <@ array[1,2,3,4,5,6,7]),
  priority integer not null,
  nightly_paise integer not null check (nightly_paise > 0),
  foreign key (house_id,property_id) references houses(id,property_id),
  foreign key (bedroom_id,property_id) references bedrooms(id,property_id),
  check (house_id is null or bedroom_id is null)
);
create table reservations (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references properties,
  user_id uuid references auth.users on delete set null,
  status text not null check (status in ('held','awaiting_payment','confirmed','checked_in','checked_out','cancelled','expired','no_show')),
  source text not null default 'direct' check (source in ('direct','staff','walk_in','ota','maintenance','event')),
  external_ref text,
  stay daterange not null check (not isempty(stay) and not lower_inf(stay) and not upper_inf(stay)),
  guest_name text not null,
  guest_email text,
  adults integer not null check (adults between 1 and 100),
  children integer not null default 0 check (children between 0 and 100),
  pets integer not null default 0 check (pets between 0 and 20),
  currency text not null default 'INR' check(currency = 'INR'),
  total_paise bigint not null check (total_paise >= 0),
  due_now_paise bigint not null check (due_now_paise between 0 and total_paise),
  price_snapshot jsonb not null,
  policy_snapshot jsonb not null default '{}',
  expires_at timestamptz,
  access_hash text unique,
  created_at timestamptz not null default now(),
  check (status not in ('held','awaiting_payment') or expires_at is not null),
  unique (id,property_id),
  unique (property_id,source,external_ref)
);
create index reservation_property_status on reservations(property_id,status);
create index reservation_guest on reservations(user_id) where user_id is not null;
create table reservation_items (
  id bigint generated always as identity primary key,
  reservation_id uuid not null references reservations on delete restrict,
  house_id uuid references houses,
  bedroom_id uuid references bedrooms,
  price_paise bigint not null check (price_paise >= 0),
  check ((house_id is null) <> (bedroom_id is null))
);
create table inventory_allocations (
  id bigint generated always as identity primary key,
  reservation_id uuid not null,
  property_id uuid not null,
  bedroom_id uuid not null,
  stay daterange not null check (not isempty(stay)),
  active boolean not null default true,
  foreign key (reservation_id,property_id) references reservations(id,property_id),
  foreign key (bedroom_id,property_id) references bedrooms(id,property_id),
  unique(reservation_id,bedroom_id),
  exclude using gist (bedroom_id with =, stay with &&) where (active)
);
create table payments (
  id uuid primary key default gen_random_uuid(),
  reservation_id uuid not null references reservations,
  kind text not null check(kind in ('advance','balance')),
  gateway_order_id text unique,
  gateway_payment_id text unique,
  amount_paise bigint not null check (amount_paise > 0),
  currency text not null default 'INR' check(currency = 'INR'),
  state text not null default 'creating' check(state in ('creating','open','captured','review')),
  created_at timestamptz not null default now(),
  unique(reservation_id,kind)
);
create table gateway_events (
  event_id text primary key,
  processed_at timestamptz not null default now()
);
create table audit_log (
  id bigint generated always as identity primary key,
  property_id uuid not null references properties,
  actor uuid references auth.users on delete set null,
  action text not null,
  record_id uuid,
  details jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create table enquiries (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references properties,
  kind text not null check(kind in ('contact','event')),
  name text not null,
  email text not null,
  message text not null,
  event_date date,
  guest_count int check(guest_count>0),
  state text not null default 'new' check(state in ('new','reviewing','quoted','closed')),
  created_at timestamptz not null default now()
);
create table subscribers (
  property_id uuid not null references properties,
  email text not null,
  consent_at timestamptz not null default now(),
  unsubscribed_at timestamptz,
  primary key(property_id,email)
);
create table rate_buckets (
  scope text not null, bucket text not null, window_start timestamptz not null,
  hits integer not null, primary key(scope,bucket,window_start)
);

do $$
declare relation text;
begin
  foreach relation in array array['organisations','properties','staff_assignments','houses','bedrooms','amenities',
  'amenity_locations','cms_entries','cms_revisions','brand_settings','rate_rules','reservations','reservation_items',
  'inventory_allocations','payments','gateway_events','audit_log','enquiries','subscribers','rate_buckets']
  loop
    execute format('alter table public.%I enable row level security', relation);
    execute format('revoke all on public.%I from anon, authenticated', relation);
    execute format('grant all on public.%I to service_role', relation);
  end loop;
end $$;
grant usage, select on all sequences in schema public to service_role;
grant select(id,property_id,user_id,status,stay,total_paise,due_now_paise,created_at) on reservations to authenticated;
create policy own_reservations on reservations for select to authenticated using (user_id = (select auth.uid()));

with org as (insert into organisations (name) values ('AHO Havens') returning id),
property as (
  insert into properties (organisation_id, slug, name, locality)
  select id, 'anagalpura', 'AHO Havens, Anagalpura', 'Anagalpura, India' from org returning id
),
draft_houses as (
  insert into houses(property_id, internal_name, slug)
  select property.id, 'House ' || number, 'house-' || number from property cross join generate_series(1,7) number
),
brand as (insert into brand_settings(organisation_id) select id from org),
initial_amenities as (
  insert into amenities(organisation_id,name)
  select org.id, title from org cross join unnest(array['Wi-Fi','Parking','Garden','BBQ','Outdoor games','Indoor games',
     'Gym','Room service','Private kitchen','Pet-friendly accommodation','Bonfire','Private events']) title returning id
)
insert into amenity_locations(amenity_id,property_id) select initial_amenities.id,property.id from initial_amenities cross join property;
