create function property_summary(p_property uuid,p_start date,p_end date)
returns jsonb language sql stable set search_path=public as $$
  with bounds as (
    select (now() at time zone timezone)::date today,daterange(p_start,p_end,'[)') period
    from properties where id=p_property
  ), stays as (
    select * from reservations where property_id=p_property and source not in ('maintenance','event')
  ), active as (
    select * from stays where status in ('confirmed','checked_in','checked_out')
  ), received as (
    select coalesce(sum(p.amount_paise),0) amount from payments p join stays s on s.id=p.reservation_id
    where p.state='captured' and p.kind in ('advance','balance')
  )
  select jsonb_build_object(
    'Reservations', (select count(*) from stays where stay && bounds.period),
    'Arrivals today',(select count(*) from active where lower(stay)=bounds.today),
    'Departures today',(select count(*) from active where upper(stay)=bounds.today),
    'Guests checked in',(select coalesce(sum(adults+children),0) from active where status='checked_in'),
    'Bedrooms occupied tonight',(select count(distinct a.bedroom_id) from inventory_allocations a
      join active s on s.id=a.reservation_id where a.active and a.stay @> bounds.today),
    'Bedrooms configured',(select count(*) from bedrooms where property_id=p_property and not out_of_service),
    'Open operational tasks',(select count(*) from operational_tasks where property_id=p_property and state<>'complete'),
    'Low stock items',(select count(*) from stock_items where property_id=p_property and quantity<=reorder_level),
    'New enquiries',(select count(*) from enquiries where property_id=p_property and state='new'),
    'Captured accommodation payments',(select amount from received),
    'Outstanding accommodation balance', greatest(0,(select coalesce(sum(total_paise),0) from active) -
      (select coalesce(sum(p.amount_paise),0) from payments p join active a on p.reservation_id=a.id where p.state='captured')),
    'Approved expenses in period',(select coalesce(sum(amount_paise),0) from expenses
      where property_id=p_property and status='approved' and bounds.period @> incurred_on)
  ) from bounds;
$$;
revoke execute on function property_summary(uuid,date,date) from public,anon,authenticated;
grant execute on function property_summary(uuid,date,date) to service_role;
