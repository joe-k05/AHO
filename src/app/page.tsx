import Link from "next/link";
import {ArrowDown, ArrowUpRight, Flame, Leaf, PawPrint, Trees, Wifi, Car, Utensils, Flower2, Dumbbell, Gamepad2} from "lucide-react";
import {amenities,houses,properties,publicBrand,publicContent,publishedReviews} from "@/lib/public";
import {HouseCard,Location,Placeholder,TextLink} from "@/components/site";
import {EnquiryForm} from "@/components/forms";
import {supabaseConfigured} from "@/lib/config";
import {localDate} from "@/lib/stay";

const icons:Record<string,typeof Leaf>={"Wi-Fi":Wifi,Parking:Car,Garden:Flower2,BBQ:Flame,"Outdoor games":Trees,"Indoor games":Gamepad2,Gym:Dumbbell,"Room service":Utensils,"Private kitchen":Utensils,"Pet-friendly accommodation":PawPrint,Bonfire:Flame,"Private events":Leaf};

export default async function Home() {
  const [brand,available,collection,facilities,intro,offers,reviews]=await Promise.all([publicBrand(),properties(),houses(),amenities(),publicContent("home"),publicContent("offers"),publishedReviews()]);
  const tagline=brand.tagline.match(/^(.+?[.!?])\s+(.+)$/);
  const property=available.find(p=>p.booking_enabled);
  return <main id="main">
    <section className="hero">
      <div className="hero-landscape" aria-hidden="true"><span/><span/><span/><span/></div>
      <div className="shell hero-content"><Location/><h1>{tagline ? <><span>{tagline[1]}</span>{" "}<span>{tagline[2]}</span></> : brand.tagline}</h1><p>Private houses and bedroom stays in Anagalpura.</p>
        <Link className="button pale" href="/havens">Explore our havens <ArrowUpRight size={17}/></Link>
      </div>
      <a className="hero-scroll" href="#welcome" aria-label="Scroll to the introduction"><ArrowDown size={17}/></a>
      <span className="hero-caption">Illustrative backdrop</span>
    </section>
    <div className="shell reservation-strip">
      <form action="/book" className="search-bar" aria-label="Search availability">
        {property && <input type="hidden" name="property" value={property.id}/>}
        <label>Check in<input aria-label="Check in" type="date" name="arrival" min={localDate()} required/></label>
        <label>Check out<input aria-label="Check out" type="date" name="departure" min={localDate()} required/></label>
        <label>Adults<select name="adults" defaultValue="2">{Array.from({length:8},(_,i)=><option key={i}>{i+1}</option>)}</select></label>
        <button className="button">Check availability <ArrowUpRight size={17}/></button>
      </form>
    </div>
    <section id="welcome" className="shell introduction">
      <div><p className="eyebrow">Welcome to AHO Havens</p><h2>{intro?.title || "A little closer to nature."}</h2></div>
      <div><p>{intro?.body || "Set in Anagalpura, AHO Havens offers two ways to stay: an entire house for time together, or an individual bedroom for a quieter visit."}</p><TextLink href="/about">Get to know us</TextLink></div>
    </section>
    <section className="tinted"><div className="shell section">
      <div className="section-heading"><div><p className="eyebrow">Stay your way</p><h2>Find your haven.</h2></div><TextLink href="/havens">View accommodation</TextLink></div>
      {collection.length ? <div className="card-grid">{collection.slice(0,3).map(h=><HouseCard key={h.id} house={h} property={available.find(p=>p.id===h.property_id)!.slug}/>)}</div> :
      <div className="card-grid two">
        <article className="card"><Placeholder kind="garden"/><div className="card-copy"><h3>Entire houses</h3><p>Private stays for families and groups.</p></div></article>
        <article className="card"><Placeholder kind="sand"/><div className="card-copy"><h3>Individual bedrooms</h3><p>Book a bedroom when room stays are available.</p></div></article>
      </div>}
    </div></section>
    <section className="shell section"><div className="section-heading"><div><p className="eyebrow">At the havens</p><h2>Make the stay yours.</h2></div><TextLink href="/amenities">See all amenities</TextLink></div>
      <div className="amenity-grid">{facilities.map(({name})=>{const Icon=icons[name] || Leaf; return <div key={name}><Icon size={22}/><span>{name}</span></div>;})}</div>
    </section>
    <section className="shell section split">
      <Placeholder kind="sand"/><div><p className="eyebrow">Gather in Anagalpura</p><h2>Bring people together.</h2>
      <p>Tell us about the occasion, your guest list and any accommodation you need.</p><TextLink href="/events">Enquire about an event</TextLink><br/><TextLink href="/experiences">Discover experiences</TextLink></div>
    </section>
    {reviews.length>0 && <section className="tinted"><div className="shell section">
      <p className="eyebrow">Guest feedback</p><h2>From completed stays.</h2>
      <div className="card-grid">{reviews.map(review=><figure className="panel" key={review.id}>
        <figcaption>{review.rating} of 5 · Verified stay</figcaption><blockquote>{review.body}</blockquote>
        {review.owner_response && <p>AHO Havens: {review.owner_response}</p>}
      </figure>)}</div>
    </div></section>}
    {offers && <section className="shell section"><h2>{offers.title}</h2><p>{offers.body}</p><TextLink href="/offers">Explore offers</TextLink></section>}
    <section className="tinted"><div className="shell section newsletter"><div><p className="eyebrow">News from AHO Havens</p><h2>Stay in touch.</h2></div>
      <div><TextLink href="/contact">Location and enquiries</TextLink>
      {supabaseConfigured && available[0] && <EnquiryForm property={available[0].id} kind="newsletter"/>}</div>
    </div></section>
  </main>;
}

export const dynamic="force-dynamic";
