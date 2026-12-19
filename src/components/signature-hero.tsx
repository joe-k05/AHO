"use client";

import {useEffect,useRef} from "react";
import type {ReactNode} from "react";

const width=250;
const height=280;
const letterA="M8 269H76V260H52L76 193H167L194 260H169V269H245V260H226L119 7H110L23 260H8ZM82 176 119 82 160 176Z";
const letterH="M7 11H91V20H69V125H178V20H155V11H242V20H221V259H242V268H155V259H178V141H69V259H91V268H7V259H26V20H7Z";
const grid=7;

export function SignatureHero({mosaic,portal,children}:{mosaic:string;portal:string;children:ReactNode}) {
  const scene=useRef<HTMLElement>(null);
  const stage=useRef<HTMLDivElement>(null);
  const canvas=useRef<HTMLCanvasElement>(null);

  useEffect(()=>{
    const section=scene.current;
    const letters=stage.current;
    const surface=canvas.current;
    if (!section || !letters || !surface) return;
    const context=surface.getContext("2d");
    const motion=matchMedia("(prefers-reduced-motion: reduce)");
    const fine=matchMedia("(pointer: fine)");
    let frame=0,active=true,onscreen=true,visibleScene=true;
    let pointer:{x:number;y:number}|null=null;
    let tiles:{x:number;y:number;color:string}[]=[];
    const ratio=Math.min(devicePixelRatio||1,2);
    const image=new Image();
    const mask=new Path2D(letterA);

    function draw() {
      frame=0;
      if (!active || motion.matches || !onscreen || !context) return;
      const bounds=section!.getBoundingClientRect();
      const travel=Math.max(1,bounds.height-window.innerHeight);
      const progress=Math.min(1,Math.max(0,-bounds.top/travel));
      section!.style.setProperty("--travel",progress.toFixed(3));
      if (!tiles.length) return;
      context.clearRect(0,0,width,height);
      for (const tile of tiles) {
        const dx=pointer ? tile.x-pointer.x:0;
        const dy=pointer ? tile.y-pointer.y:0;
        const distance=Math.sqrt(dx*dx+dy*dy);
        const shift=pointer && distance<72 ? (1-distance/72)*0.40:0;
        context.fillStyle=tile.color;
        context.fillRect(tile.x+dx*shift,tile.y+dy*shift,grid-.35,grid-.35);
      }
    }
    function request() {
      if (!frame && onscreen && !motion.matches) frame=requestAnimationFrame(draw);
    }
    function load() {
      if (!active || !context) return;
      const sampler=document.createElement("canvas");
      sampler.width=width;
      sampler.height=height;
      const sample=sampler.getContext("2d");
      if (!sample) return;
      sample.drawImage(image,0,0,width,height);
      const pixels=sample.getImageData(0,0,width,height).data;
      surface!.width=width*ratio;
      surface!.height=height*ratio;
      context.setTransform(ratio,0,0,ratio,0,0);
      tiles=[];
      for(let y=0;y<height;y+=grid) for(let x=0;x<width;x+=grid) {
        if (!context.isPointInPath(mask,(x+grid/2)*ratio,(y+grid/2)*ratio,"evenodd")) continue;
        const offset=(Math.floor(y+grid/2)*width+Math.floor(x+grid/2))*4;
        const warm=(channel:number,tint:number)=>Math.round(Math.min(255,channel*.78+tint*.34));
        tiles.push({x,y,color:"rgb("+warm(pixels[offset],233)+" "+warm(pixels[offset+1],210)+" "+warm(pixels[offset+2],158)+")"});
      }
      surface!.dataset.ready="true";
      request();
    }
    function move(event:PointerEvent) {
      if (!visibleScene || !fine.matches || motion.matches) return;
      const rect=surface!.getBoundingClientRect();
      pointer={x:(event.clientX-rect.left)*width/rect.width,y:(event.clientY-rect.top)*height/rect.height};
      const group=letters!.getBoundingClientRect();
      letters!.style.setProperty("--shine",((event.clientX-group.left)/group.width).toFixed(3));
      request();
    }
    function leave() {
      pointer=null;
      letters!.style.removeProperty("--shine");
      request();
    }
    function preference() {
      if (motion.matches) section!.style.removeProperty("--travel");
      else if (!image.src) image.src=mosaic;
      request();
    }
    const observer=new IntersectionObserver(([entry])=>{
      onscreen=entry.isIntersecting;
      request();
    });
    const stageObserver=new IntersectionObserver(([entry])=>{visibleScene=entry.isIntersecting;});
    observer.observe(section);
    stageObserver.observe(letters);
    image.addEventListener("load",load);
    motion.addEventListener("change",preference);
    letters.addEventListener("pointermove",move,{passive:true});
    letters.addEventListener("pointerleave",leave);
    window.addEventListener("scroll",request,{passive:true});
    window.addEventListener("resize",request);
    preference();
    return ()=>{
      active=false;
      cancelAnimationFrame(frame);
      observer.disconnect();
      stageObserver.disconnect();
      image.removeEventListener("load",load);
      motion.removeEventListener("change",preference);
      letters.removeEventListener("pointermove",move);
      letters.removeEventListener("pointerleave",leave);
      window.removeEventListener("scroll",request);
      window.removeEventListener("resize",request);
    };
  },[mosaic]);

  return <section className="signature-scene" ref={scene} aria-label="AHO Havens">
    <div className="signature-sticky">
      <div className="signature-landscape" aria-hidden="true" style={{backgroundImage:"url("+JSON.stringify(portal)+")"}}/>
      <div className="shell signature-inner">
        <div className="signature-location"><span/>Anagalpura, Bengaluru<span/></div>
        <div className="signature-mark" ref={stage} aria-hidden="true">
          <div className="signature-letter signature-a">
            <svg viewBox="0 0 250 280"><path d={letterA} fillRule="evenodd"/></svg>
            <canvas ref={canvas}/>
          </div>
          <svg viewBox="0 0 250 280" className="signature-letter signature-h">
            <path d={letterH} className="h-solid"/>
            <path d={letterH} pathLength="1" className="h-draw"/>
            <path d="M7 274H242M3 5H245M17 20V259M230 20V259" className="h-guides"/>
          </svg>
          <svg viewBox="0 0 250 280" className="signature-letter signature-o">
            <defs>
              <linearGradient id="aho-ring" x2="1" y2="1"><stop stopColor="#917241"/><stop offset=".22" stopColor="#f7e4aa"/><stop offset=".46" stopColor="#b08b53"/><stop offset=".69" stopColor="#f5d9a2"/><stop offset="1" stopColor="#7a5b36"/></linearGradient>
              <clipPath id="aho-portal"><ellipse cx="125" cy="140" rx="72" ry="110"/></clipPath>
            </defs>
            <ellipse cx="125" cy="140" rx="106" ry="129" fill="url(#aho-ring)"/>
            <ellipse cx="125" cy="140" rx="92" ry="121" fill="none" stroke="#fff1cd" strokeOpacity=".71"/>
            <ellipse cx="125" cy="140" rx="75" ry="113" fill="#251f17" stroke="#775833" strokeWidth="3"/>
            <image href={portal} width="250" height="280" preserveAspectRatio="xMidYMid slice" clipPath="url(#aho-portal)"/>
            <ellipse className="o-glint" cx="125" cy="140" rx="104" ry="127" fill="none" stroke="#fff0bc" strokeWidth="3" pathLength="1"/>
          </svg>
          <span className="signature-mote mote-a"/><span className="signature-mote mote-b"/><span className="signature-mote mote-c"/><span className="signature-mote mote-d"/>
        </div>
        <div className="signature-caption">{children}</div>
      </div>
    </div>
  </section>;
}
