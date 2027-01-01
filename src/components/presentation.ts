import { formatMoney } from "../lib";
import type { DataIssue, Filing, FinancialYearView, Metric, Money, SourceRef, Unit } from "../lib";

export type DisplayUnit = Extract<Unit, "lakhs" | "crores">;
export const money = (value: Money | null, unit: DisplayUnit, minDecimals = 2): string => {
  if (value === null) return "—";
  // Show enough digits to preserve source precision; avoid silently rounding tiny amounts to zero.
  const factor = unit === "lakhs" ? 10_000_000 : 1_000_000_000;
  let decimals = 0, divisor = factor;
  while (value % divisor !== 0 && divisor > 1) { decimals++; divisor /= 10; }
  return formatMoney(value, unit, Math.max(minDecimals, decimals));
};
export const qty = (v: number | null) => v === null ? "Unavailable" : v.toLocaleString("en-IN");
export const percent = (metric: Metric, signed = false): string => {
  if (metric.value === null) return "—";
  const v = metric.value;
  return (signed && v > 0 ? "+" : v < 0 ? "−" : "") + Math.abs(v).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + "%";
};
export const dateLabel = (date: string | null) => date ? new Intl.DateTimeFormat("en-IN", {day:"numeric", month:"short", year:"numeric",timeZone:"UTC"}).format(new Date(date+"T00:00:00Z")) : "Date unavailable";
export const fy = (label: string) => label.replace("-", "–");
export const refLabel = (ref: SourceRef) => ref.id ? ref.id : "Record " + (ref.index + 1);
export const rawObject = (f: Filing) => f.original && typeof f.original === "object" && !Array.isArray(f.original) ? f.original as Record<string, unknown> : {};
export const rawValue = (v: unknown) => typeof v === "number" ? v.toLocaleString("en-IN", {maximumFractionDigits: 20}) : typeof v === "string" ? v : v === null || v === undefined ? "Not available" : JSON.stringify(v);
export const uniqueRefs = (refs: readonly SourceRef[]) => [...new Map(refs.map(r => [r.index,r])).values()];
export const moneyTone = (value: number | null) => value === null ? "muted" : value < 0 ? "negative" : "positive";
export function recordDescription(record: Filing, unit: DisplayUnit): string {
  const amount = money(record.eventAmount.value, unit);
  switch(record.form) {
    case "Incorporation": return [record.eventAmount.value !== null ? amount + " stated incorporation capital" : "Capital unavailable", record.directors.length ? "Initial directors: " + record.directors.join(", ") : ""].filter(Boolean).join(". ");
    case "Share allotment": return (record.eventAmount.value !== null ? amount + " raised" : "Proceeds unavailable") + (record.shares !== null ? " via " + qty(record.shares) + " shares." : ".");
    case "Loan registered": case "Loan repaid": return (record.eventAmount.value !== null ? amount : "Amount unavailable") + (record.lender ? " · " + record.lender : "") + ". Loan identity and outstanding balance not established.";
    case "Director joined": return record.name ? record.name + " joined as director (reported)." : "Director appointment reported; name unavailable.";
    case "Director left": return record.name ? record.name + " left as director (reported)." : "Director departure reported; name unavailable.";
    case "Annual return": return record.shareholders === null ? "Shareholder count unavailable." : qty(record.shareholders) + " shareholders reported for FY " + (record.financialYear ? fy(record.financialYear) : "unavailable") + ".";
    case "Accounts": return "Reported revenue " + money(record.revenue.value,unit) + " · Profit " + money(record.profit.value,unit);
    default: return "Source filing available for review.";
  }
}
export const statusLabel: Record<Filing["status"], string> = {
  included: "Included", duplicate: "Counted once", superseded: "Original version", conflict: "Unresolved conflict", invalid: "Invalid record", unsupported: "Unsupported",
};
export function yearStatus(y: FinancialYearView): string {
  if (y.scenario) return "Assumed unit";
  if (y.revenue.caution?.includes("unusual")) return "Unit / value flagged";
  if (!y.selected) return y.versions.length ? "Unresolved / unavailable" : "No accounts";
  if (y.selected.revised) return "Revised";
  if (y.versions.some(v=>v.status==="duplicate")) return "Duplicate counted once";
  if (y.revenue.value === null || y.profit.value === null) return "Incomplete";
  return "Reported";
}
const issueTitles: Record<string,string> = {
  SUSPECTED_UNIT:"Possible currency unit error", REVENUE_OUTLIER:"Unusual revenue observation", POSSIBLE_LOAN_CHRONOLOGY:"Loan chronology needs review",
  MISSING_ACCOUNTS:"Missing financial statements", ACCOUNTS_UNUSABLE:"Accounts unavailable", DUPLICATE:"Equivalent duplicate filing", REVISION:"Revised annual statement",
  MIXED_UNITS:"Mixed currency denominations", UNSORTED_DATES:"Filing dates out of order", DATE_NORMALIZED:"Date format normalized", RETURN_COVERAGE:"Annual returns incomplete",
  EVENT_FY_DERIVED:"Corporate events grouped by filing date", FILING_VS_REPORTING_PERIOD:"Reporting period vs. filing date", PARTIAL_FIRST_YEAR:"Shorter first accounting period",
  DIRECTOR_HISTORY_LIMITATION:"Director identity not verified", CAPITAL_DISTINCTION:"Capital and fundraising are distinct", REPORTED_LOSS:"Reported loss",
  SOURCE_LIMITATION:"Source coverage and verification", ID_CONFLICT:"Conflicting filing ID", ACCOUNTS_CONFLICT:"Conflicting annual accounts",
  NO_USABLE_ACCOUNTS:"No usable annual accounts", RETURN_CONFLICT:"Conflicting shareholder counts", YEAR_RANGE_LIMIT:"Unusually wide financial coverage",
};
export const issueTitle = (issue: DataIssue) => issueTitles[issue.code] ?? issue.code.toLowerCase().split("_").map((v,i)=>i===0?v.charAt(0).toUpperCase()+v.slice(1):v).join(" ");
export function issueState(issue: DataIssue): "Review required" | "Handled" | "Context" {
  if (["SUSPECTED_UNIT","REVENUE_OUTLIER","POSSIBLE_LOAN_CHRONOLOGY","MISSING_ACCOUNTS","ACCOUNTS_UNUSABLE","ID_CONFLICT","ACCOUNTS_CONFLICT","RETURN_CONFLICT"].includes(issue.code) || issue.kind==="suspected") return "Review required";
  if (["DUPLICATE","DATE_NORMALIZED","MIXED_UNITS","UNSORTED_DATES","REVISION"].includes(issue.code)) return "Handled";
  if (issue.kind==="confirmed" && issue.severity!=="info") return "Review required";
  return "Context";
}
export const issueImpact = (issue: DataIssue): string => {
  if (issue.code==="SUSPECTED_UNIT" || issue.code==="REVENUE_OUTLIER") return "Growth and comparisons may be misleading. A genuine business change is also possible.";
  if (issue.code==="POSSIBLE_LOAN_CHRONOLOGY") return "Matching amounts do not identify a loan; debt status cannot be inferred.";
  if (issue.code==="MISSING_ACCOUNTS" || issue.code==="ACCOUNTS_UNUSABLE") return "Year-on-year comparisons across the gap are unavailable.";
  if (issue.code==="DUPLICATE") return "Counting the same statement twice could overstate annual performance.";
  if (issue.code==="REVISION") return "Using the earlier figures would show a different financial result.";
  if (issue.code==="MIXED_UNITS") return "Comparing raw numbers directly would distort monetary values.";
  if (issue.code==="ID_CONFLICT" || issue.code==="ACCOUNTS_CONFLICT") return "Selecting a disputed value could misstate financial performance.";
  if (issue.code==="RETURN_COVERAGE") return "The latest reported shareholder count may not reflect current ownership.";
  return issue.kind==="limitation" ? "Limits what can be reliably inferred from these records." : "Relevant to interpreting and tracing the reported data.";
};
export const unavailableReason = (m: Metric) => ({
  missing:"Not supplied", invalid:"Invalid value", conflict:"Unresolved conflict", "unsupported-unit":"Unsupported unit",
  "no-baseline":"No comparable prior year", "non-positive-baseline":"Non-positive comparison base", "not-comparable":"Periods not comparable",
}[m.reason ?? "missing"]);
