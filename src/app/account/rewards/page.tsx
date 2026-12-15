import {redirect} from "next/navigation";
import {randomUUID} from "node:crypto";
import {Page,Empty} from "@/components/site";
import {currentUser,db} from "@/lib/db";
import {money} from "@/lib/stay";
import {RewardsForm} from "./forms";
export const metadata={title:"Rewards",robots:{index:false,follow:false}};

export default async function Rewards({searchParams}:{searchParams:Promise<{ref?:string}>}) {
  const user=await currentUser();
  if (!user) redirect("/login");
  const {ref}=await searchParams;
  const client=db();
  const [{data:programs},{data:memberships},{data:ledger}]=await Promise.all([
    client.from("loyalty_programs").select("property_id,reward_points,reward_paise,properties!inner(name,published)").eq("active",true).eq("properties.published",true),
    client.from("loyalty_memberships").select("property_id,referral_code").eq("user_id",user.id),
    client.from("loyalty_ledger").select("id,property_id,delta,reason,created_at,coupons(code,eligible_stay)").eq("user_id",user.id).order("created_at",{ascending:false})
  ]);
  return <Page eyebrow="Guest account" title="Rewards">
    {programs?.length ? programs.map(program=>{
      const member=memberships?.find(item=>item.property_id===program.property_id);
      const entries=ledger?.filter(item=>item.property_id===program.property_id)||[];
      const name=(program.properties as unknown as {name:string}).name;
      return <section className="panel" key={program.property_id}>
        <h2>{name}</h2>
        {member ? <><p>Referral code <code>{member.referral_code}</code>. Share this code with a new member before they join.</p>
          <p>Points balance <strong>{entries.reduce((total,entry)=>total+entry.delta,0)}</strong></p>
          <p>Redeem {program.reward_points} points for {money(program.reward_paise)} off an eligible stay.</p>
          <RewardsForm property={program.property_id} command="redeem" operation={randomUUID()}/>
          {entries.length>0 && <ul>{entries.map(entry=><li key={entry.id}>{entry.reason} · {entry.delta} points
            {entry.coupons && <span> · <code>{(entry.coupons as unknown as {code:string}).code}</code></span>}</li>)}</ul>}
        </>:<RewardsForm property={program.property_id} command="join" code={ref}/>}
      </section>;
    }):<Empty>Rewards are currently unavailable.</Empty>}
  </Page>;
}

export const dynamic="force-dynamic";
