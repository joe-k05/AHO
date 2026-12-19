import {test,expect} from "@playwright/test";
import {createClient} from "@supabase/supabase-js";
import {randomBytes,createHmac} from "node:crypto";

const base=process.env.SUPABASE_URL || "";
if (!/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(base) || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
  throw new Error("This suite requires the disposable local Supabase stack.");
}
const admin=createClient(base,process.env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false}});
const unique=randomBytes(6).toString("hex");
const password=randomBytes(20).toString("base64url");
const slug="aho-test-"+unique;
const policySlugs=["terms","privacy","cancellation","refunds","check-in","payment","house-rules","pets"];
let property:string,house:string;
const ownerEmail="owner-"+unique+"@example.com",guestEmail="guest-"+unique+"@example.com";

function totp(base32:string) {
  const alphabet="ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let bits=0,acc=0;
  const bytes=[];
  for (const ch of base32.toUpperCase().replace(/=+$/,"")) {
    acc=(acc<<5)|alphabet.indexOf(ch);bits+=5;
    if (bits>=8) {bits-=8;bytes.push((acc>>bits)&255);}
  }
  const counter=Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(Date.now()/30000)));
  const digest=createHmac("sha1",Buffer.from(bytes)).update(counter).digest();
  const offset=digest[digest.length-1]&15;
  return String((digest.readUInt32BE(offset)&0x7fffffff)%1000000).padStart(6,"0");
}
async function created<T>({data,error}:{data:T;error:unknown}):Promise<NonNullable<T>> {
  if (error || !data) throw new Error(JSON.stringify(error || "Local fixture insert failed"));
  return data as NonNullable<T>;
}

test.beforeAll(async()=>{
  const owner=await admin.auth.admin.createUser({email:ownerEmail,password,email_confirm:true});
  const guest=await admin.auth.admin.createUser({email:guestEmail,password,email_confirm:true});
  if (!owner.data.user || !guest.data.user) throw new Error("Could not create local test users.");
  const org=await created(await admin.from("organisations").insert({name:"Local test only"}).select("id").single());
  const result=await created(await admin.from("properties").insert({slug,name:"Local browser fixture "+unique,organisation_id:org.id,published:true,
    booking_enabled:true,launch_approved_by:owner.data.user.id,launch_approved_at:new Date().toISOString(),legal_name:"Fixture",
    legal_address:"Fixture",contact_email:"fixture@example.com",latitude:0,longitude:0,gst_bps:1200,advance_bps:2500}).select("id").single());
  property=result.id;
  await created(await admin.from("enquiries").insert({property_id:property,guest_user_id:guest.data.user.id,
    kind:"event",name:"Local guest",email:guestEmail,message:"Fixture enquiry for guest reply testing."}).select("id").single());
  const assignment=await admin.from("staff_assignments").insert({property_id:property,user_id:owner.data.user.id,role:"owner"});
  if (assignment.error) throw assignment.error;
  house=(await created(await admin.from("houses").insert({property_id:property,internal_name:"Fixture house",name:"Local house "+unique,slug:"local-house",
    capacity:3,rate_paise:90000,published:true,whole_booking:true,room_booking:true}).select("id").single())).id;
  await created(await admin.from("bedrooms").insert({property_id:property,house_id:house,internal_name:"Fixture room",
    name:"Local bedroom "+unique,slug:"local-room",capacity:2,rate_paise:60000,published:true}).select("id").single());
  const policy=await admin.from("cms_entries").insert(policySlugs.map(s=>({property_id:property,slug:s,title:"Fixture "+s,body:"Local test policy only.",published:true})));
  if (policy.error) throw policy.error;
});
test.afterAll(async()=>{
  if(property) await admin.from("properties").update({published:false,booking_enabled:false}).eq("id",property);
});

