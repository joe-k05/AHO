"use client";

import {useRef} from "react";
import Link from "next/link";
import {ArrowUpRight,Heart,LockKeyhole,UserRound,X} from "lucide-react";

export function ProfileDrawer({configured}:{configured:boolean}) {
  const panel=useRef<HTMLDialogElement>(null);
  const trigger=useRef<HTMLButtonElement>(null);
  const close=()=>panel.current?.close();
  return <div className="profile-control">
    <button className="profile-button" ref={trigger} type="button" aria-label="Open guest profile"
      aria-haspopup="dialog" onClick={()=>panel.current?.showModal()}><UserRound size={20}/></button>
    <dialog className="profile-drawer" ref={panel} aria-labelledby="profile-drawer-title"
      onClose={()=>trigger.current?.focus()} onClick={event=>{if(event.target===event.currentTarget) close();}}>
      <div className="profile-drawer-content">
        <button className="profile-button drawer-close" type="button" onClick={close} aria-label="Close profile"><X size={23}/></button>
        <p className="eyebrow">AHO Havens</p>
        <h2 id="profile-drawer-title">Guest profile</h2>
        <nav aria-label="Guest profile">
          {configured ? <>
            <Link href="/account" onClick={close}>Profile and bookings <ArrowUpRight size={17}/></Link>
            <Link href="/login" onClick={close}>Sign in <ArrowUpRight size={17}/></Link>
            <Link href="/register" onClick={close}>Create an account <ArrowUpRight size={17}/></Link>
          </>:<p>Online accounts are currently unavailable.</p>}
          <Link href="/account/saved" onClick={close}>Saved havens <Heart size={17}/></Link>
          <Link href="/contact" onClick={close}>Contact AHO Havens <ArrowUpRight size={17}/></Link>
        </nav>
        <Link className="drawer-admin" href="/admin" onClick={close}><LockKeyhole size={16}/> Admin Profile <ArrowUpRight size={15}/></Link>
      </div>
    </dialog>
  </div>;
}
