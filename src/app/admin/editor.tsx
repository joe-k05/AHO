"use client";
import {useActionState} from "react";
import type {ReactNode} from "react";
import {editAdmin} from "./actions";
import {actions,type Command,type Field} from "./registry";
import {Status} from "@/components/forms";

export function AdminForm({command,property,initial={},fixed={},children,hideTitle=false}:{command:Command;property:string;initial?:Record<string,unknown>;
  fixed?:Record<string,string>;children?:ReactNode;hideTitle?:boolean}) {
  const [state,action,pending]=useActionState(editAdmin,{message:""});
  const schema=actions[command];
  return <form action={action} className="form-stack panel">
    {!hideTitle && <strong>{schema.label}</strong>}
    <input type="hidden" name="command" value={command}/><input type="hidden" name="property" value={property}/>
    {Object.entries(fixed).map(([k,value])=><input type="hidden" key={k} name={k} value={value}/>)}
    {children}
    {schema.fields.map((f:Field)=>{
      const value=String(initial[f.name] ?? f.defaultValue ?? "");
      return <label className={f.type==="checkbox"?"check":undefined} key={f.name}>
      {f.type==="checkbox" ? <><input type="checkbox" name={f.name} defaultChecked={initial[f.name]===true}/>{f.label}</> : <>{f.label}
        {f.type==="select" ? <select name={f.name} defaultValue={value}>{f.options?.map(option=><option key={option}>{option}</option>)}</select> :
        f.type==="textarea" ? <textarea name={f.name} defaultValue={value} required={!f.optional}/> :
        <input type={f.type||"text"} name={f.name} defaultValue={value} required={!f.optional} step={f.type==="number"?"any":undefined}/>}</>}
      </label>;
    })}
    <button className="button small" disabled={pending}>Save</button><Status state={state}/>
  </form>;
}
