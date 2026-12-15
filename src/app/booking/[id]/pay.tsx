"use client";
import {useState} from "react";
import Script from "next/script";
import {useRouter} from "next/navigation";
import {openPayment,verifyPayment} from "./actions";
import {money} from "@/lib/stay";

type RazorpayWindow = Window & {Razorpay?:new(options:Record<string,unknown>)=>{open:()=>void}};
export function Pay({id,kind,amount}:{id:string;kind:"advance"|"balance";amount:number}) {
  const [busy,setBusy]=useState(false);
  const [status,setStatus]=useState("");
  const router=useRouter();
  async function start() {
    const Razorpay=(window as RazorpayWindow).Razorpay;
    if (!Razorpay) return setStatus("Checkout is still loading. Try again shortly.");
    setBusy(true);setStatus("");
    try {
      const result=await openPayment(id,kind);
      if ("error" in result) {setStatus(result.error || "Unable to start checkout.");setBusy(false);return;}
      new Razorpay({key:result.key,order_id:result.order,amount:result.amount,currency:result.currency,name:"AHO Havens",
        modal:{ondismiss:()=>setBusy(false)},
        handler:async (response:unknown)=>{
          const verified=await verifyPayment(id,response).catch(()=>false);
          setStatus(verified?"Payment received for processing. Review the current reservation status.":"Payment verification is pending. Refresh this page to check its status.");
          setBusy(false);router.refresh();
        }}).open();
    } catch {setBusy(false);setStatus("The payment window could not be opened.");}
  }
  return <><Script src="https://checkout.razorpay.com/v1/checkout.js" strategy="afterInteractive" onError={()=>setStatus("Checkout could not be loaded.")}/>
    <button type="button" className="button" disabled={busy} onClick={start}>Pay {money(amount)}</button><p role="status">{status}</p></>;
}
