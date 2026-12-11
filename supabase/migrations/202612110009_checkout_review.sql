create function create_reviewed_booking(p_property uuid,p_start date,p_end date,p_units jsonb,p_adults int,p_children int,
  p_pets int,p_name text,p_email text,p_user uuid,p_access_hash text,p_partial boolean,p_expected bigint,p_due bigint,p_policy jsonb,p_code text)
returns uuid language plpgsql set search_path=public as $$
declare booking uuid; actual_due bigint;
begin
  booking:=create_discounted_booking(p_property,p_start,p_end,p_units,p_adults,p_children,p_pets,p_name,p_email,p_user,
    p_access_hash,p_partial,p_expected,p_policy,p_code);
  select due_now_paise into actual_due from reservations where id=booking;
  if actual_due is distinct from p_due then raise exception 'The amount payable has changed'; end if;
  return booking;
end $$;
revoke execute on function create_reviewed_booking(uuid,date,date,jsonb,int,int,int,text,text,uuid,text,boolean,bigint,bigint,jsonb,text)
  from public,anon,authenticated;
grant execute on function create_reviewed_booking(uuid,date,date,jsonb,int,int,int,text,text,uuid,text,boolean,bigint,bigint,jsonb,text) to service_role;
