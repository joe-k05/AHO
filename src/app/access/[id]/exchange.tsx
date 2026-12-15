"use client";
import {useState} from "react";
import {acceptAccess} from "./actions";
export function Exchange({reservation}:{reservation:string}) {
  const [failed,setFailed]=useState(false);
  return <form action={async()=>{
    const token=location.hash.slice(1);
    const result=await acceptAccess(reservation,token);
    if (!result) setFailed(true);
  }}>
    <button className="button">Open reservation</button>
    {failed && <p role="alert">This access link has expired or has already been used.</p>}
  </form>;
}
