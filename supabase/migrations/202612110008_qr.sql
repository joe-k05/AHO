create table guest_qr_codes (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references properties,
  house_id uuid,
  bedroom_id uuid,
  location_name text not null,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  foreign key(house_id,property_id) references houses(id,property_id),
  foreign key(bedroom_id,property_id) references bedrooms(id,property_id),
  check(house_id is null or bedroom_id is null)
);
alter table guest_qr_codes enable row level security;
revoke all on guest_qr_codes from anon,authenticated;
grant all on guest_qr_codes to service_role;
