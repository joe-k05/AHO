import {notFound} from "next/navigation";
import {Page} from "@/components/site";
import {policySlugs,publicContent} from "@/lib/public";

export default async function Policy({params}:{params:Promise<{slug:string}>}) {
  const {slug}=await params;
  if (!policySlugs.some(policy=>policy===slug)) notFound();
  const copy=await publicContent(slug);
  if (!copy) notFound();
  return <Page eyebrow="Guest information" title={copy.title}><p className="prose">{copy.body}</p></Page>;
}
