import Link from "next/link";
import {notFound} from "next/navigation";
import {z} from "zod";
import {Page,Photo} from "@/components/site";
import {db,staff} from "@/lib/db";

export const metadata={title:"Content preview",robots:{index:false,follow:false}};
export default async function ContentPreview({params,searchParams}:{
  params:Promise<{slug:string}>;
  searchParams:Promise<{property?:string;locale?:string}>;
}) {
  const [{slug},query]=await Promise.all([params,searchParams]);
  const input=z.object({property:z.uuid(),locale:z.enum(["en","kn","hi"]).default("en")}).safeParse(query);
  if (!input.success || !/^[a-z0-9-]{1,100}$/.test(slug)) notFound();
  const {property,locale}=input.data;
  await staff(property,["owner","manager","marketing"]);
  const {data}=await db().from("cms_entries").select("title,body,image_url,published").eq("property_id",property).eq("slug",slug).eq("locale",locale).maybeSingle();
  if (!data) notFound();
  return <Page eyebrow={data.published?"Published content preview":"Private draft preview"} title={data.title}>
    <Photo url={data.image_url} alt={data.title}/>
    <p className="prose" lang={locale}>{data.body}</p>
    <Link href={"/admin/content?property="+property}>Return to content management</Link>
  </Page>;
}
