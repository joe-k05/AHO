create function audit_reservation() returns trigger language plpgsql set search_path = public as $$
begin
  if tg_op = 'INSERT' or old.status is distinct from new.status then
    insert into audit_log(property_id,actor,action,record_id,details)
    values(new.property_id,auth.uid(),'reservation.' || new.status,new.id,jsonb_build_object('source',new.source));
  end if;
  return new;
end $$;
create trigger reservation_audit after insert or update of status on reservations for each row execute function audit_reservation();
create function lock_inventory_property() returns trigger language plpgsql set search_path = public as $$
begin
  if tg_op = 'UPDATE' and old.property_id <> new.property_id then raise exception 'Use a new record for another property'; end if;
  if tg_op = 'DELETE' then
    perform 1 from properties where id=old.property_id for update;
    return old;
  end if;
  perform 1 from properties where id=new.property_id for update;
  if tg_table_name='bedrooms' and tg_op='UPDATE' then
    if old.house_id <> new.house_id then raise exception 'Use a new bedroom record when moving inventory'; end if;
  end if;
  return new;
end $$;
create trigger lock_house before insert or update or delete on houses for each row execute function lock_inventory_property();
create trigger lock_bedroom before insert or update or delete on bedrooms for each row execute function lock_inventory_property();

create function expire_holds(p_property uuid default null) returns int language plpgsql set search_path = public as $$
declare property uuid; expired int := 0; released int;
begin
  for property in select id from properties where p_property is null or id=p_property order by id for update loop
    with changed as (
      update reservations set status='expired' where property_id=property
      and status in ('held','awaiting_payment') and expires_at <= clock_timestamp() returning id
    )
    update inventory_allocations set active=false where reservation_id in (select id from changed);
    get diagnostics released = row_count;
    expired := expired + released;
  end loop;
  delete from rate_buckets where window_start < now() - interval '1 day';
  return expired;
end $$;

create function quote_stay(p_property uuid, p_start date, p_end date, p_units jsonb, p_adults int, p_children int, p_pets int)
returns jsonb language plpgsql stable set search_path = public as $$
declare
  property properties; unit jsonb; target uuid; kind text; unit_name text;
  base integer; unit_capacity integer; unit_bedrooms uuid[]; all_bedrooms uuid[] := '{}';
  requested_stay daterange; unit_total bigint; nightly jsonb; items jsonb := '[]';
  subtotal bigint := 0; tax bigint; capacity_total int := 0;
begin
  select * into property from properties where id=p_property;
  if not found or not property.booking_enabled then raise exception 'Booking is unavailable'; end if;
  if p_start is null or p_end is null or p_start < (now() at time zone property.timezone)::date
    or p_end-p_start not between 1 and 30 or p_start > (now() at time zone property.timezone)::date+730
    or p_adults not between 1 and 100 or p_children not between 0 and 100 or p_pets <> 0
    or jsonb_typeof(p_units) <> 'array' or jsonb_array_length(p_units) not between 1 and 12 then
    raise exception 'Invalid stay details';
  end if;
  requested_stay := daterange(p_start,p_end,'[)');
  for unit in select value from jsonb_array_elements(p_units) loop
    target := (unit->>'id')::uuid;
    kind := unit->>'kind';
    if kind='house' then
      select h.name,h.rate_paise,h.capacity into unit_name,base,unit_capacity from houses h
      where h.id=target and h.property_id=p_property and h.published and h.whole_booking and not h.out_of_service;
      if not found then raise exception 'Accommodation is unavailable'; end if;
      select array_agg(b.id order by b.id) into unit_bedrooms from bedrooms b where b.house_id=target
      having count(*)>0 and bool_and(b.capacity is not null and not b.out_of_service);
    elsif kind='bedroom' then
      select b.name,b.rate_paise,b.capacity,array[b.id] into unit_name,base,unit_capacity,unit_bedrooms
      from bedrooms b join houses h on h.id=b.house_id
      where b.id=target and b.property_id=p_property and b.published and not b.out_of_service
      and h.published and h.room_booking and not h.out_of_service;
      if not found then raise exception 'Accommodation is unavailable'; end if;
    else raise exception 'Unknown accommodation type';
    end if;
    if base is null or unit_capacity is null or unit_bedrooms is null or all_bedrooms && unit_bedrooms then
      raise exception 'Accommodation is unavailable or duplicated';
    end if;
    all_bedrooms := all_bedrooms || unit_bedrooms;
    capacity_total := capacity_total + unit_capacity;
    select sum(amount), jsonb_agg(jsonb_build_object('date',p_start+day_index,'amount',amount) order by day_index)
    into unit_total,nightly from (
      select day_index, coalesce((
        select r.nightly_paise from rate_rules r where r.property_id=p_property and r.dates @> (p_start+day_index)
        and extract(isodow from p_start+day_index)::int = any(r.weekdays)
        and ((r.house_id is null and r.bedroom_id is null)
          or (kind='house' and r.house_id=target) or (kind='bedroom' and r.bedroom_id=target))
        order by r.priority desc,(r.house_id is not null or r.bedroom_id is not null) desc,r.id limit 1
      ),base) amount from generate_series(0,p_end-p_start-1) day_index
    ) nights;
    subtotal := subtotal + unit_total;
    items := items || jsonb_build_array(jsonb_build_object('id',target,'kind',kind,'name',unit_name,'amount',unit_total,'nights',nightly));
  end loop;
  if capacity_total < p_adults+p_children then raise exception 'Guest count exceeds capacity'; end if;
  if exists (
    select from inventory_allocations a join reservations r on r.id=a.reservation_id
    where a.bedroom_id=any(all_bedrooms) and a.active and a.stay && requested_stay
    and (r.status not in ('held','awaiting_payment') or r.expires_at > now())
  ) then raise exception 'Stay is unavailable'; end if;
  tax := (subtotal*property.gst_bps+5000)/10000;
  return jsonb_build_object('items',items,'subtotal',subtotal,'tax',tax,'total',subtotal+tax,'currency',property.currency,
    'bedrooms',all_bedrooms,'advance',case when property.advance_bps is not null
    then least(subtotal+tax,greatest(100,((subtotal+tax)*property.advance_bps+9999)/10000)) end);
