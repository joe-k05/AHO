"use client";
import {Page,Empty} from "@/components/site-client";
export default function AdminError({reset}:{reset:()=>void}) {
  return <Page><Empty>The requested management data is temporarily unavailable.</Empty><button className="button" onClick={reset}>Try again</button></Page>;
}
