create table guest_requests (
  id uuid primary key default gen_random_uuid(),
  reservation_id uuid not null references reservations,
  property_id uuid not null references properties,
  kind text not null check(kind in ('check_in','housekeeping','maintenance','assistance','cancel','privacy_access','privacy_delete')),
  note text not null,
  state text not null default 'new' check(state in ('new','in_progress','resolved','declined')),
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  foreign key(reservation_id,property_id) references reservations(id,property_id)
);
create table reviews (
  id uuid primary key default gen_random_uuid(),
  reservation_id uuid not null unique references reservations,
  property_id uuid not null references properties,
  rating int not null check(rating between 1 and 5),
  body text not null,
  moderation text not null default 'pending' check(moderation in ('pending','published','rejected')),
  owner_response text,
  created_at timestamptz not null default now(),
  foreign key(reservation_id,property_id) references reservations(id,property_id)
);
create table event_quotes (
  id uuid primary key default gen_random_uuid(),
  enquiry_id uuid not null references enquiries,
  version integer not null check(version>0),
  items jsonb not null check(jsonb_typeof(items)='array' and jsonb_array_length(items)>0),
  total_paise bigint not null check(total_paise>0),
  created_by uuid not null references auth.users,
  created_at timestamptz not null default now(),
  unique(enquiry_id,version)
);
create table operational_tasks (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references properties,
  bedroom_id uuid,
  kind text not null check(kind in ('housekeeping','maintenance')),
  title text not null,
  details text,
  priority text not null check(priority in ('normal','urgent')),
  due_on date,
  assigned_to uuid references auth.users,
  state text not null default 'open' check(state in ('open','in_progress','inspection','complete')),
  updated_at timestamptz not null default now(),
  completed_at timestamptz,
  foreign key (bedroom_id,property_id) references bedrooms(id,property_id)
);
create table stock_items (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references properties,
  sku text not null,
  name text not null,
  unit text not null,
  quantity numeric(14,3) not null default 0 check(quantity>=0),
  reorder_level numeric(14,3) not null default 0 check(reorder_level>=0),
  unique(property_id,sku), unique(id,property_id)
);
create table stock_movements (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references properties,
  item_id uuid not null,
  delta numeric(14,3) not null check(delta<>0),
  reason text not null,
  actor uuid not null references auth.users,
  created_at timestamptz not null default now(),
  foreign key(item_id,property_id) references stock_items(id,property_id)
);
create table expenses (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references properties,
  incurred_on date not null,
  category text not null,
  supplier text,
  amount_paise bigint not null check(amount_paise>0),
  tax_paise bigint not null default 0 check(tax_paise>=0 and tax_paise<=amount_paise),
  notes text,
  recorded_by uuid not null references auth.users,
  approved_by uuid references auth.users,
  status text not null default 'pending' check(status in ('pending','approved','rejected')),
  created_at timestamptz not null default now()
);
create table menu_items (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references properties,
  category text not null,
  name text not null,
  details text,
  allergens text,
  rate_paise integer not null check(rate_paise>0),
  available boolean not null default false,
  unique(id,property_id)
);
create table food_orders (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references properties,
  reservation_id uuid not null references reservations,
  menu_item_id uuid not null,
  item_name text not null,
  quantity integer not null check(quantity between 1 and 20),
  subtotal_paise bigint not null check(subtotal_paise>0),
  note text,
  state text not null default 'requested' check(state in ('requested','accepted','preparing','ready','delivering','delivered','declined')),
  created_at timestamptz not null default now(),
  foreign key(menu_item_id,property_id) references menu_items(id,property_id),
  foreign key(reservation_id,property_id) references reservations(id,property_id)
);
create function operate_reservation(p_property uuid,p_booking uuid,p_state text,p_actor uuid)
returns void language plpgsql set search_path=public as $$
declare booking reservations;
begin
  perform 1 from properties where id=p_property for update;
  select * into booking from reservations where id=p_booking and property_id=p_property for update;
  if not found then raise exception 'Reservation not found'; end if;
  if not ((booking.status='confirmed' and p_state in ('checked_in','cancelled','no_show'))
    or (booking.status='checked_in' and p_state='checked_out')
    or (booking.status in ('held','awaiting_payment') and p_state='cancelled')) then raise exception 'Invalid reservation transition'; end if;
  update reservations set status=p_state where id=booking.id;
  if p_state in ('cancelled','no_show') then update inventory_allocations set active=false where reservation_id=booking.id; end if;
  if p_state='checked_out' then
    insert into operational_tasks(property_id,bedroom_id,kind,title,priority)
    select p_property,bedroom_id,'housekeeping','Departure clean','normal' from inventory_allocations where reservation_id=booking.id;
  end if;
  insert into audit_log(property_id,actor,action,record_id,details)
  values(p_property,p_actor,'staff.reservation_transition',booking.id,jsonb_build_object('previous',booking.status,'state',p_state));
