import type { CompanyStory, FinancialYearView, StoryView } from "../lib";
import { deriveView } from "../lib";
import { dateLabel, fy, issueState, money, qty } from "./presentation";
import type { DisplayUnit } from "./presentation";

const byDate = <T extends {date:string|null;ref:{index:number}}>(a:T,b:T) =>
 (a.date??"").localeCompare(b.date??"") || a.ref.index-b.ref.index;

export function companyMilestones(story:CompanyStory) {
 const included=story.records.filter(r=>r.status==="included");
 const incorporations=included.filter(r=>r.form==="Incorporation"&&r.date);
 const funding=included.filter(r=>r.form==="Share allotment"&&r.eventAmount.value!==null&&r.eventAmount.value>=0).sort(byDate);
 const leadership=included.filter(r=>r.form==="Director joined"||r.form==="Director left").sort(byDate);
 return {incorporation:incorporations.length===1?incorporations[0]:undefined, funding, leadership};
}

/** Presentation only: percentages and monetary values are always supplied by deriveView. */
export function growthAffected(row:FinancialYearView|null|undefined):boolean {
 return !!row && (row.revenue.value!==null && row.revenue.value<0 || /unusual revenue|assumed unit/i.test(row.revenueGrowth.caution??""));
}

export function growthComparisons(story:CompanyStory, view:StoryView, year:string) {
 const asFiled=deriveView(story);
 const period=asFiled.years.find(y=>y.financialYear===year);
 if(!period)return [];
 const alternatives=story.scenarios.filter(s=>s.financialYear===year || s.financialYear===asFiled.years.find(y=>y.startYear===period.startYear-1)?.financialYear);
 const options=[{id:"",label:"As filed",view:asFiled},...alternatives.map(s=>({id:s.id,label:`If FY ${fy(s.financialYear)} was in ${s.assumedUnit}`,view:deriveView(story,[s.id])}))];
 return options.map(o=>({
  id:o.id,label:o.label,active:o.id?view.appliedScenarioIds.includes(o.id):!view.appliedScenarioIds.some(id=>alternatives.some(a=>a.id===id)),
  current:o.view.years.find(y=>y.financialYear===year)!,
  previous:o.view.years.find(y=>y.startYear===period.startYear-1)
 }));
}

export function executiveStory(story:CompanyStory,view:StoryView,unit:DisplayUnit):string {
 if(!story.records.length)return "No filings were provided. Financial performance and company milestones cannot be established from this dataset.";
 const {incorporation,funding,leadership}=companyMilestones(story);
 const sentences:string[]=[];
 if(incorporation)sentences.push(`Incorporation recorded in ${incorporation.date!.slice(0,4)}${incorporation.eventAmount.value!==null&&incorporation.eventAmount.value>=0?" with stated capital of "+money(incorporation.eventAmount.value,unit):""}.`);
 const raise=funding.at(-1);
 if(raise)sentences.push(`A ${raise.date?raise.date.slice(0,4)+" ":""}share allotment reported ${money(raise.eventAmount.value,unit)} raised${funding.length>1?" (latest recorded allotment)":""}.`);
 const joined=leadership.findLast(e=>e.form==="Director joined"),left=leadership.findLast(e=>e.form==="Director left");
 if(joined&&left&&joined.date&&left.date&&joined.date===left.date)sentences.push(`In ${joined.date.slice(0,4)}, records show ${left.name??"a director"} left and ${joined.name??"a director"} joined.`);
 else if(leadership.length){const event=leadership.at(-1)!;sentences.push(`${event.name??"A director"} ${event.form==="Director joined"?"joined":"left"}${event.date?" in "+event.date.slice(0,4):""}${leadership.length>1?`; ${qty(leadership.length)} leadership filings recorded`:""}.`);}
 const lastLoss=view.years.findLast(y=>y.profit.value!==null&&y.profit.value<0);
 const recovery=lastLoss&&view.years.find(y=>y.startYear>lastLoss.startYear&&y.profit.value!==null&&y.profit.value>0&&y.selected?.scope===lastLoss.selected?.scope);
 if(lastLoss)sentences.push(`A ${money(Math.abs(lastLoss.profit.value!),unit)} loss was reported in FY ${fy(lastLoss.financialYear)}${recovery?", with profit reported again in FY "+fy(recovery.financialYear):""}.`);
 const last=view.latestReported;
 if(last){
  const figures=[last.revenue.value!==null?money(last.revenue.value,unit)+" revenue":"",last.profit.value!==null?money(Math.abs(last.profit.value),unit)+(last.profit.value<0?" loss":" profit"):""].filter(Boolean);
  sentences.push(`FY ${fy(last.financialYear)} ${last.scenario?"under the unverified unit assumption":"accounts report"} ${figures.join(" and ")}.`);
 }else sentences.push("No usable annual financial figures are available.");
 const concerns=story.issues.filter(i=>issueState(i)==="Review required");
 const hasUnit=concerns.some(i=>i.code==="SUSPECTED_UNIT"||i.code==="REVENUE_OUTLIER");
 const hasGap=concerns.some(i=>i.code==="MISSING_ACCOUNTS"||i.code==="ACCOUNTS_UNUSABLE");
 const hasLoan=concerns.some(i=>i.code==="POSSIBLE_LOAN_CHRONOLOGY");
 const issues=[hasUnit?"unusual financial figures":null,hasGap?"missing accounts":null,hasLoan?"unconfirmed loan history":null].filter(Boolean);
 if(issues.length)sentences.push(`Review ${issues.length>1?issues.slice(0,-1).join(", ")+" and "+issues.at(-1):issues[0]}.`);
 else if(concerns.length)sentences.push("Some filings need review before drawing conclusions.");
 if(view.appliedScenarioIds.length&&!last?.scenario)sentences.push("This view includes an unverified unit assumption.");
 return sentences.join(" ");
}
