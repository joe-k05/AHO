import Link from "next/link";
import {screens} from "./registry";

export function AdminNav({property,role}:{property:string;role:string}) {
  const suffix="?property="+property;
  return <nav className="admin-nav" aria-label="Management">
    <Link href={"/admin"+suffix}>Overview</Link>
    {Object.entries(screens).filter(([,screen])=>screen.roles.includes(role)).map(([key,screen])=>
      <Link key={key} href={"/admin/"+key+suffix}>{screen.title}</Link>)}
  </nav>;
}
