"use server";
import {z} from "zod";
import {revalidatePath} from "next/cache";
import {accessibleBooking} from "@/lib/booking";
import {db,throttle} from "@/lib/db";
import type {FormState} from "@/app/actions";

export async function submitGuestRequest(_:FormState,form:FormData):Promise<FormState> {
  const id=z.uuid().safeParse(form.get("reservation"));
  if (!id.success || !(await throttle("guest-request",30))) return {message:"Please try again later.",error:true};
  const booking=await accessibleBooking(id.data);
  if (!booking) return {message:"This reservation is unavailable.",error:true};
  const kind=form.get("kind");
  const note=z.string().trim().max(2000).safeParse(String(form.get("note")||""));
  if (!note.success) return {message:"The note is too long.",error:true};
  const client=db();
  if (kind==="review") {
    const rating=z.coerce.number().int().min(1).max(5).safeParse(form.get("rating"));
    if (booking.status!=="checked_out" || !rating.success || !note.data) return {message:"Complete your rating and feedback after checkout.",error:true};
    const {error}=await client.from("reviews").insert({property_id:booking.property_id,reservation_id:booking.id,rating:rating.data,body:note.data});
    if (error) return {message:"Could not save this review. Each stay is eligible for one review.",error:true};
  } else if (kind==="food") {
    const item=z.uuid().safeParse(form.get("item"));
    const quantity=z.coerce.number().int().min(1).max(20).safeParse(form.get("quantity"));
    if (booking.status!=="checked_in" || !item.success || !quantity.success) return {message:"Choose an available item during your stay.",error:true};
    const {error}=await client.rpc("place_food_order",{p_booking:booking.id,p_item:item.data,p_qty:quantity.data,p_note:note.data});
    if (error) return {message:"This item could not be requested.",error:true};
  } else {
    const validated=z.enum(["check_in","housekeeping","maintenance","assistance","cancel","privacy_access","privacy_delete"]).safeParse(kind);
    if (!validated.success) return {message:"Choose a request type.",error:true};
    const active=booking.status==="checked_in", confirmed=booking.status==="confirmed";
    if ((kind==="cancel" || kind==="check_in") && !confirmed ||
      ["housekeeping","maintenance","assistance"].includes(String(kind)) && !active) {
      return {message:"This request is unavailable for the current reservation status.",error:true};
    }
    if (!note.data) return {message:"Add a short note for the team.",error:true};
    const {error}=await client.from("guest_requests").insert({property_id:booking.property_id,reservation_id:booking.id,kind:validated.data,note:note.data});
    if (error) return {message:"Could not save the request.",error:true};
  }
  revalidatePath("/booking/"+booking.id);
  return {message:"Submitted."};
}
