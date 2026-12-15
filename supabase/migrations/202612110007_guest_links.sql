create table booking_access_links (
  reservation_id uuid primary key references reservations,
  token_hash text not null unique check(length(token_hash)=64),
  expires_at timestamptz not null,
  used_at timestamptz
);
create table email_jobs (
  id uuid primary key default gen_random_uuid(),
  reservation_id uuid not null unique references reservations,
  state text not null default 'queued' check(state in ('queued','processing','sent','failed')),
  attempts integer not null default 0,
  available_at timestamptz not null default now(),
  provider_id text,
  created_at timestamptz not null default now()
);
create function enqueue_confirmation() returns trigger language plpgsql set search_path=public as $$
begin
  if old.status<>'confirmed' and new.status='confirmed' and new.source='direct' and new.guest_email is not null then
    insert into email_jobs(reservation_id) values(new.id) on conflict do nothing;
  end if;
  return new;
end $$;
create trigger confirmation_job after update of status on reservations for each row execute function enqueue_confirmation();
create function claim_email_jobs(p_limit int)
returns setof email_jobs language plpgsql set search_path=public as $$
begin
  update email_jobs set state='failed' where state in ('queued','processing') and available_at<=now() and (attempts>=5 or
    (attempts>0 and created_at<now()-interval '20 hours'));
  return query update email_jobs set state='processing',attempts=attempts+1,available_at=now()+interval '3 minutes'
    where id in (select id from email_jobs where state in ('queued','processing') and available_at<=now()
      order by available_at limit least(p_limit,10) for update skip locked) returning *;
end $$;
create function exchange_guest_access(p_reservation uuid,p_token text,p_new_hash text)
returns boolean language plpgsql set search_path=public as $$
begin
  perform 1 from reservations where id=p_reservation for update;
  if not found or length(p_new_hash)<>64 then return false; end if;
  update booking_access_links set used_at=now() where reservation_id=p_reservation and token_hash=p_token and expires_at>now() and used_at is null;
  if not found then return false; end if;
  update reservations set access_hash=p_new_hash where id=p_reservation;
  return true;
end $$;
create function allocate_new_bedroom() returns trigger language plpgsql set search_path=public as $$
begin
  insert into inventory_allocations(reservation_id,property_id,bedroom_id,stay)
  select r.id,new.property_id,new.id,r.stay from reservations r
  join reservation_items li on li.reservation_id=r.id and li.house_id=new.house_id
  where r.property_id=new.property_id and upper(r.stay)>current_date and
    (r.status in ('confirmed','checked_in','checked_out') or (r.status in ('held','awaiting_payment') and r.expires_at>now()));
  return new;
end $$;
create trigger bedroom_house_allocations after insert on bedrooms for each row execute function allocate_new_bedroom();
alter table booking_access_links enable row level security;
alter table email_jobs enable row level security;
revoke all on booking_access_links,email_jobs from anon,authenticated;
grant all on booking_access_links,email_jobs to service_role;
revoke execute on function enqueue_confirmation(),claim_email_jobs(int),exchange_guest_access(uuid,text,text),allocate_new_bedroom() from public,anon,authenticated;
grant execute on function claim_email_jobs(int),exchange_guest_access(uuid,text,text) to service_role;
