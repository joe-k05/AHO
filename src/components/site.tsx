import Link from "next/link";
import type {ReactNode} from "react";
import {ArrowUpRight, Image as ImageIcon, MapPin, MoveRight} from "lucide-react";
import {safeImage} from "@/lib/public";
import {money} from "@/lib/stay";

export function Page({eyebrow,title,intro,children}:{eyebrow:string;title:string;intro?:string;children?:ReactNode}) {
  return <main id="main"><section className="page-heading"><div className="shell">
    <p className="eyebrow">{eyebrow}</p><h1>{title}</h1>{intro && <p className="page-intro">{intro}</p>}
  </div></section><section className="shell page-body">{children}</section></main>;
}
export function Placeholder({kind="garden"}:{kind?:string}) {
  return <div className={"placeholder "+kind}><span><ImageIcon size={15}/> Photograph placeholder</span></div>;
}
export function Photo({url,kind="garden",alt}:{url?:string|null;kind?:string;alt:string}) {
  const image=safeImage(url);
  /* External CMS images come from configurable HTTPS origins. */
  // eslint-disable-next-line @next/next/no-img-element
  return image ? <img className="photo" src={image} alt={alt} loading="lazy" referrerPolicy="no-referrer"/> : <Placeholder kind={kind}/>;
}
export function HouseCard({house,property}:{house:{name:string;slug:string;image_url?:string|null;description?:string|null;capacity?:number;rate_paise?:number|null;whole_booking?:boolean};property:string}) {
  return <article className="card"><Link href={"/havens/"+property+"/"+house.slug}>
    <Photo alt={house.name} url={house.image_url}/>
    <div className="card-copy"><h3>{house.name}</h3>{house.description && <p>{house.description}</p>}
      {house.capacity && <p>{house.capacity} guests maximum</p>}
      {house.whole_booking && house.rate_paise ? <p>From {money(house.rate_paise)} per night</p> : null}
      <span className="text-link">Explore the haven <ArrowUpRight size={16}/></span></div>
  </Link></article>;
}
export function Empty({children}:{children:ReactNode}) {return <div className="empty">{children}</div>;}
export function TextLink({href,children}:{href:string;children:ReactNode}) {
  return <Link className="text-link" href={href}>{children} <MoveRight size={19}/></Link>;
}
export function Location() {
  return <span className="location"><MapPin size={16}/> ANAGALPURA, INDIA</span>;
}
