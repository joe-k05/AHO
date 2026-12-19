import {z} from "zod";
import {safeImage} from "@/lib/photographs";

const owner=["owner"];
const management=["owner","manager"];
const operations=["owner","manager","front_desk"];
const finance=["owner","manager","accountant"];
const content=["owner","manager","marketing"];
const taskRoles=["owner","manager","housekeeping","maintenance"];
const events=["owner","manager","events"];
const kitchen=["owner","manager","kitchen"];
type Field={name:string;label:string;type?:"text"|"number"|"date"|"textarea"|"checkbox"|"email"|"select";options?:string[];optional?:boolean;defaultValue?:string};
type Screen={title:string;roles:string[];description:string};
export const screens:Record<string,Screen>={
  setup:{title:"Property setup",roles:management,description:"Configure publication, contact details, payment terms and verification."},
  accommodation:{title:"Accommodation",roles:management,description:"Configure houses and assign bedrooms to their actual parent houses."},
  content:{title:"Website content",roles:content,description:"Edit published pages, policies and translations. Drafts stay private."},
  reservations:{title:"Reservations",roles:operations,description:"Manage stays and reserve canonical inventory for staff, events or maintenance."},
  rates:{title:"Nightly rates",roles:management,description:"Higher priority wins, followed by unit specificity. Base rates apply when no rule matches."},
  payments:{title:"Payments and exceptions",roles:finance,description:"Review captured payments and unsettled or exceptional transactions."},
  enquiries:{title:"Enquiries and event quotes",roles:events,description:"Review messages and record itemised event quotation revisions."},
  tasks:{title:"Housekeeping and maintenance",roles:taskRoles,description:"Record and assign operational work and track readiness separately from bookings."},
  stock:{title:"Stock inventory",roles:management,description:"Track stock and record every receipt, adjustment or deduction."},
  expenses:{title:"Expenses",roles:finance,description:"Record expenses and resolve the approval queue."},
  services:{title:"Guest requests",roles:operations,description:"Review check-in, housekeeping, assistance, cancellations and privacy requests."},
  food:{title:"Menu and food orders",roles:kitchen,description:"Publish confirmed menu items and process requests from guests with active stays."},
  reviews:{title:"Verified reviews",roles:content,description:"Moderate reviews from completed stays."},
  coupons:{title:"Coupons",roles:content,description:"Set coupon amount, date range and redemption limits."},
  qr:{title:"Guest QR codes",roles:management,description:"Create printable guest information links and revoke outdated codes."},
  ota:{title:"Channel imports",roles:owner,description:"Configure authorised channel mappings and inspect incoming reservation conflicts."},
  loyalty:{title:"Loyalty and referrals",roles:owner,description:"Configure points and referral eligibility. Points are awarded for eligible completed and fully paid stays."},
  staff:{title:"Staff access",roles:owner,description:"Assign an existing verified Supabase Auth user to a role at this property."},
  audit:{title:"Audit history",roles:["owner","manager","auditor","accountant"],description:"Review reservation transitions and recorded property changes."}
};

const id=z.uuid(), text=z.string().trim().min(1).max(150), paragraph=z.string().trim().max(12000),
  slug=z.string().min(1).max(100).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/), bool=z.preprocess(v=>v==="on",z.boolean()),
  date=z.iso.date(), paise=z.coerce.number().int().positive().max(1000000000),
  count=z.coerce.number().int().min(1).max(100), nonnegative=z.coerce.number().int().min(0).max(1000000000),
  image=z.string().max(2000).refine(value=>safeImage(value)!==null,"Use a listed property photograph or an Property photograph path or HTTPS URL.");
const optional=<T extends z.ZodType>(schema:T)=>z.preprocess(v=>v==="" || v===undefined ? null:v,schema.nullable());
const field=(name:string,label:string,type:Field["type"]="text",optional=false):Field=>({name,label,type,optional});
const choice=(name:string,label:string,options:string[]):Field=>({name,label,type:"select",options});

