import Link from "next/link";
import {Page,Empty} from "@/components/site";
import {publicContent} from "@/lib/public";
export const metadata={title:"Guest information search"};
const links=[["faq","Frequently asked questions","/faq"],["amenities","Amenities","/amenities"],["contact","Contact and directions","/contact"],
  ["experiences","Experiences","/experiences"],["events","Events","/events"],["check-in","Check-in","/policies/check-in"],["pets","Pets","/policies/pets"],
  ["cancellation","Cancellations","/policies/cancellation"],["payment","Payments","/policies/payment"]] as const;
export default async function Concierge({searchParams}:{searchParams:Promise<{q?:string}>}) {
  const {q}=await searchParams;
  const terms=typeof q==="string" ? q.trim().slice(0,80).toLowerCase().split(/\s+/).filter(Boolean):[];
  const entries=await Promise.all(links.map(async ([slug,title,url])=>({title,url,copy:await publicContent(slug)})));
  const matches=entries.filter(entry=>(entry.copy || !entry.url.startsWith("/policies/")) &&
    terms.every(word=>(entry.title+" "+(entry.copy?.body||"")).toLowerCase().includes(word)));
  return <Page eyebrow="Guest information" title="Find an answer" intro="Search published information about AHO Havens.">
    <form action="/concierge" className="form-stack panel narrow"><label>Search guest information<input name="q" type="search" maxLength={80} defaultValue={q}/></label><button className="button">Search</button></form>
    {matches.length ? <ul>{matches.map(entry=><li key={entry.url}><Link href={entry.url}>{entry.copy?.title||entry.title}</Link></li>)}</ul> :
      <Empty>No published information matches your search. <Link href="/contact">Contact AHO Havens</Link>.</Empty>}
  </Page>;
}
