import "server-only";
import {createHmac,timingSafeEqual} from "node:crypto";
import {paymentConfig} from "./config";

export function verifies(content:string, signature:string, secret:string) {
  if (!/^[a-f0-9]{64}$/i.test(signature)) return false;
  return timingSafeEqual(createHmac("sha256",secret).update(content).digest(),Buffer.from(signature,"hex"));
}

export async function razorpay(path:string,body?:object,extraHeaders:Record<string,string>={}) {
  const config=paymentConfig();
  if (!config) throw new Error("Payment gateway is disabled.");
  const reply=await fetch("https://api.razorpay.com/v1/"+path,{
    method:body?"POST":"GET",
    headers: {Authorization:"Basic "+Buffer.from(config.key+":"+config.secret).toString("base64"),"Content-Type":"application/json",...extraHeaders},
    body:body ? JSON.stringify(body) : undefined,
    cache:"no-store", signal:AbortSignal.timeout(12000)
  });
  if (!reply.ok) throw new Error("Gateway request failed.");
  return reply.json();
}
