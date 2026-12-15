import Link from "next/link";
import {ArrowUpRight} from "lucide-react";
import {housePreviews} from "@/lib/photographs";
import {PropertyPhoto} from "./property-photo";

export function HousePreviews() {
  return <div className="resort-houses">{housePreviews.map(({id,name,cover,description})=>
    <article className="resort-house" key={id}>
      <Link className="resort-house-photo" href={"/havens/preview/"+id} aria-label={"Explore "+name}><PropertyPhoto photo={cover}/></Link>
      <div className="resort-house-caption"><div><p className="eyebrow">House preview</p><h3><Link href={"/havens/preview/"+id}>{name}</Link></h3></div>
        <Link className="resort-arrow" href={"/havens/preview/"+id} aria-label={"View photographs of "+name}><ArrowUpRight size={20}/></Link>
      </div>
      <p>{description}</p>
    </article>)}</div>;
}
