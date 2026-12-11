create table loyalty_programs (
  property_id uuid primary key references properties,
  active boolean not null default false,
  earn_bps integer not null check(earn_bps between 1 and 10000),
  referral_points integer not null default 0 check(referral_points between 0 and 1000000),
  reward_points integer not null check(reward_points between 1 and 1000000),
  reward_paise integer not null check(reward_paise between 1 and 100000000),
  minimum_referral_paise integer not null default 0 check(minimum_referral_paise>=0),
  reward_days integer not null default 90 check(reward_days between 1 and 365)
);
create table loyalty_memberships (
  property_id uuid not null references properties,
  user_id uuid not null references auth.users,
  referral_code text not null unique,
  referred_by uuid,
  created_at timestamptz not null default now(),
  primary key(property_id,user_id),
  foreign key(property_id,referred_by) references loyalty_memberships(property_id,user_id),
  check(user_id<>referred_by)
);
create table loyalty_ledger (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null,
  user_id uuid not null,
  reservation_id uuid references reservations,
  coupon_id uuid references coupons,
  delta bigint not null check(delta<>0),
  reason text not null check(reason in ('stay','referral','redeemed','adjustment')),
  created_at timestamptz not null default now(),
  foreign key(property_id,user_id) references loyalty_memberships(property_id,user_id)
);
create unique index loyalty_credited_stay on loyalty_ledger(reservation_id,user_id,reason) where reservation_id is not null;
create unique index loyalty_first_referral on loyalty_ledger(property_id,reservation_id) where reason='referral';
create table referral_qualified (
  property_id uuid not null,
  user_id uuid not null,
  reservation_id uuid not null unique references reservations,
  primary key(property_id,user_id),
  foreign key(property_id,user_id) references loyalty_memberships(property_id,user_id)
);
create table coupon_recipients (
  coupon_id uuid primary key references coupons,
  user_id uuid not null references auth.users
);

create function enroll_loyalty(p_property uuid,p_user uuid,p_referral text)
returns boolean language plpgsql set search_path=public as $$
declare referred uuid;
begin
  if not exists(select 1 from loyalty_programs p join properties r on r.id=p.property_id where p.property_id=p_property and p.active and r.published)
  then return false; end if;
  if nullif(trim(p_referral),'') is not null then
    select user_id into referred from loyalty_memberships where property_id=p_property and referral_code=upper(trim(p_referral)) and user_id<>p_user;
    if not found then return false; end if;
  end if;
  insert into loyalty_memberships(property_id,user_id,referral_code,referred_by)
    values(p_property,p_user,upper(replace(gen_random_uuid()::text,'-','')),referred) on conflict(property_id,user_id) do nothing;
  return true;
end $$;
create function earn_stay_points(p_reservation uuid) returns void language plpgsql set search_path=public as $$
declare stay reservations; program loyalty_programs; member loyalty_memberships; paid bigint; points bigint;
begin
  select * into stay from reservations where id=p_reservation and status='checked_out' and source='direct' and user_id is not null;
  if not found then return; end if;
  select * into program from loyalty_programs where property_id=stay.property_id and active;
  if not found then return; end if;
  select * into member from loyalty_memberships where property_id=stay.property_id and user_id=stay.user_id;
  if not found then return; end if;
  select coalesce(sum(amount_paise),0) into paid from payments where reservation_id=stay.id and state='captured';
  if paid<stay.total_paise then return; end if;
  select greatest(0,paid-coalesce(sum(amount_paise),0)) into paid from refunds where reservation_id=stay.id and state='processed';
  if paid<stay.total_paise then return; end if;
  points:=paid*program.earn_bps/1000000;
  if points>0 then
    insert into loyalty_ledger(property_id,user_id,reservation_id,delta,reason) values(stay.property_id,stay.user_id,stay.id,points,'stay')
      on conflict do nothing;
  end if;
  if member.referred_by is not null and program.referral_points>0 and stay.total_paise>=program.minimum_referral_paise then
    insert into referral_qualified values(stay.property_id,stay.user_id,stay.id) on conflict do nothing;
    if found then
      insert into loyalty_ledger(property_id,user_id,reservation_id,delta,reason)
      values(stay.property_id,member.referred_by,stay.id,program.referral_points,'referral') on conflict do nothing;
    end if;
  end if;
end $$;
create function loyalty_stay_closed() returns trigger language plpgsql set search_path=public as $$
begin
  if tg_table_name='payments' then
    if new.state='captured' and old.state<>'captured' then perform earn_stay_points(new.reservation_id); end if;
  elsif new.status='checked_out' and old.status<>'checked_out' then perform earn_stay_points(new.id);
  end if;
  return new;
end $$;
create trigger loyalty_on_checkout after update of status on reservations for each row execute function loyalty_stay_closed();
create trigger loyalty_on_balance after update of state on payments for each row execute function loyalty_stay_closed();

create function redeem_loyalty(p_property uuid,p_user uuid,p_operation uuid) returns text language plpgsql set search_path=public as $$
declare program loyalty_programs; coupon uuid; code text; balance bigint;
begin
  perform 1 from loyalty_memberships where property_id=p_property and user_id=p_user for update;
  if not found then raise exception 'Membership required'; end if;
  select c.code into code from loyalty_ledger l join coupons c on c.id=l.coupon_id
    where l.id=p_operation and l.property_id=p_property and l.user_id=p_user;
  if found then return code; end if;
  select * into program from loyalty_programs where property_id=p_property and active;
  if not found then raise exception 'Programme unavailable'; end if;
  select coalesce(sum(delta),0) into balance from loyalty_ledger where property_id=p_property and user_id=p_user;
  if balance<program.reward_points then raise exception 'Points balance too low'; end if;
  code:='R-'||upper(substr(replace(gen_random_uuid()::text,'-',''),1,26));
  insert into coupons(property_id,code,amount,kind,active,eligible_stay,minimum_subtotal,max_uses)
    values(p_property,code,program.reward_paise,'fixed',true,daterange(current_date,current_date+program.reward_days),
      program.reward_paise::bigint+100,1) returning id into coupon;
  insert into coupon_recipients values(coupon,p_user);
  insert into loyalty_ledger(id,property_id,user_id,coupon_id,delta,reason)
    values(p_operation,p_property,p_user,coupon,-program.reward_points,'redeemed');
  return code;
end $$;

create function verify_reward_coupon_owner() returns trigger language plpgsql set search_path=public as $$
begin
  if exists(select 1 from coupon_recipients c join reservations r on r.id=new.reservation_id
    where c.coupon_id=new.coupon_id and c.user_id is distinct from r.user_id) then raise exception 'Reward belongs to another account'; end if;
  return new;
end $$;
create trigger restrict_reward_coupon before insert on coupon_uses for each row execute function verify_reward_coupon_owner();

do $$
declare val text;
begin
  foreach val in array array['loyalty_programs','loyalty_memberships','loyalty_ledger','referral_qualified','coupon_recipients'] loop
    execute format('alter table %I enable row level security',val);
    execute format('revoke all on %I from anon,authenticated',val);
    execute format('grant all on %I to service_role',val);
  end loop;
end $$;
revoke execute on function enroll_loyalty(uuid,uuid,text),earn_stay_points(uuid),loyalty_stay_closed(),redeem_loyalty(uuid,uuid,uuid),verify_reward_coupon_owner()
  from public,anon,authenticated;
grant execute on function enroll_loyalty(uuid,uuid,text),redeem_loyalty(uuid,uuid,uuid) to service_role;
