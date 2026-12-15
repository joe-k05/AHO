create table coupons (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references properties,
  code text not null check(code ~ '^[A-Z0-9][A-Z0-9-]{1,29}$'),
  amount bigint not null check(amount>0),
  kind text not null check(kind in ('fixed','percent')),
  active boolean not null default false,
  eligible_stay daterange not null check(not isempty(eligible_stay)),
  minimum_subtotal bigint not null default 0 check(minimum_subtotal>=0),
  minimum_nights int not null default 1 check(minimum_nights between 1 and 30),
  max_uses int check(max_uses>0),
  per_guest_limit int check(per_guest_limit>0),
  check(kind='fixed' or amount<=10000),
  unique(property_id,code)
);
create table coupon_uses (
  reservation_id uuid primary key references reservations,
  coupon_id uuid not null references coupons,
  discount_paise bigint not null check(discount_paise>0)
);
create index coupon_usage on coupon_uses(coupon_id);
create function quote_with_coupon(p_property uuid,p_start date,p_end date,p_units jsonb,p_adults int,p_children int,p_pets int,
  p_code text default null,p_guest text default null)
returns jsonb language plpgsql stable set search_path=public as $$
declare quote jsonb; offer coupons; subtotal bigint; discount bigint; tax bigint; final bigint;
  property properties; used int; by_guest int;
begin
  quote:=quote_stay(p_property,p_start,p_end,p_units,p_adults,p_children,p_pets);
  if nullif(trim(p_code),'') is null then return quote; end if;
  select * into offer from coupons where property_id=p_property and code=upper(trim(p_code)) and active;
  subtotal:=(quote->>'subtotal')::bigint;
  if not found or not (offer.eligible_stay @> daterange(p_start,p_end,'[)')) or p_end-p_start<offer.minimum_nights
      or subtotal<offer.minimum_subtotal then raise exception 'Coupon unavailable'; end if;
  select count(*),count(*) filter(where r.guest_email=lower(p_guest)) into used,by_guest
    from coupon_uses u join reservations r on r.id=u.reservation_id where u.coupon_id=offer.id and
    (r.status in ('confirmed','checked_in','checked_out','no_show') or (r.status in ('held','awaiting_payment') and r.expires_at>now()));
  if used>=offer.max_uses or (p_guest is not null and by_guest>=offer.per_guest_limit) then raise exception 'Coupon limit reached'; end if;
  select * into property from properties where id=p_property;
  discount:=least(subtotal,case when offer.kind='fixed' then offer.amount else (subtotal*offer.amount+5000)/10000 end);
  tax:=((subtotal-discount)*property.gst_bps+5000)/10000;
  final:=subtotal-discount+tax;
  if final<100 or discount<1 then raise exception 'Coupon below payment minimum'; end if;
  return quote||jsonb_build_object('tax',tax,'discount',discount,'total',final,'coupon',offer.code,'coupon_id',offer.id,
    'advance',case when property.advance_bps is not null then least(final,greatest(100,(final*property.advance_bps+9999)/10000)) end);
end $$;
create function create_discounted_booking(p_property uuid,p_start date,p_end date,p_units jsonb,p_adults int,p_children int,
  p_pets int,p_name text,p_email text,p_user uuid,p_access_hash text,p_partial boolean,p_expected bigint,p_policy jsonb,p_code text)
returns uuid language plpgsql set search_path=public as $$
declare booking uuid; discounted jsonb; gross bigint; total bigint; due bigint;
begin
  if nullif(trim(p_code),'') is null then
    return create_booking(p_property,p_start,p_end,p_units,p_adults,p_children,p_pets,p_name,p_email,p_user,p_access_hash,p_partial,p_expected,p_policy);
  end if;
  perform 1 from properties where id=p_property for update;
  perform expire_holds(p_property);
  discounted:=quote_with_coupon(p_property,p_start,p_end,p_units,p_adults,p_children,p_pets,p_code,p_email);
  total:=(discounted->>'total')::bigint;
  due:=case when p_partial then (discounted->>'advance')::bigint else total end;
  if total<>p_expected or due is null or due<100 or total-due between 1 and 99 then raise exception 'Total or payment changed'; end if;
  gross:=(quote_stay(p_property,p_start,p_end,p_units,p_adults,p_children,p_pets)->>'total')::bigint;
  booking:=create_booking(p_property,p_start,p_end,p_units,p_adults,p_children,p_pets,p_name,p_email,p_user,p_access_hash,false,gross,p_policy);
  update reservations set total_paise=total,due_now_paise=due,price_snapshot=discounted-'bedrooms'-'coupon_id' where id=booking;
  insert into coupon_uses(reservation_id,coupon_id,discount_paise)
    values(booking,(discounted->>'coupon_id')::uuid,(discounted->>'discount')::bigint);
  return booking;
end $$;
alter table coupons enable row level security;
alter table coupon_uses enable row level security;
revoke all on coupons,coupon_uses from anon,authenticated;
grant all on coupons,coupon_uses to service_role;
revoke execute on function quote_with_coupon(uuid,date,date,jsonb,int,int,int,text,text),
 create_discounted_booking(uuid,date,date,jsonb,int,int,int,text,text,uuid,text,boolean,bigint,jsonb,text) from public,anon,authenticated;
grant execute on function quote_with_coupon(uuid,date,date,jsonb,int,int,int,text,text),
 create_discounted_booking(uuid,date,date,jsonb,int,int,int,text,text,uuid,text,boolean,bigint,jsonb,text) to service_role;
