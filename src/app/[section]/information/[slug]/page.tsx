import Link from "next/link";
import {notFound} from "next/navigation";
import {Page,Empty} from "@/components/site";
import {publicContent} from "@/lib/public";
import {appUrl} from "@/lib/config";

const locales={en:"English",kn:"ಕನ್ನಡ",hi:"हिन्दी"} as const;
const allowed=["about","amenities","experiences","events","contact","faq","terms","privacy","cancellation","refunds","check-in","payment","pets","house-rules"];
type Input={params:Promise<{section:string;slug:string}>};
export async function generateMetadata({params}:Input) {
  const {section:lang,slug}=await params;
  if (!Object.hasOwn(locales,lang) || !allowed.includes(slug)) return {};
  const item=await publicContent(slug,lang);
  const translations=await Promise.all(Object.keys(locales).map(async locale=>[locale,await publicContent(slug,locale)] as const));
  const href=(locale:string)=>appUrl+"/"+locale+"/information/"+slug;
  const languages=Object.fromEntries(translations.filter(([locale,copy])=>copy?.locale===locale).map(([locale])=>[locale,href(locale)]));
  return {title:item?.title,robots:!item || item.locale!==lang?{index:false,follow:true}:undefined,alternates:{canonical:href(item?.locale||"en"),languages}};
}
export default async function Translation({params}:Input) {
  const {section:lang,slug}=await params;
  if (!Object.hasOwn(locales,lang) || !allowed.includes(slug)) notFound();
  const item=await publicContent(slug,lang);
  return <Page eyebrow="AHO Havens" title={item?.title || "Property information"}>
    <nav className="admin-nav" aria-label="Content language">{Object.entries(locales).map(([locale,label])=><Link href={"/"+locale+"/information/"+slug} lang={locale} key={locale} aria-current={lang===locale?"page":undefined}>{label}</Link>)}</nav>
    {item ? <p className="prose" lang={item.locale}>{item.body}</p>:<Empty>This information has not been published.</Empty>}
  </Page>;
}
