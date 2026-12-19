import {z} from "zod";
import {localDate} from "./stay";

const dayMs=86400000;
export const addDays=(date:string,days:number)=>new Date(Date.parse(date)+days*dayMs).toISOString().slice(0,10);
export const calendarStart=(input:unknown)=>{
  const value=z.iso.date().safeParse(input).data;
  const today=localDate();
  return value && value>=addDays(today,-730) && value<=addDays(today,730)?value:today;
};
export const calendarDays=(start:string,count:number)=>Array.from({length:count},(_,index)=>addDays(start,index));

export type CalendarRoom={
  room_id:string;
  room_name:string|null;
  house_id:string;
  house_name:string;
  whole_booking:boolean;
  room_booking:boolean;
  day:string;
  status:"available"|"reserved"|"unavailable";
};
