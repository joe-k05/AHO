"use server";
import {revalidatePath} from "next/cache";
import {z} from "zod";
import {db,staff} from "@/lib/db";
import {paymentConfig} from "@/lib/config";
import type {FormState} from "@/app/actions";
import {actions,type Command} from "./registry";

const fail=(message:string):FormState=>({message,error:true});

export async function editAdmin(_:FormState,form:FormData):Promise<FormState> {
  const propertyId=z.uuid().safeParse(form.get("property"));
  const key=String(form.get("command")) as Command;
  if (!Object.hasOwn(actions,key) || !propertyId.success) return fail("Invalid operation.");
  const definition=actions[key];
  const property=propertyId.data;
  const {user}=await staff(property,definition.roles);
  const client=db();
  const {data:profile}=await client.from("properties").select("organisation_id").eq("id",property).single();
  if (!profile) return fail("Property unavailable.");
  const input=Object.fromEntries(form);
  const save=async (table:string,values:Record<string,unknown>,rowId?:string|null)=>{
    if (!rowId) return client.from(table).insert({...values,property_id:property});
    const result=await client.from(table).update(values).eq("id",rowId).eq("property_id",property).select("id").maybeSingle();
    return result.error || !result.data ? {error:true}:result;
  };
  const apply=async ()=>{
    switch (key) {
      case "property": return client.from("properties").update(actions.property.schema.parse(input)).eq("id",property);
      case "brand": return client.from("brand_settings").upsert({...actions.brand.schema.parse(input),organisation_id:profile.organisation_id});
      case "property_new": {
        const result=actions.property_new.schema.parse(input);
        return client.rpc("new_property",{p_source:property,p_user:user.id,p_name:result.name,p_slug:result.slug});
      }
      case "launch": {
        const value=actions.launch.schema.parse(input);
        if (value.enabled && (!value.approved || !paymentConfig())) throw new Error("Launch prerequisites");
        return client.rpc("launch_booking",{p_property:property,p_actor:user.id,p_bedrooms:value.count,p_enabled:value.enabled});
      }
      case "house": {
        const {id,...value}=actions.house.schema.parse(input);
        return save("houses",value,id);
      }
      case "bedroom": {
        const {id,...value}=actions.bedroom.schema.parse(input);
        return save("bedrooms",value,id);
      }
      case "cms": return client.from("cms_entries").upsert({...actions.cms.schema.parse(input),property_id:property});
      case "rate": {
        const {unit,from,to,weekdays,...value}=actions.rate.schema.parse(input);
        const [kind,unitId]=unit.split(":");
        if (from>=to || (unit && (!z.uuid().safeParse(unitId).success || !["house","bedroom"].includes(kind)))) throw new Error("Invalid rate rule");
        return save("rate_rules",{...value,house_id:kind==="house"?unitId:null,bedroom_id:kind==="bedroom"?unitId:null,dates:"["+from+","+to+")",weekdays:weekdays.split(",").map(Number)});
      }
      case "block": {
        const value=actions.block.schema.parse(input);
        const [kind,unitId]=value.unit.split(":");
        return client.rpc("allocate_external",{p_property:property,p_unit:z.uuid().parse(unitId),p_kind:kind,
          p_start:value.from,p_end:value.to,p_source:value.source,p_name:value.name,p_actor:user.id});
      }
      case "reservation": {
        const {id,state}=actions.reservation.schema.parse(input);
        return client.rpc("operate_reservation",{p_property:property,p_booking:id,p_state:state,p_actor:user.id});
      }
      case "enquiry": {
        const {id,...value}=actions.enquiry.schema.parse(input);
        return save("enquiries",value,id);
      }
      case "enquiry_reply": {
        const {id,body}=actions.enquiry_reply.schema.parse(input);
        const {data}=await client.from("enquiries").select("id").eq("id",id).eq("property_id",property).not("guest_user_id","is",null).maybeSingle();
        if (!data) return {error:true};
        return save("enquiry_replies",{enquiry_id:id,author_id:user.id,body});
      }
      case "quote": {
        const {id,items}=actions.quote.schema.parse(input);
        const lines=items.split(/\r?\n/).filter(line=>line.trim()).map(line=>{
          const [description,amount,...rest]=line.split("|");
          if (rest.length || !description.trim() || !/^\d+$/.test(amount?.trim()||"") || Number(amount)>1000000000) throw new Error("Invalid line");
          return {description:description.trim(),amount:Number(amount)};
        });
        return client.rpc("save_event_quote",{p_property:property,p_enquiry:id,p_items:lines,p_actor:user.id});
      }
      case "task": {
        const value=actions.task.schema.parse(input);
        if (value.assigned_to) {
          const {data}=await client.from("staff_assignments").select("user_id").eq("property_id",property).eq("user_id",value.assigned_to).eq("active",true).maybeSingle();
          if (!data) throw new Error("Unknown staff member");
        }
        return save("operational_tasks",value);
      }
      case "task_status": {
        const {id,state}=actions.task_status.schema.parse(input);
        return save("operational_tasks",{state,updated_at:new Date().toISOString(),completed_at:state==="complete"?new Date().toISOString():null},id);
      }
      case "stock": return save("stock_items",actions.stock.schema.parse(input));
      case "movement": {
        const {id,operation,delta,reason}=actions.movement.schema.parse(input);
        return client.rpc("move_stock",{p_property:property,p_item:id,p_delta:delta,p_reason:reason,p_actor:user.id,p_operation:operation});
      }
      case "expense": return save("expenses",{...actions.expense.schema.parse(input),recorded_by:user.id});
      case "expense_status": {
        const {id,status}=actions.expense_status.schema.parse(input);
        const result=await client.from("expenses").update({status,approved_by:user.id}).eq("id",id).eq("property_id",property).eq("status","pending").select("id").maybeSingle();
        return result.data ? result : {error:true};
      }
      case "request": {
        const {id,state}=actions.request.schema.parse(input);
        return save("guest_requests",{state,resolved_at:["resolved","declined"].includes(state)?new Date().toISOString():null},id);
      }
      case "menu": {
        const {id,...value}=actions.menu.schema.parse(input);
        return save("menu_items",value,id);
      }
      case "order": {
        const {id,state}=actions.order.schema.parse(input);
        const previous:Record<string,string[]>={accepted:["requested"],preparing:["accepted"],ready:["preparing"],delivering:["ready"],delivered:["ready","delivering"],declined:["requested","accepted"]};
        const result=await client.from("food_orders").update({state}).eq("id",id).eq("property_id",property).in("state",previous[state]).select("id").maybeSingle();
        return result.data ? result : {error:true};
      }
      case "review": {
        const {id,...value}=actions.review.schema.parse(input);
        return save("reviews",value,id);
      }
      case "staff": {
        const value=actions.staff.schema.parse(input);
        const {data}=await client.auth.admin.getUserById(value.user_id);
        if (!data?.user?.email_confirmed_at) throw new Error("Unverified account");
        const {data:existing}=await client.from("staff_assignments").select("role").eq("property_id",property).eq("user_id",value.user_id).maybeSingle();
        if (existing?.role==="owner") throw new Error("Owner assignment");
        return client.from("staff_assignments").upsert({...value,property_id:property});
      }
      case "coupon": {
        const {id,from,to,...value}=actions.coupon.schema.parse(input);
        if (from>=to) throw new Error("Invalid date range");
        return save("coupons",{...value,eligible_stay:"["+from+","+to+")"},id);
      }
      case "qr": {
        const {unit,location_name}=actions.qr.schema.parse(input);
        const [kind,unitId]=unit.split(":");
        if (unit && (!z.uuid().safeParse(unitId).success || !["house","bedroom"].includes(kind))) throw new Error("Invalid target");
        return save("guest_qr_codes",{location_name,house_id:kind==="house"?unitId:null,bedroom_id:kind==="bedroom"?unitId:null});
      }
      case "qr_revoke": {
        const {id,confirm}=actions.qr_revoke.schema.parse(input);
        if (!confirm) throw new Error("Confirm revocation");
        return save("guest_qr_codes",{revoked_at:new Date().toISOString()},id);
      }
      case "ota_channel": {
        const {id,...value}=actions.ota_channel.schema.parse(input);
        if (value.active && (process.env.OTA_IMPORT_ENABLED!=="true" || !process.env.OTA_WEBHOOK_SECRET)) throw new Error("OTA endpoint disabled");
        return save("ota_channels",value,id);
      }
      case "ota_mapping": {
        const {id,external_room,unit}=actions.ota_mapping.schema.parse(input);
        const [kind,unitId]=unit.split(":");
        if (!["house","bedroom"].includes(kind) || !z.uuid().safeParse(unitId).success) throw new Error("Invalid mapping");
        return client.from("ota_mappings").upsert({channel_id:id,property_id:property,external_room,house_id:kind==="house"?unitId:null,
          bedroom_id:kind==="bedroom"?unitId:null});
      }
      case "loyalty": return client.from("loyalty_programs").upsert({...actions.loyalty.schema.parse(input),property_id:property});
      case "amenity": {
        const {data,error}=await client.from("amenities").insert({...actions.amenity.schema.parse(input),organisation_id:profile.organisation_id}).select("id").single();
        if (error) return {error};
        return save("amenity_locations",{amenity_id:data.id});
      }
      case "amenity_scope": {
        const {amenity_id,unit,...flags}=actions.amenity_scope.schema.parse(input);
        const [kind,unitId]=unit.split(":");
        const target=z.uuid().parse(unitId);
        const {data}=await client.from("amenities").select("id").eq("id",amenity_id).eq("organisation_id",profile.organisation_id).maybeSingle();
        if (!data) throw new Error("Amenity unavailable");
        return save("amenity_locations",{...flags,amenity_id,house_id:kind==="house"?target:null,bedroom_id:kind==="bedroom"?target:null});
      }
      case "amenity_visibility": {
        const {amenity_id,id,...value}=actions.amenity_visibility.schema.parse(input);
        const {data:location}=await client.from("amenity_locations").select("id").eq("id",id).eq("amenity_id",amenity_id).eq("property_id",property).maybeSingle();
        if (!location) throw new Error("Amenity unavailable");
        const {available,chargeable,reservation_required,operating_hours,restrictions,...meta}=value;
        const result=await client.from("amenities").update(meta).eq("id",amenity_id).eq("organisation_id",profile.organisation_id);
        if (result.error) return result;
        return save("amenity_locations",{available,chargeable,reservation_required,operating_hours,restrictions},id);
      }
    }
  };
  try {
    const result=await apply();
    if (result?.error) {
      const code=typeof result.error==="object" && "code" in result.error ? result.error.code : undefined;
      return fail(code==="23P01"?"This inventory overlaps an existing reservation or hold.":"Could not save. Verify the current values and required configuration.");
    }
    await client.from("audit_log").insert({property_id:property,actor:user.id,action:"admin."+key,
      record_id:z.uuid().safeParse(input.id).data || null});
  } catch (error) {
    return fail(error instanceof z.ZodError ? (error.issues[0]?.path.join(".") || "Form")+": "+error.issues[0]?.message :
      "Could not save. Verify the current values and required configuration.");
  }
  revalidatePath("/","layout");
  return {message:"Saved."};
}
