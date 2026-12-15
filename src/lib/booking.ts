import "server-only";
import {cookies} from "next/headers";
import {db,currentUser,hash} from "./db";
import {Quote,StaySearch,Unit} from "./stay";

export function quoteArguments(search:StaySearch,units:Unit[]) {
  return {p_property:search.property,p_start:search.arrival,p_end:search.departure,p_units:units,
    p_adults:search.adults,p_children:search.children,p_pets:search.pets};
}

export async function quoteStay(search:StaySearch,units:Unit[],coupon?:string):Promise<Quote|null> {
  const {data,error} = await db().rpc("quote_with_coupon",{...quoteArguments(search,units),p_code:coupon || null});
  return error ? null : data;
}

export async function accessibleBooking(id:string) {
  const user = await currentUser();
  const jar = await cookies();
  const token = jar.get("stay-"+id)?.value;
  if (!user && !token) return null;
  const {data} = await db().from("reservations")
    .select("id,property_id,user_id,access_hash,status,stay,guest_name,total_paise,due_now_paise,price_snapshot,expires_at,properties(name),payments(kind,state,amount_paise)")
    .eq("id",id).maybeSingle();
  if (!data || !((user && data.user_id===user.id) || (token && hash(token)===data.access_hash))) return null;
  return data;
}