end $$;

create function allocate_external(p_property uuid,p_unit uuid,p_kind text,p_start date,p_end date,p_source text,p_name text,p_actor uuid,p_ref text default null)
returns uuid language plpgsql set search_path=public as $$
declare booking uuid; selected uuid[]; period daterange;
begin
  if p_source not in ('maintenance','event','staff','walk_in','ota') or p_kind not in ('house','bedroom')
    or p_end-p_start not between 1 and 365 then raise exception 'Invalid inventory block'; end if;
  perform 1 from properties where id=p_property for update;
  if not found then raise exception 'Property is unavailable'; end if;
  if p_ref is not null then
    select id into booking from reservations where property_id=p_property and source=p_source and external_ref=p_ref;
    if found then return booking; end if;
  end if;
  perform expire_holds(p_property);
  select array_agg(id order by id) into selected from bedrooms where property_id=p_property
    and ((p_kind='house' and house_id=p_unit) or (p_kind='bedroom' and id=p_unit));
  if selected is null then raise exception 'No matching inventory'; end if;
  period := daterange(p_start,p_end,'[)');
  insert into reservations(property_id,status,source,external_ref,stay,guest_name,adults,total_paise,due_now_paise,price_snapshot)
    values(p_property,'confirmed',p_source,p_ref,period,p_name,1,0,0,'{}') returning id into booking;
  insert into reservation_items(reservation_id,house_id,bedroom_id,price_paise)
    values(booking,case when p_kind='house' then p_unit end,case when p_kind='bedroom' then p_unit end,0);
  insert into inventory_allocations(reservation_id,property_id,bedroom_id,stay)
    select booking,p_property,unnest(selected),period;
  insert into audit_log(property_id,actor,action,record_id) values(p_property,p_actor,'staff.inventory_allocation',booking);
  return booking;
end $$;

create function move_stock(p_property uuid,p_item uuid,p_delta numeric,p_reason text,p_actor uuid,p_operation uuid)
returns void language plpgsql set search_path=public as $$
begin
  perform 1 from stock_items where id=p_item and property_id=p_property for update;
  if not found then raise exception 'Stock item not found'; end if;
  if exists(select 1 from stock_movements where id=p_operation) then return; end if;
  update stock_items set quantity=quantity+p_delta where id=p_item and property_id=p_property;
  insert into stock_movements(id,property_id,item_id,delta,reason,actor) values(p_operation,p_property,p_item,p_delta,p_reason,p_actor);
end $$;

create function save_event_quote(p_property uuid,p_enquiry uuid,p_items jsonb,p_actor uuid)
returns uuid language plpgsql set search_path=public as $$
declare quote uuid; version_number int; total bigint;
begin
  perform 1 from enquiries where id=p_enquiry and property_id=p_property and kind='event' and state<>'closed' for update;
  if not found then raise exception 'Enquiry unavailable'; end if;
  select coalesce(max(version),0)+1 into version_number from event_quotes where enquiry_id=p_enquiry;
  select sum((item->>'amount')::bigint) into total from jsonb_array_elements(p_items) item;
  insert into event_quotes(enquiry_id,version,items,total_paise,created_by)
    values(p_enquiry,version_number,p_items,total,p_actor) returning id into quote;
  update enquiries set state='quoted' where id=p_enquiry;
  return quote;
end $$;

