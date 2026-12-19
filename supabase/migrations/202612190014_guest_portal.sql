alter table enquiries add column guest_user_id uuid references auth.users on delete set null;
create index enquiries_guest_user on enquiries(guest_user_id) where guest_user_id is not null;
alter table enquiries add constraint enquiries_id_property_key unique (id, property_id);

create table enquiry_replies (
  id uuid primary key default gen_random_uuid(),
  enquiry_id uuid not null,
  property_id uuid not null,
  author_id uuid references auth.users on delete set null,
  body text not null check (length(trim(body)) between 1 and 3000),
  created_at timestamptz not null default now(),
  foreign key (enquiry_id,property_id) references enquiries(id,property_id) on delete cascade
);
create index enquiry_replies_enquiry on enquiry_replies(enquiry_id,created_at);
alter table enquiry_replies enable row level security;
revoke all on enquiry_replies from anon,authenticated;
grant select,insert on enquiry_replies to service_role;

create function room_calendar(p_property uuid,p_start date,p_days integer,p_guest boolean)
returns table(room_id uuid,room_name text,house_id uuid,house_name text,whole_booking boolean,room_booking boolean,day date,status text)
language sql stable set search_path = public as $$
  select b.id,case when p_guest and not b.published then null else coalesce(b.name,b.internal_name) end,h.id,coalesce(h.name,h.internal_name),
    h.whole_booking,h.room_booking,d.day,
    case when b.out_of_service or h.out_of_service then 'unavailable'
         when exists (
           select 1 from inventory_allocations a join reservations r on r.id=a.reservation_id
           where a.property_id=p_property and a.bedroom_id=b.id and a.active and a.stay @> d.day
             and (r.status not in ('held','awaiting_payment') or r.expires_at>now())
         ) then 'reserved'
         else 'available' end
  from properties p join houses h on h.property_id=p.id join bedrooms b on b.house_id=h.id
  cross join lateral (select p_start+n::integer as day from generate_series(0,least(greatest(p_days,1),31)-1) n) d
  where p.id=p_property and (
    not p_guest or (
      p.published and p.booking_enabled and h.published and (h.whole_booking or h.room_booking)
      and (h.whole_booking or b.published)
    )
  )
  order by h.internal_name,b.internal_name,d.day;
$$;
revoke all on function room_calendar(uuid,date,integer,boolean) from public,anon,authenticated;
grant execute on function room_calendar(uuid,date,integer,boolean) to service_role;
