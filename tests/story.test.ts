import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { buildStory, deriveView, cagr, amountInUnit, formatMoney, parseDate, parseYear, toPaise, LIMITS } from "../src/lib/index";
import type { CompanyStory, StoryView } from "../src/lib/index";

const original = readFileSync(new URL("../src/data/filings.json", import.meta.url), "utf8");
const sample = buildStory(original);
const filed = deriveView(sample);
const input = (filings: unknown[], company = "Independent Synthetic Company") => JSON.stringify({ company, filings });
const accounts = (id: string, financial_year: string, revenue: number | null, profit: number | null, other: Record<string, unknown> = {}) => ({
  id, form: "Accounts", filed: `${Number(financial_year.slice(0, 4)) + 1}-10-30`, financial_year, unit: "lakhs", revenue, profit, ...other,
});
const year = (view: StoryView, fy: string) => view.years.find(y => y.financialYear === fy)!;
const value = (v: number | null) => amountInUnit(v, "lakhs");
const codes = (story: CompanyStory) => story.issues.map(i => i.code);

describe("original JSON — independently verified financial reference", () => {
  it("uses the exact original bytes, with 19 raw records and 18 unique IDs", () => {
    expect(createHash("sha256").update(original).digest("hex")).toBe("ba2e47f2f4185975d3f34483f1397baf8e0a6db06c57d84d1baddd862dadff1c");
    expect(sample.validInput).toBe(true);
    expect(sample.records).toHaveLength(19);
    expect(new Set(sample.records.map(r => r.ref.id)).size).toBe(18);
    expect(sample.records.filter(r => r.form === "Accounts")).toHaveLength(10);
    expect(sample.years).toHaveLength(9);
    expect(sample.years.filter(y => y.selected)).toHaveLength(8);
    expect(sample.records.map(r => r.original)).toEqual(JSON.parse(original).filings);
    expect(Object.isFrozen(sample.records[0]!.original)).toBe(true);
  });

  const expected: [string, number | null, number | null, number | null, number | null, number | null][] = [
    ["2016-17", 18.4, -3.1, null, null, -16.84782608695652],
    ["2017-18", 96.4, 4.1, 423.9130434782609, null, 4.25311203319502],
    ["2018-19", 214.7, 18.2, 122.71784232365145, 343.9024390243902, 8.477876105264788],
    ["2019-20", 198.3, -22.6, -7.63856544014904, -224.17582417582418, -11.396873424104892],
    ["2020-21", null, null, null, null, null],
    ["2021-22", 412.9, 29.8, null, null, 7.217243884717849],
    ["2022-23", 638, 54, 54.51683216275127, 81.20805369127517, 8.46394984326019],
    ["2023-24", 8.91, .77, -98.60344827586206, -98.57407407407408, 8.641975308641975],
    ["2024-25", 1124.6, 102.3, 12521.773288439954, 13185.714285714286, 9.096567668504358],
  ];
  for (const [fy, revenue, profit, revYoY, profitYoY, profitMargin] of expected) {
    it(`matches the reference for FY ${fy}`, () => {
      const row = year(filed, fy);
      expect(value(row.revenue.value)).toBe(revenue);
      expect(value(row.profit.value)).toBe(profit);
      for (const [actual, target] of [[row.revenueGrowth.value, revYoY], [row.profitGrowth.value, profitYoY], [row.profitMargin.value, profitMargin]] as const) {
        if (target === null) expect(actual).toBeNull();
        else expect(actual).toBeCloseTo(target, 2);
      }
    });
  }

  it("deduplicates only equivalent occurrences, retaining both raw dates", () => {
    const duplicate = sample.records.filter(r => r.ref.id === "S1081");
    expect(duplicate.map(r => r.status)).toEqual(["included", "duplicate"]);
    expect(duplicate.map(r => r.date)).toEqual(["2019-10-29", "2019-10-29"]);
    expect(year(filed, "2018-19").versions).toHaveLength(2);
    expect(codes(sample)).toContain("DUPLICATE");
  });

  it("preserves original and revised accounts as separate versions", () => {
    const row = year(filed, "2021-22");
    expect(row.selected?.ref.id).toBe("S1171");
    expect(row.versions.map(r => [r.ref.id, r.status, value(r.revenue.value), value(r.profit.value)])).toEqual([
      ["S1166", "superseded", 402.9, 31.5], ["S1171", "included", 412.9, 29.8],
    ]);
    expect(codes(sample)).toContain("REVISION");
  });

  it("detects chronology, preserves events, and never infers the debt balance", () => {
    expect(codes(sample)).toContain("UNSORTED_DATES");
    const loanEvents = year(filed, "2019-20").corporateEvents;
    expect(loanEvents.map(r => r.ref.id)).toEqual(["S1190", "S1102"]);
    expect(loanEvents.every(r => r.eventAmount.value === toPaise(12000000, "rupees"))).toBe(true);
    expect(sample.issues.find(i => i.code === "POSSIBLE_LOAN_CHRONOLOGY")?.kind).toBe("suspected");
    expect(year(filed, "2020-21").corporateEvents.map(r => r.ref.id)).toEqual(["S1130", "S1131"]);
    expect(year(filed, "2019-20").selected?.date).toBe("2021-01-12");
  });

  it("detects the optional unit scenario without changing the original or default", () => {
    expect(sample.scenarios).toHaveLength(1);
    const s = sample.scenarios[0]!;
    expect(s.ref.id).toBe("S1239");
    expect(s.assumedUnit).toBe("crores");
    expect(value(s.originalRevenue)).toBe(8.91);
    expect(value(s.originalProfit)).toBe(.77);
    expect(value(s.adjustedRevenue)).toBe(891);
    expect(value(s.adjustedProfit)).toBe(77);
    const adjusted = deriveView(sample, [s.id]);
    expect(year(adjusted, "2023-24").revenueGrowth.value).toBeCloseTo(39.6551724, 5);
    expect(year(adjusted, "2023-24").profitGrowth.value).toBeCloseTo(42.5925926, 5);
    expect(year(adjusted, "2024-25").revenueGrowth.value).toBeCloseTo(26.2177329, 5);
    expect(year(adjusted, "2024-25").profitGrowth.value).toBeCloseTo(32.8571429, 5);
    expect(year(adjusted, "2023-24").profitMargin.value).toBeCloseTo(year(filed, "2023-24").profitMargin.value!, 9);
    expect(year(adjusted, "2024-25").revenueGrowth.caution).toMatch(/Assumed unit/);
    expect(deriveView(sample)).toEqual(filed);
    expect(sample.sourceText).toBe(original);
    expect(sample.records.map(r => r.original)).toEqual(JSON.parse(original).filings);
  });

  it("supports endpoint CAGR without interpolating the missing year", () => {
    const rate = cagr(filed, "2019-20", "2021-22");
    expect(rate.value).toBeCloseTo(44.298256706561425, 8);
    expect(rate.caution).toMatch(/missing/);
    expect(cagr(filed, "2020-21", "2024-25").value).toBeNull();
    expect(cagr(filed, "2016-17", "2024-25").reason).toBe("not-comparable");
    expect(cagr(filed, "2019-20", "2021-22", "profit").reason).toBe("non-positive-baseline");
  });
  it("uses the latest explicitly reported period, not today's date", () => {
    expect(filed.latestReported?.financialYear).toBe("2024-25");
    expect(formatMoney(filed.latestReported!.revenue.value, "crores", 3)).toBe("₹11.246 Cr");
    expect(formatMoney(filed.latestReported!.profit.value, "crores", 3)).toBe("₹1.023 Cr");
  });
});

