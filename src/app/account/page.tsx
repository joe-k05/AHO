import Link from "next/link";
import {redirect} from "next/navigation";
import {Page,Empty} from "@/components/site";
import {currentUser,db} from "@/lib/db";
import {logout} from "@/app/actions";
import {money} from "@/lib/stay";

export const metadata={title:"My bookings",robots:{index:false,follow:false}};
export default async function Account() {
  const user=await currentUser();
  if (!user) redirect("/login");
  const [{data:rows},{data:assignment}]=await Promise.all([
    db().from("reservations").select("id,stay,status,total_paise,properties(name)").eq("user_id",user.id).order("created_at",{ascending:false}).limit(100),
    db().from("staff_assignments").select("role").eq("user_id",user.id).eq("active",true).limit(1).maybeSingle()
  ]);
  return <Page eyebrow="Guest account" title="My bookings" intro={user.email}>
    <div className="admin-nav"><Link href="/account/rewards">Rewards</Link>{assignment && <Link href="/admin">Management portal</Link>}<form action={logout}><button className="button small">Sign out</button></form></div>
    {rows?.length ? <div className="table-wrap"><table><thead><tr><th>Stay</th><th>Status</th><th>Total</th><th>Reservation</th></tr></thead>
      <tbody>{rows.map(row=><tr key={row.id}><td>{row.stay}</td><td>{row.status.replaceAll("_"," ")}</td><td>{money(row.total_paise)}</td>
      <td><Link href={"/booking/"+row.id}>View reservation</Link></td></tr>)}</tbody></table></div> : <Empty>No reservations are linked to your account.</Empty>}
  </Page>;
}

export const dynamic="force-dynamic";
