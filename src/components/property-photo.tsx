import type {Photograph} from "@/lib/photographs";

export function PropertyPhoto({photo,priority=false,className}:{photo:Photograph;priority?:boolean;className?:string}) {
  // Packaged WebP files already match the source resolution.
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={photo.path} alt={photo.alt} width={photo.width} height={photo.height} className={className}
    loading={priority?"eager":"lazy"} fetchPriority={priority?"high":undefined} decoding="async"/>;
}
