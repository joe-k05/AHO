import manifest from "../content/photographs.json";

export type Photograph = (typeof manifest)[number] & {path:string};
export const photographs = manifest.filter((entry): entry is Photograph => entry.path !== null);
const byPath = new Map(photographs.map(photo => [photo.path,photo]));
export const localPhotograph = (path:string) => byPath.get(path);
export function safeImage(value:string|null|undefined) {
  if (!value) return null;
  if (localPhotograph(value)) return value;
  try {
    const url=new URL(value);
    return url.protocol==="https:" && !url.username && !url.password ? url.href : null;
  } catch { return null; }
}
export const photograph = (filename:string,house:string|null=null) =>
  photographs.find(photo => photo.filename===filename+".webp" && photo.house===house)!;

export const housePreviews = [
  {id:"aho-5",name:"AHO 5",cover:photograph("exterior-1","aho-5"),description:"A blue-fronted house with patterned seating and warm interiors."},
  {id:"aho-7",name:"AHO 7",cover:photograph("living-1","aho-7"),description:"A light-filled house with an open living and dining area."}
];
export const galleryCategories = [
  {id:"all",name:"All photographs"},
  {id:"exterior",name:"Property grounds"},
  {id:"aho-5",name:"AHO 5"},
  {id:"aho-7",name:"AHO 7"}
];
