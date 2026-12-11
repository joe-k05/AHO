import {notFound} from "next/navigation";
import Link from "next/link";
import {Page} from "@/components/site";
import {supabaseConfigured} from "@/lib/config";
import {db} from "@/lib/db";
import {uuid} from "@/lib/stay";

export const dynamic="force-dynamic";
export const metadata={title:"Guest information",robots:{index:false,follow:false}};
export default async function StayGuide({params}:{params:Promise<{id:string}>}) {
  const {id}=await params;
  if (!supabaseConfigured || !uuid.safeParse(id).success) notFound();
  const {data}=await db().from("guest_qr_codes").select("location_name,properties!inner(published,name)")
    .eq("id",id).is("revoked_at",null).eq("properties.published",true).maybeSingle();
  if (!data) notFound();
  return <Page eyebrow="Guest guide" title={data.location_name} intro="Access property information or sign in to manage your stay and request services.">
    <div className="admin-nav"><Link href="/amenities">Amenities</Link><Link href="/events">Events</Link><Link href="/policies">Policies</Link>
      <Link href="/contact">Contact the team</Link><Link href="/account">My bookings and guest services</Link></div>
  </Page>;
}
