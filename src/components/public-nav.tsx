"use client";

import Link from "next/link";
import {usePathname} from "next/navigation";
import {ChevronDown,Menu,UserRound} from "lucide-react";
import {useRef} from "react";

const main=[["Home","/"],["Our Havens","/havens"],["Experiences","/experiences"],["Dining","/dining"],["Events","/events"],["Gallery","/gallery"]] as const;
const more=[["Amenities","/amenities"],["Offers","/offers"],["About us","/about"],["Contact","/contact"]] as const;
export function PublicNav({account}:{account:boolean}) {
  const path=usePathname();
  const desktop=useRef<HTMLDetailsElement>(null);
  const mobile=useRef<HTMLDetailsElement>(null);
  const navLink=([title,href]:readonly [string,string])=><Link key={href} href={href}
    aria-current={(href==="/" ? path==="/" : path===href || path.startsWith(href+"/"))?"page":undefined}
    onClick={()=>{if (mobile.current) mobile.current.open=false; if (desktop.current) desktop.current.open=false;}}>{title}</Link>;
  return <>
    <nav aria-label="Main navigation" className="desktop-nav">
      {main.map(navLink)}
      <details className="nav-more" ref={desktop}><summary>Explore <ChevronDown size={14}/></summary><div>{more.map(navLink)}</div></details>
    </nav>
    {account && <Link href="/account" className="nav-account" aria-label="Guest account"><UserRound size={20}/></Link>}
    <details className="mobile-nav" ref={mobile}><summary aria-label="Open navigation"><Menu size={22}/></summary>
      <nav aria-label="Mobile navigation">{[...main,...more].map(navLink)}{account && navLink(["Guest account","/account"])}</nav>
    </details>
  </>;
}
