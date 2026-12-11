create unique index issued_tax_invoice_per_reservation on issued_documents(reservation_id) where document_type='tax_invoice';
create table document_adjustments (
  refund_id uuid primary key references refunds,
  document_number bigint not null unique references issued_documents
);
alter table document_adjustments enable row level security;
revoke all on document_adjustments from anon,authenticated;
grant all on document_adjustments to service_role;

create function issue_accommodation_document(p_property uuid,p_booking uuid,p_type text,p_treatment text,p_sac text,
 p_place text,p_customer text,p_customer_gstin text,p_actor uuid)
returns bigint language plpgsql set search_path=public as $$
declare booking reservations; property properties; document bigint; taxable bigint; tax bigint; breakdown jsonb; cgst bigint;
begin
  select * into booking from reservations where id=p_booking and property_id=p_property and source='direct'
    and status in ('confirmed','checked_in','checked_out') for update;
  if not found or p_type not in ('pro_forma','tax_invoice') then raise exception 'Document cannot be issued'; end if;
  select * into property from properties where id=p_property;
  if property.legal_name is null or property.legal_address is null then raise exception 'Configure the legal issuer'; end if;
  taxable:=(booking.price_snapshot->>'subtotal')::bigint-coalesce((booking.price_snapshot->>'discount')::bigint,0);
  tax:=(booking.price_snapshot->>'tax')::bigint;
  if taxable is null or tax is null or taxable+tax<>booking.total_paise then raise exception 'Price snapshot invalid'; end if;
  if p_type='tax_invoice' and (property.gstin is null or nullif(trim(p_sac),'') is null or nullif(trim(p_place),'') is null
      or nullif(trim(p_customer),'') is null or p_treatment not in ('cgst_sgst','igst','no_tax')
      or (p_treatment='no_tax' and tax<>0)) then raise exception 'Complete the approved invoice fields'; end if;
  if p_treatment='cgst_sgst' then
    cgst:=tax/2;
    breakdown:=jsonb_build_object('CGST',cgst,'SGST',tax-cgst);
  elsif p_treatment='igst' then breakdown:=jsonb_build_object('IGST',tax);
  else breakdown:=jsonb_build_object('Tax',tax); end if;
  insert into issued_documents(reservation_id,document_type,snapshot)
  values(booking.id,p_type,jsonb_build_object('reservation',booking.id,'guest',booking.guest_name,'stay',booking.stay::text,'business',property.legal_name,
    'address',property.legal_address,'gstin',property.gstin,'customer_address',p_customer,'customer_gstin',p_customer_gstin,'place_of_supply',p_place,
    'sac',p_sac,'total',booking.total_paise,'currency','INR','taxable',taxable,'taxes',breakdown,'price',booking.price_snapshot))
  returning number into document;
  insert into audit_log(property_id,actor,action,record_id,details) values(p_property,p_actor,'document.'||p_type,p_booking,jsonb_build_object('number',document));
  return document;
end $$;

create function issue_refund_record(p_property uuid,p_refund uuid,p_actor uuid)
returns bigint language plpgsql set search_path=public as $$
declare refund refunds; booking reservations; property properties; document bigint;
begin
  select f.* into refund from refunds f join reservations r on r.id=f.reservation_id
    where f.id=p_refund and r.property_id=p_property and f.state='processed' for update of f;
  if not found then raise exception 'A verified refund is required'; end if;
  select document_number into document from document_adjustments where refund_id=p_refund;
  if found then return document; end if;
  select * into booking from reservations where id=refund.reservation_id;
  select * into property from properties where id=p_property;
  insert into issued_documents(reservation_id,document_type,snapshot)
  values(booking.id,'credit_note',jsonb_build_object('reservation',booking.id,'guest',booking.guest_name,'stay',booking.stay::text,'business',property.legal_name,
    'address',property.legal_address,'gstin',property.gstin,'payment',refund.gateway_payment_id,'total',refund.amount_paise,'currency','INR',
    'gateway_refund',refund.gateway_refund_id,'original_invoice',(select number from issued_documents where reservation_id=booking.id and document_type='tax_invoice')))
  returning number into document;
  insert into document_adjustments values(p_refund,document);
  insert into audit_log(property_id,actor,action,record_id,details)
  values(p_property,p_actor,'document.credit_note',booking.id,jsonb_build_object('number',document));
  return document;
end $$;
revoke execute on function issue_accommodation_document(uuid,uuid,text,text,text,text,text,text,uuid),issue_refund_record(uuid,uuid,uuid)
  from public,anon,authenticated;
grant execute on function issue_accommodation_document(uuid,uuid,text,text,text,text,text,text,uuid),issue_refund_record(uuid,uuid,uuid) to service_role;
