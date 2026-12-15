import {notFound} from "next/navigation";
import {Page} from "@/components/site";
import {uuid} from "@/lib/stay";
import {Exchange} from "./exchange";
export const metadata={title:"Access your stay",robots:{index:false,follow:false}};
export default async function Access({params}:{params:Promise<{id:string}>}) {
  const {id}=await params;
  if (!uuid.safeParse(id).success) notFound();
  return <Page eyebrow="Guest account" title="Access your reservation"><Exchange reservation={id}/></Page>;
}
