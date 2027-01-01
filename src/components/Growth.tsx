import { AlertTriangle, ArrowUpRight, ChevronRight } from "lucide-react";
import type { CompanyStory, FinancialYearView, StoryView } from "../lib";
import type { DisplayUnit } from "./presentation";
import { fy, money, moneyTone, percent, unavailableReason } from "./presentation";
import { growthAffected, growthComparisons } from "./storytelling";
import { Dialog, RefList } from "./Shared";

export function Growth({row,onReview}:{row:FinancialYearView|null;onReview:(year:string)=>void}){
 const metric=row?.revenueGrowth;
 if(!row||!metric||metric.value===null)return <span className="muted small">Year-on-year change unavailable</span>;
 if(growthAffected(row))return <button className="growth-warning" data-testid="growth-warning" onClick={()=>onReview(row.financialYear)}><AlertTriangle size={15}/><span>Growth affected by a flagged filing<span className="growth-link">View calculation <ChevronRight size={13}/></span></span></button>;
 return <button className={"text-button growth-normal "+moneyTone(metric.value)} onClick={()=>onReview(row.financialYear)}><ArrowUpRight size={14} className={metric.value<0?"rotate-down":""}/>{percent(metric,true)} YoY{metric.caution?" · review":""}</button>;
}

export function GrowthDialog({story,view,year,unit,onClose,onInspect}:{story:CompanyStory;view:StoryView;year:string;unit:DisplayUnit;onClose:()=>void;onInspect:(index:number)=>void}){
 const options=growthComparisons(story,view,year);
 return <Dialog title={"Revenue growth · FY "+fy(year)} description="Compare the same periods using reported values and any available unverified unit assumption." wide onClose={onClose}>
  <div className="growth-explainer"><AlertTriangle size={19}/><p>{options.some(o=>growthAffected(o.current))?"A flagged filing affects this comparison. The calculated percentage is not reliable evidence of underlying business growth. ":""}Growth = (current-year revenue ÷ prior-year revenue − 1) × 100. An unavailable or non-positive comparison base is never estimated.</p></div>
  <div className="growth-options">{options.map(o=><article className={"growth-option "+(o.id?"hypothesis":"")} key={o.id}><div className="growth-option-heading"><h3>{o.label}</h3>{o.active&&<span className="pill blue">Current view</span>}{o.id&&<span className="pill warn">Unverified assumption</span>}</div><dl className="growth-data"><div><dt>FY {o.previous?fy(o.previous.financialYear):"prior year"}</dt><dd>{money(o.previous?.revenue.value??null,unit)}</dd></div><div><dt>FY {fy(o.current.financialYear)}</dt><dd>{money(o.current.revenue.value,unit)}</dd></div><div><dt>Calculated YoY</dt><dd>{percent(o.current.revenueGrowth,true)}</dd></div></dl><p>{o.current.revenueGrowth.value===null?unavailableReason(o.current.revenueGrowth):o.current.revenueGrowth.caution??"Calculated from comparable consecutive accounts."}</p><RefList refs={o.current.revenueGrowth.refs} onInspect={onInspect}/></article>)}</div>
  <p className="muted small">The hypothetical interpretation is not a correction. The original filing and declared denomination are unchanged.</p>
 </Dialog>;
}
