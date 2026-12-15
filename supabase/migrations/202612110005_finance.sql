create table issued_documents (
  number bigint generated always as identity primary key,
  reservation_id uuid not null references reservations,
  payment_id uuid references payments,
  document_type text not null check(document_type in ('payment_receipt','pro_forma','tax_invoice','credit_note')),
  snapshot jsonb not null,
  issued_at timestamptz not null default now(),
  unique(payment_id,document_type)
);
create function immutable_document() returns trigger language plpgsql as $$
begin raise exception 'Issued documents cannot be amended'; end $$;
create trigger issued_documents_immutable before update or delete on issued_documents for each row execute function immutable_document();
create function issue_receipt() returns trigger language plpgsql set search_path=public as $$
begin
  if old.state<>'captured' and new.state='captured' then
    insert into issued_documents(reservation_id,payment_id,document_type,snapshot)
    select r.id,new.id,'payment_receipt',
      jsonb_build_object('business',p.legal_name,'address',p.legal_address,'gstin',p.gstin,'reservation',r.id,
        'guest',r.guest_name,'stay',r.stay::text,'kind',new.kind,'payment',new.gateway_payment_id,
        'currency',new.currency,'amount',new.amount_paise,'total',r.total_paise,'price',r.price_snapshot)
    from reservations r join properties p on p.id=r.property_id where r.id=new.reservation_id;
  end if;
  return new;
end $$;
create trigger receipt_on_capture after update of state on payments for each row execute function issue_receipt();

create table refunds (
  id uuid primary key,
  reservation_id uuid not null references reservations,
  gateway_payment_id text not null,
  gateway_refund_id text unique,
  amount_paise bigint not null check(amount_paise>0),
  currency text not null check(currency='INR'),
  state text not null default 'submitting' check(state in ('submitting','pending','processed','failed')),
  reason text not null,
  actor uuid not null references auth.users,
  created_at timestamptz not null default now()
);
create index refunds_by_payment on refunds(gateway_payment_id);
create function reserve_refund(p_property uuid,p_booking uuid,p_payment text,p_amount bigint,p_reason text,p_actor uuid,p_key uuid)
returns refunds language plpgsql set search_path=public as $$
declare budget bigint; record refunds; already bigint;
begin
  perform 1 from reservations where id=p_booking and property_id=p_property for update;
  if not found then raise exception 'Reservation unavailable'; end if;
  select * into record from refunds where id=p_key;
  if found then
    if record.reservation_id<>p_booking or record.gateway_payment_id<>p_payment or record.amount_paise<>p_amount then
      raise exception 'Conflicting refund request';
    end if;
    return record;
  end if;
  select amount_paise into budget from payments where reservation_id=p_booking
    and gateway_payment_id=p_payment and state='captured' and currency='INR';
  if budget is null then
    select amount_paise into budget from payment_exceptions where reservation_id=p_booking
      and gateway_payment_id=p_payment and currency='INR';
  end if;
  select coalesce(sum(amount_paise),0) into already from refunds where gateway_payment_id=p_payment and state<>'failed';
  if budget is null or p_amount<1 or p_amount+already>budget then raise exception 'Refund exceeds available amount'; end if;
  insert into refunds(id,reservation_id,gateway_payment_id,amount_paise,currency,reason,actor)
    values(p_key,p_booking,p_payment,p_amount,'INR',p_reason,p_actor) returning * into record;
  insert into audit_log(property_id,actor,action,record_id,details) values(p_property,p_actor,'refund.requested',p_booking,
    jsonb_build_object('refund',p_key,'amount',p_amount));
  return record;
end $$;
create function settle_refund(p_key uuid,p_refund text,p_payment text,p_amount bigint,p_currency text,p_state text)
returns void language plpgsql set search_path=public as $$
declare record refunds;
begin
  select * into record from refunds where id=p_key for update;
  if not found or record.gateway_payment_id<>p_payment or record.amount_paise<>p_amount or record.currency<>p_currency
    or (record.gateway_refund_id is not null and record.gateway_refund_id<>p_refund)
    or p_state not in ('pending','processed','failed') then raise exception 'Refund could not be matched'; end if;
  if record.state in ('processed','failed') then return; end if;
  update refunds set gateway_refund_id=p_refund,state=p_state where id=p_key;
  if p_state='processed' then
    update payment_exceptions set resolution='Refund processed'
    where gateway_payment_id=p_payment and amount_paise=(
      select sum(amount_paise) from refunds where gateway_payment_id=p_payment and state='processed'
    );
  end if;
end $$;
alter table issued_documents enable row level security;
alter table refunds enable row level security;
revoke all on issued_documents,refunds from anon,authenticated;
grant all on issued_documents,refunds to service_role;
grant usage,select on sequence issued_documents_number_seq to service_role;
revoke execute on function immutable_document(),issue_receipt(),reserve_refund(uuid,uuid,text,bigint,text,uuid,uuid),
  settle_refund(uuid,text,text,bigint,text,text) from public,anon,authenticated;
grant execute on function reserve_refund(uuid,uuid,text,bigint,text,uuid,uuid),
  settle_refund(uuid,text,text,bigint,text,text) to service_role;