describe("generalization and safe reconciliation", () => {
  it("quarantines same-ID conflicting amounts even with a later filing", () => {
    const s = buildStory(input([accounts("A", "2010-11", 4, 1), accounts("A", "2010-11", 8, 3, { filed: "2011-11-30", note: "Revised" }), accounts("B", "2011-12", 9, 4)]));
    expect(s.records.slice(0, 2).map(r => r.status)).toEqual(["conflict", "conflict"]);
    expect(year(deriveView(s), "2010-11").revenue.reason).toBe("conflict");
    expect(year(deriveView(s), "2011-12").revenueGrowth.value).toBeNull();
    expect(codes(s)).toContain("ID_CONFLICT");
  });
  it("does not deduplicate distinct IDs with equal amounts absent revision evidence", () => {
    const s = buildStory(input([accounts("A","2012-13", 5, 1), accounts("B","2012-13",5,1)]));
    expect(s.years[0]!.revenue.reason).toBe("conflict");
  });
  it("selects one later explicit revision in a different company without input order dependency", () => {
    const s = buildStory(input([accounts("new","2029-30", 19, 4, { filed: "2030-12-01", note: "Revised" }), accounts("old","2029-30", 14, 3)]));
    expect(s.years[0]!.selected?.ref.id).toBe("new");
    expect(s.records.find(r => r.ref.id === "old")?.status).toBe("superseded");
  });
  it("does not reconcile different reporting scopes as versions", () => {
    const s = buildStory(input([accounts("A","2011-12",4,1,{scope:"standalone"}), accounts("B","2011-12",6,2,{scope:"consolidated",note:"Revised",filed:"2012-12-01"})]));
    expect(s.years[0]!.revenue.reason).toBe("conflict");
  });
  it("suppresses YoY across differing scopes", () => {
    const s = buildStory(input([accounts("A","2011-12",4,1,{scope:"standalone"}), accounts("B","2012-13",6,2,{scope:"consolidated"})]));
    expect(deriveView(s).years[1]!.revenueGrowth.reason).toBe("not-comparable");
  });
  it("does not choose latest among multiple ambiguous revisions", () => {
    const s = buildStory(input([accounts("A","2010-11",4,1),accounts("B","2010-11",5,1,{note:"Revised",filed:"2011-11-01"}),accounts("C","2010-11",6,1,{note:"Revised",filed:"2011-12-01"})]));
    expect(s.years[0]!.revenue.reason).toBe("conflict");
  });
  it("detects the same scale hypothesis in unrelated years and IDs", () => {
    const s = buildStory(input([accounts("a","2030-31", 4, .4, { unit:"crores" }),accounts("b","2031-32", 6, .6),accounts("c","2032-33", 800, 80)]));
    expect(s.scenarios[0]?.ref.id).toBe("b");
    expect(value(deriveView(s).years[1]!.revenue.value)).toBe(6);
    expect(value(deriveView(s,[s.scenarios[0]!.id]).years[1]!.revenue.value)).toBe(600);
    expect(deriveView(s, ["nonexistent"]).unresolvedScenarioIds).toEqual(["nonexistent"]);
  });
  it("does not force an assumed correction for a genuine possible collapse", () => {
    const s = buildStory(input([accounts("a","2030-31", 100, 10),accounts("b","2031-32", 7, -2),accounts("c","2032-33", 200, 20)]));
    expect(codes(s)).toContain("REVENUE_OUTLIER");
    expect(s.scenarios).toHaveLength(0);
    expect(value(deriveView(s).years[1]!.revenue.value)).toBe(7);
  });
  it("does not flag distinct explicit loan IDs as a matched pair", () => {
    const s = buildStory(input([{id:"L1",form:"Loan repaid",filed:"2010-02-02",financial_year:null,lender:"Bank",amount_inr:10,loan_id:"one"},{id:"L2",form:"Loan registered",filed:"2010-03-02",financial_year:null,lender:"Bank",amount_inr:10,loan_id:"two"}]));
    expect(codes(s)).not.toContain("POSSIBLE_LOAN_CHRONOLOGY");
  });
});

