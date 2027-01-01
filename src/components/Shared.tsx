import { useLayoutEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { X, ChevronRight, FileText } from "lucide-react";
import type { Filing, SourceRef } from "../lib";
import { refLabel, uniqueRefs, statusLabel, dateLabel, rawValue, rawObject, money, recordDescription } from "./presentation";
import type { DisplayUnit } from "./presentation";

export function Dialog({ title, description, onClose, children, wide=false }: {title:string;description?:string;onClose:()=>void;children:ReactNode;wide?:boolean}) {
  const ref=useRef<HTMLDialogElement>(null);
  const trigger=useRef<HTMLElement|null>(null);
  useLayoutEffect(()=>{
    const el=ref.current;
    trigger.current=document.activeElement instanceof HTMLElement?document.activeElement:null;
    el?.showModal();
    return()=>{el?.close();const prior=trigger.current;requestAnimationFrame(()=>{if(prior?.isConnected&&!document.querySelector("dialog[open]"))prior.focus({preventScroll:true});});};
  },[]);
  function dismiss(){ref.current?.close();if(trigger.current?.isConnected)trigger.current.focus({preventScroll:true});onClose();}
  return <dialog ref={ref} className={"dialog "+(wide?"wide":"")} aria-labelledby="dialog-title" onCancel={e=>{e.preventDefault();dismiss();}} onClick={e=>{if(e.target===e.currentTarget)dismiss();}}>
    <div className="dialog-body"><div className="dialog-header"><div><h2 id="dialog-title">{title}</h2>{description&&<p>{description}</p>}</div><button className="icon-button" aria-label="Close dialog" onClick={dismiss}><X size={21}/></button></div>{children}</div>
  </dialog>;
}

export function RefList({refs,onInspect}: {refs:readonly SourceRef[];onInspect:(index:number)=>void}) {
  const [limit,setLimit]=useState(6); const items=uniqueRefs(refs);
  return items.length ? <div className="ref-list">{items.slice(0,limit).map(r=><button type="button" key={r.index} className="ref-button" onClick={()=>onInspect(r.index)} title={"Inspect source record "+(r.index+1)}><FileText size={12}/>{refLabel(r)} <span className="ref-index">#{r.index+1}</span></button>)}{items.length>limit&&<button className="text-button" onClick={()=>setLimit(l=>l+12)}>Show {Math.min(12,items.length-limit)} more of {items.length}</button>}</div>:<span className="muted small">No individual filing available</span>;
}

export function SourceCard({record,unit}:{record:Filing;unit:DisplayUnit}) {
 const raw=rawObject(record);
 return <div className="source-card">
   <div className="source-heading"><span className="pill neutral">{statusLabel[record.status]}</span><span className="muted small">Source record #{record.ref.index+1}</span></div>
   <h3>{record.form??"Unrecognized filing"} · {refLabel(record.ref)}</h3>
   <p>{recordDescription(record,unit)}</p>
   <dl className="source-grid"><div><dt>Filed (normalized)</dt><dd>{dateLabel(record.date)}</dd></div><div><dt>Original filed value</dt><dd>{rawValue(raw.filed)}</dd></div><div><dt>Reported FY</dt><dd>{rawValue(raw.financial_year)}</dd></div><div><dt>Declared unit</dt><dd>{rawValue(raw.unit)}</dd></div>
    {record.form==="Accounts"&&<><div><dt>Original revenue</dt><dd>{rawValue(raw.revenue)} {rawValue(raw.unit)}</dd></div><div><dt>Original profit</dt><dd>{rawValue(raw.profit)} {rawValue(raw.unit)}</dd></div><div><dt>Normalized revenue (declared unit)</dt><dd>{money(record.revenue.value,unit)}</dd></div><div><dt>Normalized profit (declared unit)</dt><dd>{money(record.profit.value,unit)}</dd></div></>}
   </dl>
   <details className="raw-details"><summary><ChevronRight size={15}/> Original JSON record</summary><pre>{JSON.stringify(record.original,null,2)}</pre></details>
 </div>;
}