end $$;

create function create_booking(p_property uuid,p_start date,p_end date,p_units jsonb,p_adults int,p_children int,
  p_pets int,p_name text,p_email text,p_user uuid,p_access_hash text,p_partial boolean,p_expected bigint,p_policy jsonb)
returns uuid language plpgsql set search_path = public as $$
declare property properties; quote jsonb; item jsonb; booking uuid; total bigint; advance bigint; policies jsonb;
begin
  select * into property from properties where id=p_property for update;
  perform expire_holds(p_property);
  select jsonb_object_agg(slug,jsonb_build_object('revision',revision,'title',title,'body',body)), count(*)
  into policies, total from cms_entries where property_id=p_property and published and locale='en'
    and slug in ('terms','privacy','cancellation','refunds','check-in','payment','house-rules','pets');
  if total<>8 or policies is distinct from p_policy then raise exception 'Booking policies changed or are unavailable'; end if;
  quote := quote_stay(p_property,p_start,p_end,p_units,p_adults,p_children,p_pets);
  total := (quote->>'total')::bigint;
  advance := case when p_partial then (quote->>'advance')::bigint else total end;
  if total <> p_expected or advance is null or advance < 100 or length(p_access_hash) <> 64 then
    raise exception 'Price or payment option changed';
  end if;
  if p_partial and total-advance between 1 and 99 then raise exception 'Balance is below the gateway minimum'; end if;
  insert into reservations(property_id,user_id,status,stay,guest_name,guest_email,adults,children,pets,total_paise,
    due_now_paise,price_snapshot,policy_snapshot,expires_at,access_hash)
  values(p_property,p_user,'held',daterange(p_start,p_end,'[)'),p_name,lower(p_email),p_adults,p_children,p_pets,total,
    advance,quote-'bedrooms',policies,clock_timestamp()+make_interval(mins=>property.hold_minutes),p_access_hash)
  returning id into booking;
  for item in select value from jsonb_array_elements(quote->'items') loop
    insert into reservation_items(reservation_id,house_id,bedroom_id,price_paise)
    values(booking,case when item->>'kind'='house' then (item->>'id')::uuid end,
      case when item->>'kind'='bedroom' then (item->>'id')::uuid end,(item->>'amount')::bigint);
  end loop;
  insert into inventory_allocations(reservation_id,property_id,bedroom_id,stay)
  select booking,p_property,value::uuid,daterange(p_start,p_end,'[)') from jsonb_array_elements_text(quote->'bedrooms');
  return booking;
end $$;

