import {describe,it,expect} from "vitest";
import {readFileSync} from "node:fs";
import {buildStory,deriveView,amountInUnit} from "../src/lib";
import {executiveStory,growthAffected,growthComparisons} from "../src/components/storytelling";
const original=readFileSync(new URL("../src/data/filings.json",import.meta.url),"utf8");
const raw=JSON.parse(original);
const sample=buildStory(original),filed=deriveView(sample);
const latest=filed.latestReported!;
const row=(fy:string)=>filed.years.find(y=>y.financialYear===fy)!;
describe("Phase 5 report integration",()=>{
 it("independently counts original records and identifies equivalent duplicate and explicit revision",()=>{
  expect(raw.filings).toHaveLength(19);
  expect(new Set(raw.filings.map((r:{id:string})=>r.id)).size).toBe(18);
  const duplicate=raw.filings.filter((r:{id:string})=>r.id==="S1081");
  expect(duplicate[0].revenue).toBe(duplicate[1].revenue);
  expect(sample.records.filter(r=>r.ref.id==="S1081"&&r.status==="included")).toHaveLength(1);
  expect(raw.filings.find((r:{id:string})=>r.id==="S1171").note).toBe("Revised");
  expect(row("2021-22").selected?.ref.id).toBe("S1171");
 });
 it("derives expected numbers directly from original JSON and retains the missing period",()=>{
  const byId=(id:string)=>raw.filings.find((r:{id:string})=>r.id===id);
  expect(raw.filings.some((r:{financial_year:string})=>r.financial_year==="2020-21")).toBe(false);
  expect(row("2020-21").revenue.value).toBeNull();
  expect(row("2020-21").profit.value).toBeNull();
  const declared=byId("S1239"),current=byId("S1266");
  expect(amountInUnit(row("2023-24").revenue.value,"lakhs")).toBe(declared.revenue);
  expect(amountInUnit(latest.revenue.value,"lakhs")).toBe(current.revenue);
  expect(amountInUnit(latest.profit.value,"lakhs")).toBe(current.profit);
  expect(latest.profitMargin.value).toBeCloseTo(current.profit/current.revenue*100,10);
  const options=growthComparisons(sample,filed,"2024-25");
  expect(options).toHaveLength(2);
  expect(amountInUnit(options[1]!.previous!.revenue.value,"lakhs")).toBe(declared.revenue*100);
  expect(options[0]!.current.revenueGrowth.value).toBeCloseTo((current.revenue/declared.revenue-1)*100,8);
  expect(options[1]!.current.revenueGrowth.value).toBeCloseTo((current.revenue/(declared.revenue*100)-1)*100,8);
  expect(sample.sourceText).toBe(original);
 });
 it("flags affected growth both when declared and hypothetical values are used",()=>{
  expect(growthAffected(latest)).toBe(true);
  expect(growthAffected(row("2023-24"))).toBe(true);
  expect(growthAffected(row("2022-23"))).toBe(false);
  const view=deriveView(sample,[sample.scenarios[0]!.id]);
  expect(growthAffected(view.latestReported)).toBe(true);
  expect(growthComparisons(sample,view,"2024-25").map(o=>o.active)).toEqual([false,true]);
 });
 it("generates a compact story from milestone and calculated facts",()=>{
  const story=executiveStory(sample,filed,"lakhs");
  expect(story.trim().split(/\s+/).length).toBeGreaterThanOrEqual(60);
  expect(story.trim().split(/\s+/).length).toBeLessThanOrEqual(90);
  for(const fact of ["2016","₹45.00 L","Arvind Rao","Farah Khan","₹22.60 L","2021–22","₹1,124.60 L","₹102.30 L","unconfirmed loan history"])expect(story).toContain(fact);
  expect(executiveStory(sample,filed,"crores")).toContain("₹11.246 Cr");
  expect(sample.issues.find(i=>i.code==="POSSIBLE_LOAN_CHRONOLOGY")?.handling).toMatch(/Do not infer repayment/);
 });
 it("generalizes to records without known events and does not invent facts",()=>{
  const empty=buildStory(JSON.stringify({company:"Different company",filings:[]}));
  expect(executiveStory(empty,deriveView(empty),"lakhs")).toMatch(/No filings/);
  const other=buildStory(JSON.stringify({company:"Different company",filings:[{id:"other",form:"Accounts",filed:"2024-10-20",financial_year:"2023-24",unit:"crores",revenue:5,profit:1}]}));
  const narrative=executiveStory(other,deriveView(other),"crores");
  expect(narrative).toContain("₹5.00 Cr");
  expect(narrative).not.toMatch(/Incorporated|share allotment|director|loan history|Arvind/);
 });
});
