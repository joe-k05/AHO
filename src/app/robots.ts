import {appUrl,indexable} from "@/lib/config";
import type {MetadataRoute} from "next";
export default function robots():MetadataRoute.Robots {
  return {rules:{userAgent:"*",...(indexable?{allow:"/",disallow:["/admin","/account","/booking","/api","/checkout","/mfa"]}:{disallow:"/"})},
    sitemap:appUrl+"/sitemap.xml"};
}

export const dynamic="force-dynamic";
