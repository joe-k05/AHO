import {notFound} from "next/navigation";
import Link from "next/link";
import {Page,Empty,Photo,TextLink} from "@/components/site";
import {EnquiryForm,AuthForm} from "@/components/forms";
import {amenities,policySlugs,properties,publicContent} from "@/lib/public";
import {PropertyPhoto} from "@/components/property-photo";
import {photograph} from "@/lib/photographs";
import {supabaseConfigured} from "@/lib/config";

const sections:Record<string,{title:string;eyebrow:string;intro?:string}>={
  about:{title:"About AHO Havens",eyebrow:"Anagalpura, Bengaluru",intro:"A private retreat with entire houses and individual bedroom stays."},
  experiences:{title:"Experiences",eyebrow:"At AHO Havens"},
  amenities:{title:"Amenities",eyebrow:"At AHO Havens"},
  events:{title:"Events at AHO Havens",eyebrow:"Private events",intro:"Enquire about getting together in Anagalpura."},
  dining:{title:"Dining",eyebrow:"Around the table",intro:"Take a look at the kitchen and dining spaces in the houses."},
  offers:{title:"Offers",eyebrow:"Reservations"},
  contact:{title:"Contact us",eyebrow:"Anagalpura, India"},
  faq:{title:"Frequently asked questions",eyebrow:"Guest information"},
  policies:{title:"Policies",eyebrow:"Guest information"}
};
const authModes={login:"Sign in",register:"Create an account",recover:"Reset your password",reset:"Choose a new password"} as const;
const policyNames=["Terms and conditions","Privacy policy","Cancellation policy","Refund policy","Check-in and check-out","Payment policy","House rules","Pet policy"];
export async function generateMetadata({params}:{params:Promise<{section:string}>}) {
  const {section}=await params;
  if (Object.hasOwn(authModes,section)) return {title:authModes[section as keyof typeof authModes],robots:{index:false,follow:false}};
  return {title:sections[section]?.title,alternates:{canonical:"/"+section}};
}
export default async function Section({params,searchParams}:{params:Promise<{section:string}>;searchParams:Promise<Record<string,string>>}) {
  const {section}=await params;
  if (Object.hasOwn(authModes,section)) {
    const mode=section as keyof typeof authModes;
    const {problem}=await searchParams;
    return <Page title={authModes[mode]} eyebrow="Guest account">
      {problem==="link" && <p role="alert">This sign-in link has expired or could not be verified.</p>}
      {supabaseConfigured ? <AuthForm mode={mode}/> : <Empty>Guest accounts are currently unavailable.</Empty>}
      {mode==="login" && <div className="admin-nav"><Link href="/register">Create an account</Link><Link href="/recover">Forgot password?</Link></div>}
      {mode!=="login" && <Link href="/login">Return to sign in</Link>}
    </Page>;
  }
  const config=sections[section];
  if (!Object.hasOwn(sections,section) || !config) notFound();
  const [content,all]=await Promise.all([publicContent(section),properties()]);
  const property=all[0];
  const whatsapp=property?.whatsapp ? "https://wa.me/"+property.whatsapp+"?text="+encodeURIComponent("Hello AHO Havens, I have an enquiry.") : null;
  return <Page {...config} title={content?.title || config.title}>
    {content?.image_url && <Photo url={content.image_url} alt={content.title}/>}
    {content?.body && <p className="prose">{content.body}</p>}
    {section==="dining" && <div className="resort-subpage-shot">
      <PropertyPhoto photo={photograph("kitchen-3","aho-7")}/>
      <div><h2>Kitchen and dining spaces</h2><p className="resort-lede">See the photographed interiors of AHO 5 and AHO 7. Ask about kitchen use and food service when planning your stay.</p><TextLink href="/gallery?view=aho-7">See the house photographs</TextLink></div>
    </div>}
    {!content?.image_url && section==="events" && <div className="resort-subpage-shot"><PropertyPhoto photo={photograph("garden-seating")}/>
      <div><h2>Private gatherings</h2><p className="resort-lede">Tell us your preferred date, guest count and accommodation needs.</p></div></div>}
    {!content?.image_url && section==="about" && <div className="resort-subpage-shot"><PropertyPhoto photo={photograph("courtyard-tree")}/>
      <p className="resort-lede">AHO Havens is in Anagalpura, Bengaluru. Explore the houses, their interiors and the outdoor spaces before planning your stay.</p></div>}
    {section==="amenities" && <ul className="amenity-grid">{(await amenities()).map(a=><li key={a.name}><strong>{a.name}</strong>{a.description && <p>{a.description}</p>}</li>)}</ul>}
    {(section==="events" || section==="contact") && <>
      {section==="contact" && <div className="admin-nav">
        {property?.contact_email && <a href={"mailto:"+property.contact_email}>{property.contact_email}</a>}
        {property?.contact_phone && <a href={"tel:"+property.contact_phone}>{property.contact_phone}</a>}
        {whatsapp && <a href={whatsapp}>Enquire on WhatsApp</a>}
        {property?.latitude!=null && property?.longitude!=null &&
          <a href={"https://www.google.com/maps/dir/?api=1&destination="+property.latitude+","+property.longitude}>Get directions</a>}
      </div>}
      <div id="enquire">{property ? <EnquiryForm kind={section==="events"?"event":"contact"} property={property.id}/> : <Empty>Online enquiries are currently unavailable. <Link href="/gallery">See the property photographs</Link>.</Empty>}</div>
    </>}
    {section==="policies" && <ul>{await Promise.all(policySlugs.map(async (slug,index)=>{
      const policy=await publicContent(slug);
      return <li key={slug}>{policy ? <Link href={"/policies/"+slug}>{policy.title}</Link>:<span>{policyNames[index]} · Pending publication</span>}</li>;
    }))}</ul>}
    {section==="faq" && !content && <div className="panel narrow">
      <details><summary>Where is AHO Havens?</summary><p>Anagalpura, India.</p></details>
      <details><summary>Can I reserve an entire house?</summary><p>AHO Havens supports entire-house and bedroom stays when online reservations are open.</p></details>
      <details><summary>Can I enquire about a private event?</summary><p>Use the <Link href="/events">event enquiry page</Link> to get in touch when enquiries are open.</p></details>
    </div>}
    {section==="about" && <TextLink href="/havens">Explore accommodation</TextLink>}
    {!content && ["offers","experiences"].includes(section) && <Empty>No {section} have been published yet.</Empty>}
  </Page>;
}
