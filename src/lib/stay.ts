import {z} from "zod";

export const uuid = z.uuid();
export const stayUnit = z.object({id:uuid,kind:z.enum(["house","bedroom"])});
export const searchInput = z.object({
  property:z.uuid(), arrival:z.iso.date(), departure:z.iso.date(),
  adults:z.coerce.number().int().min(1).max(100),
  children:z.coerce.number().int().min(0).max(100).default(0),
  pets:z.coerce.number().int().min(0).max(20).default(0)
}).refine(input=>input.departure>input.arrival,{message:"Check-out must be after check-in.",path:["departure"]});
export const selectionInput = z.array(stayUnit).min(1).max(12);
export type StaySearch = z.infer<typeof searchInput>;
export type Unit = z.infer<typeof stayUnit>;
export type Quote = {items:{id:string;kind:string;name:string;amount:number;nights:{date:string;amount:number}[]}[];
  subtotal:number;tax:number;discount?:number;coupon?:string;total:number;advance:number|null;currency:"INR"};
export const money = (paise:number) => new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",minimumFractionDigits:paise%100 ? 2:0}).format(paise/100);
export const localDate = () => new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Kolkata",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());

export function parseUnits(raw:string|string[]|undefined):Unit[] {
  return (Array.isArray(raw)?raw:raw?[raw]:[]).map(value=>{
    const [kind,id]=value.split(":");
    return {kind:kind as Unit["kind"],id};
  });
}
