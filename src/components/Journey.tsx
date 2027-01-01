import { useState } from "react";
import { Building2, Banknote, Users, Landmark, FileText, ChevronDown, CalendarDays, AlertTriangle } from "lucide-react";
import type { Filing, FinancialYearView, StoryView, CompanyStory } from "../lib";
import { dateLabel, fy, money, moneyTone, recordDescription, refLabel, yearStatus } from "./presentation";
import type { DisplayUnit } from "./presentation";
import { SourceCard } from "./Shared";

const iconFor=(f:Filing)=>f.form==="Incorporation"?Building2:f.form==="Share allotment"?Banknote:f.form?.startsWith("Director")?Users:f.form?.startsWith("Loan")?Landmark:FileText;
function Event({record,unit,warning}:{record:Filing;unit:DisplayUnit;warning:boolean}) {
 const Icon=iconFor(record);
 return <details className="event-detail"><summary><span className="event-icon"><Icon size={16}/></span><div className="event-main"><div className="event-title">{record.form??"Source filing"} {warning&&<span className="warning-text" title="Potential loan chronology concern"><AlertTriangle size={14}/></span>}</div><p>{recordDescription(record,unit)}</p><span className="event-meta">{dateLabel(record.date)} · {refLabel(record.ref)}</span></div><ChevronDown className="expander" size={16}/></summary><div className="event-expanded"><SourceCard record={record} unit={unit}/></div></details>;
}
function Year({row,unit,onInspect,loanRefs,filter}:{row:FinancialYearView;unit:DisplayUnit;onInspect:(index:number)=>void;loanRefs:Set<number>;filter:string}) {
 const [limit,setLimit]=useState(8);
 const events=[...row.corporateEvents,...row.annualReturns].filter(r=>eventMatches(r,filter)).sort((a,b)=>(a.date??"9999").localeCompare(b.date??"9999")||a.ref.index-b.ref.index);
 return <article className="year-row"><div className="year-marker"><span className="timeline-dot"/><strong>{fy(row.financialYear)}</strong><span>Financial year</span></div><div className="year-content">
   {(filter==="All events"||filter==="Financial statements")&&<div className="year-financial"><div className="year-financial-title"><h3>{row.selected?"Annual performance":row.versions.length?"Accounts unresolved":"Accounts unavailable"}</h3><span className={"pill "+(row.scenario||row.revenue.caution?.includes("unusual")?"warn":row.selected?.revised?"blue":"neutral")}>{yearStatus(row)}</span></div>
   {row.selected?<><div className="year-values"><span><small>Revenue</small><strong>{money(row.revenue.value,unit)}</strong></span><span><small>{row.profit.value!==null&&row.profit.value<0?"Loss":"Profit"}</small><strong className={moneyTone(row.profit.value)}>{money(row.profit.value,unit)}</strong></span></div><div className="year-sources">{row.versions.slice(0,limit).map(v=><button key={v.ref.index} className="ref-button" onClick={()=>onInspect(v.ref.index)}><FileText size={12}/>{refLabel(v.ref)} {v.status==="superseded"?"· original":v.status==="duplicate"?"· duplicate":v.revised?"· revised":""}</button>)}{row.versions.length>limit&&<button className="text-button" onClick={()=>setLimit(l=>l+20)}>Show more versions</button>}</div></>:<p className="muted small">No usable financial statement in the supplied records. Amounts are not estimated.</p>}
   </div>}
   {events.slice(0,limit).map(e=><Event key={e.ref.index} record={e} unit={unit} warning={loanRefs.has(e.ref.index)}/>)}
   {events.length>limit&&<button className="text-button event-more" onClick={()=>setLimit(l=>l+20)}>Show {Math.min(20,events.length-limit)} more events ({events.length} total)</button>}
 </div></article>;
}
const eventMatches=(r:Filing,filter:string)=>filter==="All events"||(filter==="Leadership"&&r.form?.startsWith("Director"))||(filter==="Funding"&&r.form==="Share allotment")||(filter==="Loans"&&r.form?.startsWith("Loan"))||(filter==="Incorporation"&&r.form==="Incorporation")||(filter==="Annual returns"&&r.form==="Annual return");
export function Journey({story,view,unit,onInspect}:{story:CompanyStory;view:StoryView;unit:DisplayUnit;onInspect:(index:number)=>void}) {
 const [limit,setLimit]=useState(10);const [reverse,setReverse]=useState(false);const [filter,setFilter]=useState("All events");
 const filtered=view.years.filter(r=>filter==="All events"||filter==="Financial statements"||[...r.corporateEvents,...r.annualReturns].some(e=>eventMatches(e,filter)));const years=reverse?[...filtered].reverse():filtered;
 const loans=new Set(story.issues.filter(i=>i.code==="POSSIBLE_LOAN_CHRONOLOGY").flatMap(i=>i.refs.map(r=>r.index)));
 const undated=story.records.filter(r=>r.status==="included"&&!r.groupYear);
 return <section id="journey" className="section-panel" aria-labelledby="journey-heading"><div className="section-heading"><div><h2 id="journey-heading">Company journey</h2><p>Corporate events grouped by filing-date financial year; accounts by reporting year.</p></div><button className="button secondary compact" onClick={()=>{setReverse(r=>!r);setLimit(10);}}><CalendarDays size={15}/>{reverse?"Newest first":"Oldest first"}</button></div>
 <div className="journey-filter"><label htmlFor="journey-type">Show milestones</label><select id="journey-type" value={filter} onChange={e=>{setFilter(e.target.value);setLimit(10);}}>{["All events","Financial statements","Incorporation","Funding","Leadership","Loans","Annual returns"].map(t=><option key={t}>{t}</option>)}</select></div>
 {years.length?<div className="timeline">{years.slice(0,limit).map(row=><Year key={row.financialYear} row={row} unit={unit} onInspect={onInspect} loanRefs={loans} filter={filter}/>)}{years.length>limit&&<button className="button secondary" onClick={()=>setLimit(l=>l+10)}>Show more years ({years.length-limit} remaining)</button>}</div>:<div className="empty-state"><CalendarDays size={28}/><h3>No matching dated milestones</h3><p>Inspect supplied records below.</p></div>}
 {undated.length>0&&<p className="small muted">{undated.length.toLocaleString("en-IN")} included records lack a usable date or reporting period and remain available in the filing explorer.</p>}
 </section>;
}