describe("input validation, date and money correctness", () => {
  it.each(["", "{bad", "[]", "null", '{"company":"X","filings":null}', '{"filings":[]}'])("rejects invalid or missing input: %s", text => {
    expect(buildStory(text).validInput).toBe(false);
    expect(buildStory(text).years).toEqual([]);
  });
  it("accepts an empty filings array without fabricating history", () => {
    expect(buildStory(input([])).validInput).toBe(true);
    expect(deriveView(buildStory(input([]))).latestReported).toBeNull();
  });
  it("preserves malformed records, unsupported forms, and valid siblings", () => {
    const s = buildStory(input([null, 12, {id:"u",form:"Future filing",filed:"2024-01-01"}, accounts("a","2020-21", 0, -1), accounts("b","2021-22", 1, 0)]));
    expect(s.records).toHaveLength(5);
    expect(s.records.slice(0,3).map(r=>r.status)).toEqual(["invalid","invalid","unsupported"]);
    expect(year(deriveView(s),"2020-21").revenue.value).toBe(0);
    expect(year(deriveView(s),"2020-21").profitMargin.value).toBeNull();
    expect(year(deriveView(s),"2021-22").revenueGrowth.reason).toBe("non-positive-baseline");
  });
  it("never treats absent, unsafe or unknown-unit values as zero", () => {
    const s = buildStory(input([accounts("a","2020-21",null,-1),accounts("b","2021-22",3,2,{unit:"millions"}),accounts("c","2022-23",Number.MAX_SAFE_INTEGER,2)]));
    expect(s.years[0]!.revenue.reason).toBe("missing");
    expect(s.years[0]!.profit.value).toBe(-10_000_000);
    expect(s.years[1]!.revenue.reason).toBe("unsupported-unit");
    expect(s.years[2]!.revenue.reason).toBe("invalid");
  });
  it("rejects non-INR currency rather than treating it as rupees", () => {
    const s = buildStory(input([accounts("A","2020-21", 3, 1,{currency:"USD"})]));
    expect(s.years[0]!.revenue.reason).toBe("unsupported-unit");
  });
  it("parses dates strictly, including leap years and Indian slash format", () => {
    expect(parseDate("29/02/2024")).toBe("2024-02-29");
    expect(parseDate("29/02/2023")).toBeNull();
    expect(parseDate("2023-04-31")).toBeNull();
    expect(parseDate("2024-13-01")).toBeNull();
    expect(parseDate("02/03/2024")).toBe("2024-03-02");
    expect(parseYear("1999-00")).toBe("1999-00");
    expect(parseYear("2020-2021")).toBe("2020-21");
    expect(parseYear("2020-22")).toBeNull();
  });
  it("converts fine decimal values exactly, rejecting sub-paise and overflow", () => {
    expect(toPaise(0.01,"rupees")).toBe(1);
    expect(toPaise(6.38,"crores")).toBe(6_380_000_000);
    expect(toPaise(-.77,"lakhs")).toBe(-7_700_000);
    expect(toPaise(.001,"rupees")).toBeNull();
    expect(toPaise(Number.MAX_SAFE_INTEGER,"rupees")).toBeNull();
    expect(toPaise("1,000","rupees")).toBeNull();
    expect(formatMoney(123456789,"rupees",2)).toBe("₹12,34,567.89");
    expect(formatMoney(-31000000,"lakhs")).toBe("−₹3.10 L");
    expect(formatMoney(null)).toBe("—");
  });
  it("rejects duplicate object keys including escaped aliases", () => {
    const s = buildStory('{"company":"X","filings":[{"id":"A","revenue":1,"rev\\u0065nue":2}]}');
    expect(s.validInput).toBe(false);
    expect(codes(s)).toContain("UNSAFE_JSON");
  });
  it("rejects numeric literals that lose precision on parse", () => {
    expect(buildStory('{"company":"X","filings":[],"number":9007199254740993}').validInput).toBe(false);
    expect(buildStory('{"company":"X","filings":[],"number":0.10000000000000000001}').validInput).toBe(false);
    expect(buildStory('{"company":"X","filings":[],"number":1.00e2}').validInput).toBe(true);
  });
  it("does not confuse quote, comma or key-like text within a string for structure", () => {
    expect(buildStory(input([{ id:"x",form:"Unknown", note:'{ "a": 0, "a": 1 }' }])).validInput).toBe(true);
  });
});

