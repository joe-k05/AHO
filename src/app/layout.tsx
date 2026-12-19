import type {Metadata} from "next";
import type {CSSProperties, ReactNode} from "react";
import Link from "next/link";
import {ArrowUpRight} from "lucide-react";
import "@fontsource-variable/dm-sans";
import "@fontsource-variable/cormorant-garamond";
import "./style.css";
import "./resort.css";
import "./signature.css";
import "./portal.css";
import {ProfileDrawer} from "@/components/profile-drawer";
import {Install} from "@/components/install";
import {PublicNav} from "@/components/public-nav";
import {appUrl,indexable,paymentConfig,supabaseConfigured} from "@/lib/config";
import {properties,publicBrand,safeImage} from "@/lib/public";
import {photograph} from "@/lib/photographs";

const socialImage = photograph("courtyard");
export const metadata:Metadata={
  metadataBase:new URL(appUrl),
  title:{default:"AHO Havens | Private stays in Anagalpura, Bengaluru",template:"%s | AHO Havens"},
  description:"Explore private houses and individual bedroom stays at AHO Havens, a nature-inspired retreat in Anagalpura, Bengaluru.",
  robots:{index:indexable,follow:indexable},
  openGraph:{siteName:"AHO Havens",type:"website",locale:"en_IN",images:[{url:socialImage.path,width:socialImage.width,height:socialImage.height,alt:socialImage.alt}]},
};

function Wordmark({logo}:{logo?:string|null}) {
  return <Link className="brand" href="/" aria-label="AHO Havens home">{logo ?
    <span className="brand-image" style={{backgroundImage:"url("+JSON.stringify(logo)+")"}}/>:
    <><span className="mark" aria-hidden="true"><i/><i/><i/></span><span>AHO <small>HAVENS</small></span></>}</Link>;
}

export default async function RootLayout({children}:{children:ReactNode}) {
  const [brand,available]=await Promise.all([publicBrand(),properties()]);
  const property=available[0];
  const logo=safeImage(brand.logo_url);
  const bookable=paymentConfig() && available.some(item=>item.booking_enabled);
  return <html lang="en"><body style={{"--forest":brand.forest,"--ivory":brand.ivory} as CSSProperties}>
    <Install/><a className="skip" href="#main">Skip to content</a>
    <header className="header resort-header">
      <div className="bar shell">
        <Wordmark logo={logo}/>
        <PublicNav account={false}/>
        <Link href={bookable?"/book":"/contact"} className="button small header-book">{bookable?"Book now":property?"Enquire":"Plan a stay"} <ArrowUpRight size={15}/></Link>
        <ProfileDrawer configured={supabaseConfigured}/>
      </div>
    </header>
    {children}
    <footer className="footer resort-footer"><div className="shell footer-grid">
      <div><Wordmark logo={logo}/><p>Anagalpura, Bengaluru, India</p>
        {property?.contact_email && <p><a href={"mailto:"+property.contact_email}>{property.contact_email}</a></p>}
        {property?.whatsapp && <p><a href={"https://wa.me/"+property.whatsapp}>WhatsApp enquiries</a></p>}</div>
      <nav aria-label="Discover"><Link href="/havens">Our Havens</Link><Link href="/amenities">Amenities</Link><Link href="/dining">Dining</Link><Link href="/gallery">Gallery</Link><Link href="/offers">Offers</Link></nav>
      <nav aria-label="Guest information"><Link href="/contact">Contact</Link><Link href="/faq">Frequently asked questions</Link><Link href="/concierge">Search guest information</Link>{supabaseConfigured && <Link href="/account">My bookings</Link>}<Link href="/policies">Policies</Link><Link href="/en/information/about">Content languages</Link></nav>
    </div><div className="shell footer-end">© {new Date().getFullYear()} AHO Havens</div></footer>
  </body></html>;
}
