import type {MetadataRoute} from "next";
export default function manifest():MetadataRoute.Manifest {
  return {name:"AHO Havens",short_name:"AHO Havens",start_url:"/",scope:"/",display:"standalone",
    background_color:"#fcf9f1",theme_color:"#243d30",
    icons:[{src:"/icon-192.png",sizes:"192x192",type:"image/png"},{src:"/icon-512.png",sizes:"512x512",type:"image/png"}]};
}
