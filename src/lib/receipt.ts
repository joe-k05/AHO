import {PDFDocument,StandardFonts,rgb} from "pdf-lib";

type Receipt={number:number;issued_at:string;snapshot:{
  business?:string;address?:string;gstin?:string;reservation:string;guest:string;stay:string;kind:string;payment:string;currency:string;amount:number;total:number;
}};
const amount=(paise:number)=>"INR "+(paise/100).toLocaleString("en-IN",{minimumFractionDigits:2,maximumFractionDigits:2});
const clean=(text:string)=>text.normalize("NFKD").replace(/[\u0300-\u036f]/g,"").replace(/[^\x20-\x7e]/g," ").replace(/\s+/g," ").trim();

export async function receiptPdf(record:Receipt) {
  const source=record.snapshot;
  const document=await PDFDocument.create();
  document.setTitle("AHO Havens payment receipt "+record.number);
  const page=document.addPage([595.28,841.89]);
  const serif=await document.embedFont(StandardFonts.TimesRoman);
  const sans=await document.embedFont(StandardFonts.Helvetica);
  const bold=await document.embedFont(StandardFonts.HelveticaBold);
  const forest=rgb(.141,.239,.188),muted=rgb(.27,.29,.24);
  page.drawRectangle({x:0,y:690,width:595.28,height:151.89,color:forest});
  page.drawText("AHO HAVENS",{x:50,y:774,size:12,font:bold,color:rgb(.96,.89,.75)});
  page.drawText("Payment receipt",{x:50,y:716,size:38,font:serif,color:rgb(1,.98,.92)});
  let y=645;
  const write=(value:string,size=12,font=sans)=>{
    const safe=clean(value);
    let line="";
    for (const word of safe.match(/.{1,57}(?:\s+|$)|.{1,57}/g)||[]) {
      if (font.widthOfTextAtSize(line+word,size)>495) {
        page.drawText(line,{x:50,y,size,font,color:muted}); y-=19; line="";
      }
      line+=word;
    }
    if (line) {page.drawText(line,{x:50,y,size,font,color:muted});y-=19;}
  };
  write("RECEIPT "+record.number+"  /  "+new Intl.DateTimeFormat("en-IN",{dateStyle:"long",timeZone:"Asia/Kolkata"}).format(new Date(record.issued_at)),11,bold);
  if(source.business) write(source.business,16,serif);
  if(source.address) write(source.address.slice(0,500));
  if(source.gstin) write("GSTIN "+source.gstin);
  y-=15;
  write("Guest  "+(clean(source.guest)||"See reservation details"));
  write("Booking reference  "+source.reservation);
  write("Stay  "+source.stay.replace("[","").replace(")","").replace(","," to "));
  write("Gateway reference  "+source.payment);
  write("Payment type  "+(source.kind==="advance"?"Booking payment":"Balance payment"));
  y-=10;
  page.drawLine({start:{x:50,y},end:{x:545,y},thickness:1,color:rgb(.73,.66,.52)});
  y-=34;
  write("Payment received   "+amount(source.amount),26,serif);
  y-=7;
  write("Total reservation value   "+amount(source.total));
  page.drawText("Payment acknowledgment only. For an approved tax invoice, contact the property.",{x:50,y:64,size:10,font:sans,color:muted});
  return document.save();
}