create function start_payment(p_booking uuid,p_kind text) returns payments language plpgsql set search_path=public as $$
declare property uuid; booking reservations; payment payments; amount bigint;
begin
  select property_id into property from reservations where id=p_booking;
  if not found then raise exception 'Reservation unavailable'; end if;
  perform 1 from properties where id=property for update;
  select * into booking from reservations where id=p_booking for update;
  if p_kind='advance' and booking.status in ('held','awaiting_payment') and booking.expires_at>clock_timestamp() then
    amount := booking.due_now_paise;
  elsif p_kind='balance' and booking.status in ('confirmed','checked_in','checked_out') then
    amount := booking.total_paise-booking.due_now_paise;
  else raise exception 'Payment is unavailable';
  end if;
  if amount < 100 then raise exception 'Payment is below the gateway minimum'; end if;
  insert into payments(reservation_id,kind,amount_paise) values(p_booking,p_kind,amount)
  on conflict(reservation_id,kind) do nothing returning * into payment;
  if not found then
    select * into payment from payments where reservation_id=p_booking and kind=p_kind;
    if payment.state <> 'open' then raise exception 'Payment is already processing or settled'; end if;
  elsif p_kind='advance' then
    update reservations set status='awaiting_payment' where id=p_booking;
  end if;
  return payment;
end $$;

create table payment_exceptions (
  gateway_payment_id text primary key, reservation_id uuid references reservations,
  gateway_order_id text not null, amount_paise bigint not null, currency text not null,
  reason text not null, resolution text, created_at timestamptz not null default now()
);
alter table payment_exceptions enable row level security;
revoke all on payment_exceptions from anon, authenticated;
grant all on payment_exceptions to service_role;

create function capture_payment(p_event text,p_order text,p_payment text,p_amount bigint,p_currency text)
returns text language plpgsql set search_path = public as $$
declare payment payments; booking reservations; property uuid; reason text;
begin
  insert into gateway_events(event_id) values(p_event) on conflict do nothing;
  if not found then return 'duplicate'; end if;
  select * into payment from payments where gateway_order_id=p_order;
  if not found then raise exception 'Unrecognised gateway order'; end if;
  select property_id into property from reservations where id=payment.reservation_id;
  perform 1 from properties where id=property for update;
  select * into booking from reservations where id=payment.reservation_id for update;
  select * into payment from payments where gateway_order_id=p_order for update;
  if payment.gateway_payment_id=p_payment then return 'duplicate'; end if;
  if payment.state <> 'open' then reason := 'Payment order already settled';
  elsif payment.amount_paise<>p_amount or payment.currency<>p_currency then reason := 'Amount or currency mismatch';
  elsif payment.kind='advance' and (booking.status not in ('held','awaiting_payment') or booking.expires_at<=clock_timestamp()
      or not exists(select 1 from inventory_allocations where reservation_id=booking.id and active)) then
    reason := 'Inventory hold expired or released';
    perform expire_holds(property);
  elsif payment.kind='balance' and booking.status not in ('confirmed','checked_in','checked_out') then
    reason := 'Balance captured for an inactive reservation';
  end if;
  if reason is not null then
    insert into payment_exceptions values(p_payment,booking.id,p_order,p_amount,p_currency,reason,null,now()) on conflict do nothing;
    if payment.state='open' then update payments set state='review',gateway_payment_id=p_payment where id=payment.id; end if;
    return 'review';
  end if;
  update payments set state='captured',gateway_payment_id=p_payment where id=payment.id;
  if payment.kind='advance' then update reservations set status='confirmed',expires_at=null where id=booking.id; end if;
  insert into audit_log(property_id,action,record_id,details) values(property,'payment.captured',booking.id,jsonb_build_object('kind',payment.kind,'amount',p_amount));
  return 'captured';
end $$;

create function rate_limit(p_scope text,p_bucket text,p_max int) returns boolean language sql set search_path=public as $$
  insert into rate_buckets(scope,bucket,window_start,hits) values(p_scope,p_bucket,date_trunc('hour',now()),1)
  on conflict(scope,bucket,window_start) do update set hits=least(rate_buckets.hits+1,p_max+1)
  returning hits<=p_max;
$$;

revoke execute on function audit_reservation(),lock_inventory_property(),snapshot_cms(),
  expire_holds(uuid),quote_stay(uuid,date,date,jsonb,int,int,int),
  create_booking(uuid,date,date,jsonb,int,int,int,text,text,uuid,text,boolean,bigint,jsonb),
  start_payment(uuid,text),capture_payment(text,text,text,bigint,text),rate_limit(text,text,int) from public,anon,authenticated;
grant execute on function expire_holds(uuid),quote_stay(uuid,date,date,jsonb,int,int,int),
  create_booking(uuid,date,date,jsonb,int,int,int,text,text,uuid,text,boolean,bigint,jsonb),
  start_payment(uuid,text),capture_payment(text,text,text,bigint,text),rate_limit(text,text,int) to service_role;
