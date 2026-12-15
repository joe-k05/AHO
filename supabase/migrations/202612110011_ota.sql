create table ota_channels (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references properties,
  name text not null,
  active boolean not null default false,
  unique(id,property_id)
);
create table ota_mappings (
  channel_id uuid not null,
  property_id uuid not null references properties,
  external_room text not null,
  house_id uuid,
  bedroom_id uuid,
  primary key(channel_id,external_room),
  foreign key(channel_id,property_id) references ota_channels(id,property_id),
  foreign key(house_id,property_id) references houses(id,property_id),
  foreign key(bedroom_id,property_id) references bedrooms(id,property_id),
  check((house_id is null)<>(bedroom_id is null))
);
create table ota_deliveries (
  channel_id uuid not null references ota_channels,
  event_id text not null,
  reservation_key text not null,
  action text not null check(action in ('reserve','cancel')),
  state text not null check(state in ('processed','conflict','unmapped','ignored')),
  detail text,
  created_at timestamptz not null default now(),
  primary key(channel_id,event_id)
);
create table ota_cancellations (
  channel_id uuid not null references ota_channels,
  reservation_key text not null,
  primary key(channel_id,reservation_key)
);
create function import_ota_event(p_channel uuid,p_event text,p_key text,p_action text,p_mapping text,
  p_start date,p_end date,p_guest text) returns text language plpgsql set search_path=public as $$
declare channel ota_channels; mapping ota_mappings; reference text; reservation reservations; outcome text; details text;
begin
  select * into channel from ota_channels where id=p_channel and active;
  if not found then return 'disabled'; end if;
  perform 1 from properties where id=channel.property_id for update;
  select * into channel from ota_channels where id=p_channel and active for share;
  if not found then return 'disabled'; end if;
  select state into outcome from ota_deliveries where channel_id=p_channel and event_id=p_event;
  if found and outcome not in ('conflict','unmapped') then return 'duplicate'; end if;
  reference:=p_channel::text||':'||p_key;
  if p_action='cancel' then
    select * into reservation from reservations where property_id=channel.property_id and source='ota' and external_ref=reference;
    if found and reservation.status in ('checked_in','checked_out') then
      outcome:='conflict'; details:='In-house or completed stay requires manual resolution';
    else
      insert into ota_cancellations values(p_channel,p_key) on conflict do nothing;
      if reservation.status='confirmed' then
        perform operate_reservation(channel.property_id,reservation.id,'cancelled',null);
      end if;
      outcome:='processed';
    end if;
  elsif p_action='reserve' then
    if exists(select 1 from ota_cancellations where channel_id=p_channel and reservation_key=p_key) then outcome:='ignored';
    else
      select * into mapping from ota_mappings where channel_id=p_channel and external_room=p_mapping;
      if not found then outcome:='unmapped'; details:='Accommodation mapping required';
      else
        begin
          perform allocate_external(channel.property_id,coalesce(mapping.house_id,mapping.bedroom_id),
            case when mapping.house_id is null then 'bedroom' else 'house' end,p_start,p_end,'ota',p_guest,null,reference);
          outcome:='processed';
        exception when exclusion_violation then outcome:='conflict'; details:='Dates overlap existing inventory';
        end;
      end if;
    end if;
  else raise exception 'Unsupported OTA event';
  end if;
  insert into ota_deliveries(channel_id,event_id,reservation_key,action,state,detail)
    values(p_channel,p_event,p_key,p_action,outcome,details)
    on conflict(channel_id,event_id) do update set state=excluded.state,detail=excluded.detail;
  return outcome;
end $$;
alter table ota_channels enable row level security;
alter table ota_mappings enable row level security;
alter table ota_deliveries enable row level security;
alter table ota_cancellations enable row level security;
revoke all on ota_channels,ota_mappings,ota_deliveries,ota_cancellations from anon,authenticated;
grant all on ota_channels,ota_mappings,ota_deliveries,ota_cancellations to service_role;
revoke execute on function import_ota_event(uuid,text,text,text,text,date,date,text) from public,anon,authenticated;
grant execute on function import_ota_event(uuid,text,text,text,text,date,date,text) to service_role;
