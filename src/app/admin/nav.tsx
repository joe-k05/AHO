import Link from "next/link";
import {screens} from "./registry";

export function AdminNav({property,role}:{property:string;role:string}) {
  const suffix="?property="+property;
  return <nav className="admin-nav" aria-label="Management">
    <Link href={"/admin"+suffix}>Overview</Link>
    {["owner","manager","front_desk"].includes(role) && <><Link href={"/admin/calendar"+suffix}>Calendar</Link><Link href={"/admin/customers"+suffix}>Customers</Link></>}
    {["owner","manager","marketing"].includes(role) && <Link href={"/admin/images"+suffix}>Image library</Link>}
    <Link href="/admin/profile">Admin profile</Link>
    {Object.entries(screens).filter(([,screen])=>screen.roles.includes(role)).map(([key,screen])=>
      <Link key={key} href={"/admin/"+key+suffix}>{screen.title}</Link>)}
  </nav>;
}