describe("bounded large-input handling", () => {
  it("processes 10,000 filings with all originals retained", () => {
    const records = Array.from({length:10_000},(_,i)=>({id:`event-${i}`,form:"Director joined",filed:"2024-01-01",financial_year:null,name:`Director ${i}`}));
    const s = buildStory(input(records));
    expect(s.validInput).toBe(true);
    expect(s.records).toHaveLength(10_000);
    expect(s.years[0]!.corporateEvents).toHaveLength(10_000);
    expect(deriveView(s).latestReported).toBeNull();
  });
  it("rejects datasets above the filing and byte limits", () => {
    expect(codes(buildStory(input(Array.from({length:LIMITS.records+1},()=>null))))).toContain("TOO_MANY_RECORDS");
    expect(codes(buildStory("x".repeat(LIMITS.bytes+1)))).toContain("INPUT_TOO_LARGE");
  });
  it("does not generate thousands of empty years", () => {
    const s = buildStory(input([accounts("a","1000-01",1,1),accounts("b","9997-98",2,1)]));
    expect(s.years).toHaveLength(2);
    expect(codes(s)).toContain("YEAR_RANGE_LIMIT");
    expect(deriveView(s).years[1]!.revenueGrowth.value).toBeNull();
  });
  it("handles deeply nested input without uncontrolled recursion", () => {
    const text = '{"company":"X","filings":[],"payload":'+"[".repeat(100)+"0"+"]".repeat(100)+"}";
    expect(buildStory(text).validInput).toBe(false);
  });
});

describe("audit and provenance", () => {
  it("distinguishes business events and limitations from confirmed data errors", () => {
    expect(sample.issues.filter(i=>i.code === "REPORTED_LOSS").map(i=>i.financialYear)).toEqual(["2016-17","2019-20"]);
    expect(sample.issues.find(i=>i.code === "REPORTED_LOSS")?.kind).toBe("valid-event");
    expect(sample.issues.find(i=>i.code === "RETURN_COVERAGE")?.message).toContain("2020-21");
    expect(sample.issues.find(i=>i.code === "EVENT_FY_DERIVED")?.refs).toHaveLength(6);
    expect(codes(sample)).toContain("CAPITAL_DISTINCTION");
    expect(codes(sample)).toContain("DIRECTOR_HISTORY_LIMITATION");
    expect(codes(sample)).toContain("FILING_VS_REPORTING_PERIOD");
  });
  it("keeps all source references resolvable and leaves disputed prior year unavailable", () => {
    for (const issue of sample.issues) {
      for (const ref of issue.refs) expect(sample.records[ref.index]?.ref).toEqual(ref);
    }
    expect(year(filed,"2024-25").revenueGrowth.refs.map(r=>r.id)).toEqual(["S1266","S1239"]);
    expect(year(filed,"2020-21").revenue.reason).toBe("missing");
    expect(year(filed,"2021-22").revenueGrowth.reason).toBe("no-baseline");
  });
});
