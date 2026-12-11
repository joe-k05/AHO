import type {Metadata} from "next";
import type {CSSProperties, ReactNode} from "react";
import Link from "next/link";
import {ArrowUpRight, Menu} from "lucide-react";
import "@fontsource-variable/dm-sans";
import "@fontsource-variable/cormorant-garamond";
import "./style.css";
import {Install} from "@/components/install";
import {appUrl,indexable} from "@/lib/config";
import {publicBrand,safeImage} from "@/lib/public";

export const metadata:Metadata={
  metadataBase:new URL(appUrl),
  title:{default:"AHO Havens | A private retreat in Anagalpura",template:"%s | AHO Havens"},
  description:"Discover AHO Havens, a nature-inspired hospitality retreat in Anagalpura, India.",
  robots:{index:indexable,follow:indexable},
  openGraph:{siteName:"AHO Havens",type:"website",locale:"en_IN"},
};
const links = [["Our Havens","/havens"],["Experiences","/experiences"],["Events","/events"],["About","/about"]] as const;

export function Mark() {
  return <span className="mark" aria-hidden="true"><i/><i/><i/></span>;
}

export default async function RootLayout({children}:{children:ReactNode}) {
  const brand=await publicBrand();
  const logo=safeImage(brand.logo_url);
  return <html lang="en"><body style={{"--forest":brand.forest,"--ivory":brand.ivory} as CSSProperties}>
    <Install/><a className="skip" href="#main">Skip to content</a>
    <header className="header">
      <div className="bar shell">
        <Link className="brand" href="/" aria-label="AHO Havens home">{logo ? <span className="brand-image" style={{backgroundImage:"url("+JSON.stringify(logo)+")"}}/> : <><Mark/><span>AHO <small>HAVENS</small></span></>}</Link>
        <nav aria-label="Main navigation" className="desktop-nav">{links.map(([label,to])=><Link href={to} key={to}>{label}</Link>)}</nav>
        <Link href="/book" className="button small header-book">Find a stay <ArrowUpRight size={15}/></Link>
        <details className="mobile-nav"><summary aria-label="Open navigation"><Menu size={23}/></summary>
          <nav aria-label="Mobile navigation">{links.map(([label,to])=><Link href={to} key={to}>{label}</Link>)}</nav>
        </details>
      </div>
    </header>
    {children}
    <footer className="footer"><div className="shell footer-grid">
      <div><Link className="brand" href="/" aria-label="AHO Havens home"><Mark/><span>AHO <small>HAVENS</small></span></Link><p>Anagalpura, India</p></div>
      <nav aria-label="Discover"><Link href="/havens">Our Havens</Link><Link href="/amenities">Amenities</Link><Link href="/gallery">Gallery</Link><Link href="/offers">Offers</Link></nav>
      <nav aria-label="Guest information"><Link href="/contact">Contact</Link><Link href="/faq">Frequently asked questions</Link><Link href="/concierge">Search guest information</Link><Link href="/account">My bookings</Link><Link href="/policies">Policies</Link><Link href="/en/information/about">Content languages</Link></nav>
    </div><div className="shell footer-end">© {new Date().getFullYear()} AHO Havens</div></footer>
  </body></html>;
}