test("owner signs in, verifies TOTP, loads property dashboard and saves a draft house",async({page})=>{
  await page.goto("/login");
  await page.getByLabel("Email address").fill(ownerEmail);
  await page.getByLabel("Password",{exact:true}).fill(password);
  await page.getByRole("button",{name:"Sign in"}).click();
  await page.getByRole("link",{name:"Management portal"}).click();
  await expect(page).toHaveURL(/\/mfa$/);
  await page.getByRole("button",{name:"Set up authenticator"}).click();
  const secret=await page.locator("code").textContent();
  expect(secret).toBeTruthy();
  await page.getByLabel("Authenticator code").fill(totp(secret!));
  await page.getByRole("button",{name:"Verify",exact:true}).click();
  await expect(page.getByRole("heading",{name:"Property overview"})).toBeVisible();
  await expect(page.getByText("Supabase database · Query verified")).toBeVisible();
  await page.getByRole("navigation",{name:"Management"}).getByRole("link",{name:"Accommodation"}).click();
  await page.getByText("Add a house",{exact:true}).click();
  await page.getByLabel("Internal identifier").last().fill("Local draft "+unique);
  await page.getByLabel("URL slug").last().fill("test-draft-"+unique);
  await page.getByRole("button",{name:"Save",exact:true}).last().click();
  await expect(page.getByText("Local draft "+unique+" · Draft")).toBeVisible();
  await page.goto("/admin/content-preview/terms?property="+property+"&locale=en");
  await expect(page.getByRole("heading",{name:"Fixture terms"})).toBeVisible();
  await page.goto("/admin/calendar?property="+property);
  await expect(page.getByRole("heading",{name:"Occupancy calendar"})).toBeVisible();
  await expect(page.getByRole("rowheader",{name:new RegExp("Local bedroom "+unique)})).toBeVisible();
  await page.goto("/admin/enquiries?property="+property);
  await page.getByText("event · Local guest · new",{exact:true}).click();
  const reply=page.getByRole("textbox",{name:"Reply to guest"});
  await reply.fill("We received your event request.");
  await reply.locator("xpath=ancestor::form").getByRole("button",{name:"Save",exact:true}).click();
  await expect(page.getByText("Saved.",{exact:true})).toBeVisible();
});
test("guest signs in, searches availability, sees authoritative totals and creates a hold",async({page})=>{
  await page.goto("/login");
  await page.getByLabel("Email address").fill(guestEmail);
  await page.getByLabel("Password",{exact:true}).fill(password);
  await page.getByRole("button",{name:"Sign in"}).click();
  await expect(page).toHaveURL(/\/account$/);
  await expect(page.getByText("We received your event request.",{exact:true})).toBeVisible();
  await page.getByLabel("Display name").fill("Local traveller");
  await page.getByRole("button",{name:"Save profile"}).click();
  await expect(page.getByText("Profile updated.",{exact:true})).toBeVisible();
  await page.goto("/events");
  await page.getByLabel("Your name").fill("Local guest");
  await page.getByLabel("Email address").fill(guestEmail);
  await page.getByLabel("Preferred date").fill(new Date(Date.now()+7*86400000).toISOString().slice(0,10));
  await page.getByLabel("Number of guests").fill("14");
  const sentMessage="Local browser enquiry "+unique;
  await page.getByLabel("Event details and accommodation needs").fill(sentMessage);
  await page.getByRole("button",{name:"Send enquiry"}).click();
  await expect(page.getByText("Your enquiry has been received.",{exact:true})).toBeVisible();
  await page.goto("/account");
  await expect(page.getByText(sentMessage,{exact:true})).toBeVisible();
  await page.goto("/availability?property="+property);
  await expect(page.getByRole("heading",{name:"Availability"})).toBeVisible();
  await expect(page.getByRole("cell",{name:"Available",exact:true}).first()).toBeVisible();
  await page.goto("/admin?property="+property);
  await expect(page).toHaveURL(/\/account$/);
  const date=(days:number)=>new Date(Date.now()+86400000*days).toISOString().slice(0,10);
  await page.goto("/book?property="+property+"&arrival="+date(45)+"&departure="+date(46)+"&adults=2");
  await expect(page.getByRole("heading",{name:"Available for your dates"})).toBeVisible();
  await page.getByRole("checkbox",{name:new RegExp("Local bedroom "+unique)}).check();
  await page.getByRole("button",{name:"Review selection"}).click();
  await expect(page.getByRole("heading",{name:"Review your stay"})).toBeVisible();
  await expect(page.getByText("₹672",{exact:true})).toBeVisible();
  await page.getByLabel("Full name").fill("Local guest");
  await page.getByLabel("Email address").fill(guestEmail);
  await page.getByLabel("Pay now").selectOption("partial");
  await page.getByRole("checkbox",{name:"I accept the booking policies listed above."}).check();
  await page.getByRole("button",{name:"Hold stay and continue to payment"}).click();
  await expect(page).toHaveURL(/\/booking\/[a-f0-9-]+$/);
  await expect(page.getByText("held",{exact:true})).toBeVisible();
  const id=new URL(page.url()).pathname.split("/").at(-1);
  const record=await created(await admin.from("reservations").select("status,total_paise,due_now_paise").eq("id",id).single());
  expect(record).toEqual({status:"held",total_paise:67200,due_now_paise:16800});
  const advance=await created(await admin.rpc("start_payment",{p_booking:id,p_kind:"advance"}));
  const order="order_"+unique;
  const payment="pay_"+unique;
  const linked=await admin.from("payments").update({state:"open",gateway_order_id:order}).eq("id",advance.id);
  if (linked.error) throw linked.error;
  const contents=JSON.stringify({event:"payment.captured",payload:{payment:{entity:{id:payment,order_id:order,amount:16800,currency:"INR",status:"captured"}}}});
  const headers={"content-type":"application/json","x-razorpay-event-id":"evt_"+unique,
    "x-razorpay-signature":createHmac("sha256","local-e2e-only").update(contents).digest("hex")};
  expect((await page.request.post("/api/webhooks/razorpay",{data:contents,headers:{...headers,"x-razorpay-signature":"0".repeat(64)}})).status()).toBe(401);
  expect((await page.request.post("/api/webhooks/razorpay",{data:contents,headers})).status()).toBe(204);
  expect((await page.request.post("/api/webhooks/razorpay",{data:contents,headers})).status()).toBe(204);
  await page.reload();
  await expect(page.getByRole("heading",{name:"Your stay is confirmed"})).toBeVisible();
  const href=await page.getByRole("link",{name:/Download payment receipt/}).getAttribute("href");
  const receipt=await page.request.get(href!);
  expect(receipt.headers()["content-type"]).toBe("application/pdf");
  expect((await receipt.body()).subarray(0,4).toString()).toBe("%PDF");
  await page.goto("/account");
  await expect(page.getByRole("link",{name:"View reservation"})).toHaveAttribute("href","/booking/"+id);
});


test("registration sends a confirmation prompt and stores the pending local account",async({page})=>{
  const address="new-"+unique+"@example.com";
  await page.goto("/register");
  await page.getByLabel("Email address").fill(address);
  await page.getByLabel("Password",{exact:true}).fill(password);
  await page.getByRole("button",{name:"Create account",exact:true}).click();
  await expect(page.getByText("Check your email for the confirmation link.",{exact:true})).toBeVisible();
  const {data,error}=await admin.auth.admin.listUsers({perPage:100});
  expect(error).toBeNull();
  expect(data.users.some(user=>user.email===address)).toBe(true);
});
