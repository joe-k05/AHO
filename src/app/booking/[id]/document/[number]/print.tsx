"use client";
export function PrintDocument() {
  return <button className="button no-print" type="button" onClick={()=>window.print()}>Print or save PDF</button>;
}
