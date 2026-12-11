import type {ReactNode} from "react";
export function Page({children}:{children:ReactNode}) {
  return <main className="shell page-body" id="main"><h1>Management portal</h1>{children}</main>;
}
export function Empty({children}:{children:ReactNode}) {return <div className="empty">{children}</div>;}
