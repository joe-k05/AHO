"use client";

import {useSyncExternalStore} from "react";
import {Heart} from "lucide-react";
import Link from "next/link";

const key="aho-saved-havens";
const notify="aho-saved-havens-updated";
const empty="[]";
function snapshot() {
  try {return localStorage.getItem(key)||empty;} catch {return empty;}
}
function subscribe(callback:()=>void) {
  window.addEventListener("storage",callback);
  window.addEventListener(notify,callback);
  return ()=>{
    window.removeEventListener("storage",callback);
    window.removeEventListener(notify,callback);
  };
}
type Haven={href:string;name:string};
function read(value:string):Haven[] {
  try {
    const data:unknown=JSON.parse(value);
    return Array.isArray(data)?data.filter((item):item is Haven=>
      Boolean(item && typeof item.name==="string" && typeof item.href==="string" &&
        /^\/havens\/[a-z0-9-]+(?:\/[a-z0-9-]+){1,2}$/.test(item.href))):[];
  } catch {return [];}
}
function useSaved() {
  return read(useSyncExternalStore(subscribe,snapshot,()=>empty));
}
export function SaveHaven({href,name}:Haven) {
  const collection=useSaved();
  const saved=collection.some(item=>item.href===href);
  return <button type="button" className="save-haven" aria-pressed={saved} onClick={()=>{
    const existing=read(snapshot());
    const updated=existing.some(item=>item.href===href)?existing.filter(item=>item.href!==href):[...existing,{href,name}];
    try {
      localStorage.setItem(key,JSON.stringify(updated.slice(-80)));
      window.dispatchEvent(new Event(notify));
    } catch { /* Browsing with storage disabled still supports property navigation. */ }
  }}><Heart size={16} fill={saved?"currentColor":"none"}/>{saved?"Saved":"Save haven"}</button>;
}
export function SavedHavens() {
  const collection=useSaved();
  return collection.length ? <ul className="portal-list">{collection.map(item=><li key={item.href}>
    <Link href={item.href}>{item.name}</Link>{" "}<SaveHaven {...item}/>
  </li>)}</ul>:<p>Your saved havens will appear here. <Link href="/havens">Explore accommodation</Link>.</p>;
}
