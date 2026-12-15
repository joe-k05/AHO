"use client";

import {useRef,useState} from "react";
import {ArrowLeft,ArrowRight,X} from "lucide-react";
import {PropertyPhoto} from "./property-photo";
import type {Photograph} from "@/lib/photographs";

export function PhotoGallery({photos,label="Property photographs"}:{photos:Photograph[];label?:string}) {
  const dialog=useRef<HTMLDialogElement>(null);
  const trigger=useRef<HTMLButtonElement|null>(null);
  const [selected,setSelected]=useState(0);
  const current=photos[selected]||photos[0];
  function step(direction:number) {
    setSelected(index=>(index+direction+photos.length)%photos.length);
  }
  return <section aria-label={label}>
    <div className="photo-gallery">{photos.map((photo,index)=><figure key={photo.path}>
      <button type="button" className="gallery-thumb" aria-label={"Enlarge: "+photo.alt} onClick={event=>{
        trigger.current=event.currentTarget;
        setSelected(index);
        dialog.current?.showModal();
      }}><PropertyPhoto photo={photo}/></button>
      <figcaption>{photo.alt}</figcaption>
    </figure>)}</div>
    {current && <dialog className="photo-dialog" ref={dialog} aria-label="Photograph viewer"
      onClose={()=>trigger.current?.focus()} onKeyDown={event=>{
        if(event.key==="ArrowLeft") step(-1);
        if(event.key==="ArrowRight") step(1);
      }}>
      <div className="photo-controls">
        <button type="button" aria-label="Previous photograph" onClick={()=>step(-1)}><ArrowLeft size={20}/></button>
        <span>{selected+1} / {photos.length}</span>
        <button type="button" aria-label="Next photograph" onClick={()=>step(1)}><ArrowRight size={20}/></button>
        <button type="button" aria-label="Close photograph" onClick={()=>dialog.current?.close()}><X size={22}/></button>
      </div>
      <PropertyPhoto photo={current}/>
      <p aria-live="polite">{current.alt}</p>
    </dialog>}
  </section>;
}
