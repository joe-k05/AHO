import Link from "next/link";
import {ArrowUpRight,CalendarDays,MapPin} from "lucide-react";
import {amenities,houses,properties,publicBrand,publicContent,publishedReviews,safeImage} from "@/lib/public";
import {HouseCard,Photo,TextLink} from "@/components/site";
import {PropertyPhoto} from "@/components/property-photo";
import {HousePreviews} from "@/components/house-previews";
import {EnquiryForm} from "@/components/forms";
import {paymentConfig} from "@/lib/config";
import {localDate} from "@/lib/stay";
import {photograph} from "@/lib/photographs";

export const dynamic="force-dynamic";
export const metadata={alternates:{canonical:"/"}};

export default async function Home() {
  const [brand,available,collection,facilities,intro,offers,reviews,hero,experiences,dining]=await Promise.all([
    publicBrand(),properties(),houses(),amenities(),publicContent("home"),publicContent("offers"),publishedReviews(),
    publicContent("home-hero"),publicContent("experiences"),publicContent("dining")
  ]);
  const property=available[0];
  const bookable=paymentConfig() && available.find(item=>item.booking_enabled);
  const enquiry=property ? "/contact#enquire" : "/contact";
  const tagline=brand.tagline.match(/^(.+?[.!?])\s+(.+)$/);
  return <main id="main" className="resort-home">
    <section className="resort-hero"><div className="shell resort-hero-grid">
      <div className="resort-hero-copy">
        <p className="eyebrow"><MapPin size={14}/> Anagalpura, Bengaluru</p>
        <h1>{tagline?<><span>{tagline[1]}</span>{" "}<span>{tagline[2]}</span></>:brand.tagline}</h1>
        <p>{hero?.body || "A nature-inspired retreat with private houses and individual bedroom stays. Make time for the people you came with."}</p>
        <Link className="button pale" href="/havens">Explore our havens <ArrowUpRight size={17}/></Link>
      </div>
      <div className="resort-hero-images">
        <div className="resort-hero-primary">{safeImage(hero?.image_url) ?
          <Photo url={hero!.image_url} alt={hero!.title} priority/>:
          <PropertyPhoto photo={photograph("courtyard")} priority/>}</div>
        <div className="resort-hero-secondary"><PropertyPhoto photo={photograph("garden-path")} priority/></div>
      </div>
    </div></section>
    <section className="shell resort-reservation" aria-label="Plan your stay">
      {bookable ? <form className="search-bar resort-search" action="/book">
        <input type="hidden" name="property" value={bookable.id}/>
        <label>Check in<input type="date" name="arrival" min={localDate()} required/></label>
        <label>Check out<input type="date" name="departure" min={localDate()} required/></label>
        <label>Adults<input type="number" name="adults" min="1" max="100" defaultValue="2" required/></label>
        <label>Children<input type="number" name="children" min="0" max="100" defaultValue="0"/></label>
        <label>Stay type<select name="kind"><option value="">Any stay</option><option value="house">Entire house</option><option value="bedroom">Bedroom</option></select></label>
        <button className="button">Check availability <ArrowUpRight size={17}/></button>
      </form>:<div className="resort-availability">
        <CalendarDays size={25}/>
        <div><h2>Plan your escape</h2><p>Online reservations are currently closed.</p></div>
        <Link className="button" href={enquiry}>{property?"Enquire about a stay":"Contact & location"} <ArrowUpRight size={16}/></Link>
      </div>}
    </section>
    <section id="welcome" className="shell resort-intro">
      <div><p className="eyebrow">Welcome to AHO Havens</p><h2>{intro?.title || "A little closer to nature."}</h2></div>
      <div><p className="resort-lede">{intro?.body || "A stay in Anagalpura can be as simple as a room of your own or as sociable as a whole house shared with family and friends. Spend the day together, then find a quiet corner in the garden."}</p><TextLink href="/about">About AHO Havens</TextLink></div>
    </section>
    <section className="tinted"><div className="shell section">
      <div className="section-heading"><div><p className="eyebrow">Accommodation</p><h2>Find your haven.</h2><p>Entire-house and individual-bedroom stays.</p></div><TextLink href="/havens">View all accommodation</TextLink></div>
      {collection.length>0 && <div className="card-grid resort-published">{collection.slice(0,3).map(h=><HouseCard key={h.id} house={h} property={available.find(p=>p.id===h.property_id)!.slug}/>)}</div>}
      <HousePreviews/>
    </div></section>
    <section className="shell section resort-editorial">
      <div className="resort-editorial-photo"><PropertyPhoto photo={photograph("garden-hammock")}/></div>
      <div><p className="eyebrow">At the havens</p><h2>Time to slow down.</h2>
        {experiences && <p className="resort-lede">{experiences.title}</p>}
        <div className="resort-links"><TextLink href="/amenities">Explore the amenities</TextLink>{experiences && <TextLink href="/experiences">Discover experiences</TextLink>}</div>
        {facilities.length>0 && <ul className="resort-amenities">{facilities.slice(0,6).map(item=><li key={item.name}>{item.name}</li>)}</ul>}
      </div>
    </section>
    <section className="tinted"><div className="shell section resort-dining-events">
      <article><PropertyPhoto photo={photograph("dining-1","aho-5")}/>
        <p className="eyebrow">Dining</p><h3>{dining?.title || "Around the table."}</h3><TextLink href="/dining">Explore dining</TextLink></article>
      <article><PropertyPhoto photo={photograph("garden-seating")}/>
        <p className="eyebrow">Private gatherings</p><h3>Bring everyone together.</h3><TextLink href="/events">Explore events</TextLink></article>
    </div></section>
    <section className="shell section">
      <div className="section-heading"><div><p className="eyebrow">Photo gallery</p><h2>A look around.</h2></div><TextLink href="/gallery">View the gallery</TextLink></div>
      <div className="resort-gallery-strip">{[photograph("entrance-path"),photograph("living-1","aho-5"),photograph("kitchen-3","aho-7")].map(photo=><PropertyPhoto key={photo.path} photo={photo}/>)}</div>
    </section>
    {reviews.length>0 && <section className="tinted"><div className="shell section">
      <p className="eyebrow">Guest feedback</p><h2>From completed stays.</h2>
      <div className="card-grid">{reviews.map(review=><figure className="panel" key={review.id}><figcaption>{review.rating} of 5 · Verified stay</figcaption>
        <blockquote>{review.body}</blockquote>{review.owner_response && <p>{review.owner_response}</p>}</figure>)}</div>
    </div></section>}
    {offers && <section className="shell section"><p className="eyebrow">Offers</p><h2>{offers.title}</h2><p>{offers.body}</p><TextLink href="/offers">Explore offers</TextLink></section>}
    <section className="resort-closing"><div className="shell section">
      <p className="eyebrow"><MapPin size={15}/> Anagalpura, Bengaluru</p><h2>Find us in Anagalpura.</h2>
      <div className="resort-actions"><Link className="button pale" href={bookable?"/book":enquiry}>{bookable?"Book your stay":property?"Enquire about a stay":"Contact & location"} <ArrowUpRight size={16}/></Link>
        <Link href="/havens">Explore the houses</Link></div>
      {property && <EnquiryForm property={property.id} kind="newsletter"/>}
    </div></section>
  </main>;
}