create function place_food_order(p_booking uuid,p_item uuid,p_qty integer,p_note text)
returns uuid language plpgsql set search_path=public as $$
declare booking reservations; meal menu_items; order_id uuid;
begin
  select * into booking from reservations where id=p_booking and status='checked_in' for update;
  if not found then raise exception 'An active stay is required'; end if;
  select * into meal from menu_items where id=p_item and property_id=booking.property_id and available for share;
  if not found then raise exception 'Menu item is unavailable'; end if;
  insert into food_orders(property_id,reservation_id,menu_item_id,item_name,quantity,subtotal_paise,note)
  values(booking.property_id,p_booking,meal.id,meal.name,p_qty,meal.rate_paise::bigint*p_qty,p_note)
  returning id into order_id;
  return order_id;
end $$;

create function launch_booking(p_property uuid,p_actor uuid,p_bedrooms int,p_enabled boolean)
returns void language plpgsql set search_path=public as $$
declare property properties;
begin
  select * into property from properties where id=p_property for update;
  if not found then raise exception 'Property unavailable'; end if;
  if p_enabled and (
    (select count(*) from bedrooms where property_id=p_property)<>p_bedrooms or p_bedrooms<1
    or not exists(select 1 from houses where property_id=p_property)
    or exists(select 1 from houses h where h.property_id=p_property and
      (h.name is null or h.capacity is null or not exists(select 1 from bedrooms b where b.house_id=h.id)))
    or exists(select 1 from bedrooms where property_id=p_property and (name is null or capacity is null))
    or not exists(select 1 from houses h where h.property_id=p_property and h.published and
      (h.whole_booking or (h.room_booking and exists(select 1 from bedrooms b where b.house_id=h.id and b.published))))
    or (select count(*) from cms_entries where property_id=p_property and locale='en' and published
      and slug in ('terms','privacy','cancellation','refunds','check-in','payment','house-rules','pets'))<>8
  ) then raise exception 'Launch requirements are incomplete'; end if;
  update properties set booking_enabled=p_enabled,launch_approved_at=case when p_enabled then now() end,
    launch_approved_by=case when p_enabled then p_actor end where id=p_property;
  insert into audit_log(property_id,actor,action,record_id) values(p_property,p_actor,case when p_enabled then 'launch.enabled' else 'launch.disabled' end,p_property);
end $$;

create function new_property(p_source uuid,p_user uuid,p_name text,p_slug text) returns uuid
language plpgsql set search_path=public as $$
declare org uuid; created uuid;
begin
  select p.organisation_id into org from properties p join staff_assignments s on s.property_id=p.id
  where p.id=p_source and s.user_id=p_user and s.role='owner' and s.active;
  if not found then raise exception 'Owner permission required'; end if;
  insert into properties(name,slug,organisation_id) values(p_name,p_slug,org) returning id into created;
  insert into staff_assignments(user_id,property_id,role) values(p_user,created,'owner');
  return created;
end $$;
do $$
declare val text;
begin
  foreach val in array array['guest_requests','reviews','event_quotes','operational_tasks','stock_items','stock_movements','expenses','menu_items','food_orders'] loop
    execute format('alter table %I enable row level security',val);
    execute format('revoke all on %I from anon,authenticated',val);
    execute format('grant all on %I to service_role',val);
  end loop;
end $$;
revoke execute on function operate_reservation(uuid,uuid,text,uuid), allocate_external(uuid,uuid,text,date,date,text,text,uuid,text),
 move_stock(uuid,uuid,numeric,text,uuid,uuid), save_event_quote(uuid,uuid,jsonb,uuid),place_food_order(uuid,uuid,integer,text),
 launch_booking(uuid,uuid,int,boolean),new_property(uuid,uuid,text,text) from public,anon,authenticated;
grant execute on function operate_reservation(uuid,uuid,text,uuid), allocate_external(uuid,uuid,text,date,date,text,text,uuid,text),
 move_stock(uuid,uuid,numeric,text,uuid,uuid), save_event_quote(uuid,uuid,jsonb,uuid),place_food_order(uuid,uuid,integer,text),
 launch_booking(uuid,uuid,int,boolean),new_property(uuid,uuid,text,text) to service_role;