export const staffRoles=["manager","front_desk","accountant","housekeeping","maintenance","kitchen","events","marketing","auditor"] as const;
const cmsLocales=["en","kn","hi"] as const;
export const actions={
  property:{
    roles:management,label:"Property profile",schema:z.object({
      name:text,locality:optional(text),description:optional(paragraph),contact_email:optional(z.email()),contact_phone:optional(text),
      whatsapp:optional(z.string().regex(/^[1-9][0-9]{7,14}$/)),latitude:optional(z.coerce.number().min(-90).max(90)),
      longitude:optional(z.coerce.number().min(-180).max(180)),legal_name:optional(text),legal_address:optional(paragraph),gstin:optional(text),
      hold_minutes:z.coerce.number().int().min(5).max(60),advance_bps:optional(z.coerce.number().int().min(100).max(9999)),
      gst_bps:optional(z.coerce.number().int().min(0).max(10000)),published:bool
    }).refine(value=>(value.latitude===null)===(value.longitude===null),"Provide both latitude and longitude."),
    fields:[field("name","Property name"),field("locality","Locality","text",true),field("description","Description","textarea",true),
      field("contact_email","Contact email","email",true),field("contact_phone","Contact phone","text",true),field("whatsapp","WhatsApp number with country code","text",true),
      field("latitude","Latitude","number",true),field("longitude","Longitude","number",true),field("legal_name","Legal business name","text",true),
      field("legal_address","Legal address","textarea",true),field("gstin","GSTIN","text",true),field("hold_minutes","Hold duration in minutes","number"),
      field("advance_bps","Advance in basis points (2500 = 25%)","number",true),field("gst_bps","Approved tax in basis points","number",true),
      field("published","Publish property website listings","checkbox")]
  },
  property_new:{roles:owner,label:"Add a property",schema:z.object({name:text,slug}),
    fields:[field("name","Property name"),field("slug","URL slug")]},
  brand:{roles:owner,label:"Brand settings",schema:z.object({tagline:text,logo_url:optional(image),
    forest:z.string().regex(/^#[a-fA-F0-9]{6}$/),ivory:z.string().regex(/^#[a-fA-F0-9]{6}$/)}),
    fields:[field("tagline","Tagline"),field("logo_url","HTTPS logo URL","text",true),field("forest","Forest colour"),field("ivory","Ivory colour")]},
  launch:{roles:owner,label:"Reservation activation",schema:z.object({count:z.coerce.number().int().min(0).max(1000),enabled:bool,approved:bool}),
    fields:[field("count","Confirmed bedroom count","number"),field("enabled","Enable reservations","checkbox"),
      field("approved","I verified the actual inventory, approved business and booking policies, and completed readiness and payment tests.","checkbox")]},
  house:{roles:management,label:"House",schema:z.object({id:optional(id),internal_name:text,name:optional(text),slug,description:optional(paragraph),
    rules:optional(paragraph),image_url:optional(image),bathroom_count:optional(z.coerce.number().int().min(0).max(100)),capacity:optional(count),rate_paise:optional(paise),
    published:bool,whole_booking:bool,room_booking:bool,out_of_service:bool}),
    fields:[field("internal_name","Internal identifier"),field("name","Public name","text",true),field("slug","URL slug"),
      field("description","Description","textarea",true),field("rules","House rules","textarea",true),field("bathroom_count","Number of bathrooms","number",true),field("image_url","Property photograph path or HTTPS URL","text",true),
      field("capacity","Guest capacity","number",true),field("rate_paise","Base rate in paise","number",true),field("published","Publish this house","checkbox"),
      field("whole_booking","Enable full-house booking","checkbox"),field("room_booking","Enable bedroom booking","checkbox"),field("out_of_service","Out of service","checkbox")]},
  bedroom:{roles:management,label:"Bedroom",schema:z.object({id:optional(id),house_id:id,internal_name:text,name:optional(text),slug,
    description:optional(paragraph),bed_setup:optional(text),bathroom_details:optional(z.string().trim().max(500)),image_url:optional(image),capacity:optional(count),rate_paise:optional(paise),published:bool,out_of_service:bool}),
    fields:[field("internal_name","Internal identifier"),field("name","Public name","text",true),field("slug","URL slug"),field("description","Description","textarea",true),
    field("bed_setup","Bed configuration","text",true),field("bathroom_details","Bathroom information","text",true),field("image_url","Property photograph path or HTTPS URL","text",true),field("capacity","Guest capacity","number",true),
    field("rate_paise","Base rate in paise","number",true),field("published","Publish this bedroom","checkbox"),field("out_of_service","Out of service","checkbox")]},
  cms:{roles:content,label:"Page",schema:z.object({slug,locale:z.enum(cmsLocales),title:text,body:z.string().trim().min(1).max(12000),image_url:optional(image),published:bool}),
    fields:[field("slug","Page slug"),choice("locale","Language",[...cmsLocales]),field("title","Page title"),field("body","Content","textarea"),
      field("image_url","Property photograph path or HTTPS URL","text",true),field("published","Publish this revision","checkbox")]},
  rate:{roles:management,label:"Nightly rate rule",schema:z.object({label:text,unit:z.string().max(50),from:date,to:date,
    priority:z.coerce.number().int().min(0).max(10000),nightly_paise:paise,weekdays:z.string().regex(/^[1-7](,[1-7])*$/)}),
    fields:[field("label","Rule name"),field("from","First date","date"),field("to","End date (exclusive)","date"),field("priority","Priority","number"),
      field("nightly_paise","Nightly rate in paise","number"),{...field("weekdays","Days of week (1 = Monday, 7 = Sunday)"),defaultValue:"1,2,3,4,5,6,7"}]},
  block:{roles:operations,label:"Allocate inventory",schema:z.object({unit:z.string().max(50),from:date,to:date,source:z.enum(["staff","walk_in","maintenance","event"]),name:text}),
    fields:[field("from","Arrival / start","date"),field("to","Departure / end","date"),choice("source","Reason",["staff","walk_in","maintenance","event"]),field("name","Guest name or block reference")]},
  reservation:{roles:operations,label:"Change reservation status",schema:z.object({id,state:z.enum(["checked_in","checked_out","cancelled","no_show"])}),
    fields:[choice("state","New status",["checked_in","checked_out","cancelled","no_show"])]},
  enquiry:{roles:events,label:"Change enquiry status",schema:z.object({id,state:z.enum(["new","reviewing","closed"])}),fields:[choice("state","Enquiry status",["new","reviewing","closed"])]},
  enquiry_reply:{roles:events,label:"Reply in guest account",schema:z.object({id,body:z.string().trim().min(1).max(3000)}),
    fields:[field("body","Reply to guest","textarea")]},
  quote:{roles:events,label:"Record quote revision",schema:z.object({id,items:z.string().min(3).max(4000)}),
    fields:[field("items","One item per line, as description | amount in paise","textarea")]},
  task:{roles:taskRoles,label:"Create task",schema:z.object({kind:z.enum(["maintenance","housekeeping"]),title:text,details:optional(paragraph),
    priority:z.enum(["normal","urgent"]),due_on:optional(date),bedroom_id:optional(id),assigned_to:optional(id)}),
    fields:[choice("kind","Task type",["housekeeping","maintenance"]),field("title","Task"),field("details","Notes","textarea",true),
      choice("priority","Priority",["normal","urgent"]),field("due_on","Due date","date",true)]},
  task_status:{roles:taskRoles,label:"Update task",schema:z.object({id,state:z.enum(["open","in_progress","inspection","complete"])}),
    fields:[choice("state","Task status",["open","in_progress","inspection","complete"])]},
  stock:{roles:management,label:"New stock item",schema:z.object({sku:text,name:text,unit:text,reorder_level:z.coerce.number().min(0).max(100000000)}),
    fields:[field("sku","Item code"),field("name","Item name"),field("unit","Unit of measure"),field("reorder_level","Reorder level","number")]},
  movement:{roles:management,label:"Record stock movement",schema:z.object({id,operation:id,delta:z.coerce.number().min(-100000000).max(100000000).refine(n=>n!==0),reason:text}),
    fields:[field("delta","Quantity change","number"),field("reason","Reason")]},
  expense:{roles:finance,label:"Record expense",schema:z.object({incurred_on:date,category:text,supplier:optional(text),amount_paise:paise,tax_paise:nonnegative,notes:optional(paragraph)}),
    fields:[field("incurred_on","Expense date","date"),field("category","Category"),field("supplier","Supplier","text",true),
      field("amount_paise","Gross amount in paise","number"),{...field("tax_paise","Included tax in paise","number"),defaultValue:"0"},field("notes","Notes","textarea",true)]},
  expense_status:{roles:finance,label:"Review expense",schema:z.object({id,status:z.enum(["approved","rejected"])}),
    fields:[choice("status","Decision",["approved","rejected"])]},
  request:{roles:operations,label:"Update request",schema:z.object({id,state:z.enum(["in_progress","resolved","declined"])}),
    fields:[choice("state","Request status",["in_progress","resolved","declined"])]},
  menu:{roles:kitchen,label:"Menu item",schema:z.object({id:optional(id),category:text,name:text,details:optional(paragraph),allergens:optional(text),rate_paise:paise,available:bool}),
    fields:[field("category","Category"),field("name","Item name"),field("details","Description","textarea",true),field("allergens","Verified allergen information","text",true),
      field("rate_paise","Price in paise","number"),field("available","Available for service requests","checkbox")]},
  order:{roles:kitchen,label:"Update food order",schema:z.object({id,state:z.enum(["accepted","preparing","ready","delivering","delivered","declined"])}),
    fields:[choice("state","Order status",["accepted","preparing","ready","delivering","delivered","declined"])]},
  review:{roles:content,label:"Moderate review",schema:z.object({id,moderation:z.enum(["pending","published","rejected"]),owner_response:optional(paragraph)}),
    fields:[choice("moderation","Moderation status",["pending","published","rejected"]),field("owner_response","Public response","textarea",true)]},
  staff:{roles:owner,label:"Assign staff member",schema:z.object({user_id:id,role:z.enum(staffRoles),active:bool}),
    fields:[field("user_id","Verified Auth user UUID"),choice("role","Staff role",[...staffRoles]),field("active","Active assignment","checkbox")]},
  coupon:{roles:content,label:"Coupon",schema:z.object({id:optional(id),code:z.string().trim().toUpperCase().regex(/^[A-Z0-9][A-Z0-9-]{1,29}$/),
    amount:paise,kind:z.enum(["fixed","percent"]),from:date,to:date,minimum_subtotal:nonnegative,minimum_nights:count,
    max_uses:optional(count),per_guest_limit:optional(count),active:bool}),
    fields:[field("code","Coupon code"),choice("kind","Discount type",["fixed","percent"]),field("amount","Paise for fixed, or basis points for percent","number"),
      field("from","Eligible arrival starts","date"),field("to","End date (exclusive)","date"),{...field("minimum_subtotal","Minimum subtotal in paise","number"),defaultValue:"0"},
      {...field("minimum_nights","Minimum nights","number"),defaultValue:"1"},field("max_uses","Total limit","number",true),
      field("per_guest_limit","Limit per guest email","number",true),field("active","Allow redemption","checkbox")]},
  qr:{roles:management,label:"Create guest QR code",schema:z.object({unit:z.string().max(50),location_name:text}),
    fields:[field("location_name","Public location name")]},
  qr_revoke:{roles:management,label:"Revoke guest QR code",schema:z.object({id,confirm:bool}),
    fields:[field("confirm","Revoke this printed link","checkbox")]},
  ota_channel:{roles:owner,label:"Channel",schema:z.object({id:optional(id),name:text,active:bool}),
    fields:[field("name","Authorised provider name"),field("active","Accept signed imports","checkbox")]},
  ota_mapping:{roles:owner,label:"Channel room mapping",schema:z.object({id,external_room:text,unit:z.string().min(1).max(50)}),
    fields:[field("external_room","External room or rate-plan identifier")]},
  loyalty:{roles:owner,label:"Loyalty programme",schema:z.object({active:bool,earn_bps:z.coerce.number().int().min(1).max(10000),
    referral_points:nonnegative,reward_points:paise,reward_paise:paise,minimum_referral_paise:nonnegative,reward_days:z.coerce.number().int().min(1).max(365)}),
    fields:[field("earn_bps","Earning rate (10000 = one point per INR)","number"),field("referral_points","Referrer reward points","number"),
      field("minimum_referral_paise","Minimum referral stay value in paise","number"),field("reward_points","Points required per redemption","number"),
      field("reward_paise","Booking reward in paise","number"),field("reward_days","Reward validity in days","number"),field("active","Enable programme","checkbox")]},
  amenity:{roles:management,label:"New amenity",schema:z.object({name:text,category:optional(text),description:optional(paragraph),image_url:optional(image)}),
    fields:[field("name","Amenity name"),field("category","Category","text",true),field("description","Description","textarea",true),field("image_url","Property photograph path or HTTPS URL","text",true)]},
  amenity_scope:{roles:management,label:"Assign an amenity to accommodation",schema:z.object({amenity_id:id,
    unit:z.string().regex(/^(house|bedroom):[a-f0-9-]{36}$/i),available:bool,chargeable:bool}),
    fields:[field("available","Publish as available","checkbox"),field("chargeable","Chargeable","checkbox")]},
  amenity_visibility:{roles:management,label:"Configure amenity",schema:z.object({id,amenity_id:id,name:text,available:bool,chargeable:bool,
    reservation_required:bool,operating_hours:optional(text),restrictions:optional(paragraph),description:optional(paragraph),category:optional(text),image_url:optional(image)}),
    fields:[field("name","Name"),field("category","Category","text",true),field("description","Description","textarea",true),field("image_url","Property photograph path or HTTPS URL","text",true),
      field("available","Available","checkbox"),field("chargeable","Chargeable","checkbox"),field("reservation_required","Reservation required","checkbox"),
      field("operating_hours","Operating hours","text",true),field("restrictions","Usage restrictions","textarea",true)]}
} satisfies Record<string,{roles:string[];label:string;schema:z.ZodType;fields:Field[]}>;
export type Command=keyof typeof actions;
export type {Field};
