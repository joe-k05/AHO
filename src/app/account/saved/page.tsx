import {Page} from "@/components/site";
import {SavedHavens} from "@/components/saved-havens";

export const metadata={title:"Saved havens",robots:{index:false,follow:false}};
export default function SavedPage() {
  return <Page eyebrow="Guest profile" title="Saved havens" intro="Your saved havens are stored in this browser.">
    <SavedHavens/>
  </Page>;
}
