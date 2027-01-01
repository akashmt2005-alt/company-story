import type { DataIssue, Filing, SourceRef } from "../types/story";
import { dateYear, monetary, object, parseDate, parseUnit, parseYear, count, string, absent } from "./primitives";

export const FORMS = new Set(["Incorporation", "Accounts", "Annual return", "Share allotment", "Loan registered", "Loan repaid", "Director joined", "Director left"]);
export const isAnnual = (form: string | null) => form === "Accounts" || form === "Annual return";
export type ReportIssue = (issue: DataIssue) => void;

export function normalizeRecord(raw: unknown, index: number, report: ReportIssue): Filing {
  const source = object(raw) ? raw : {};
  const ref: SourceRef = { index, id: string(source.id) };
  const form = string(source.form);
  const date = parseDate(source.filed);
  const financialYear = parseYear(source.financial_year);
  const annual = isAnnual(form);
  const groupYear = annual ? financialYear : dateYear(date);
  const unit = parseUnit(source.unit);
  // Scope and period metadata prevent inappropriate comparison of unlike accounts.
  const scopeFields = ["scope", "basis", "statement_type", "consolidated", "currency", "period_months"];
  const scope = JSON.stringify(scopeFields.map(key => [key, source[key] ?? null]));
  const add = (code: string, severity: DataIssue["severity"], kind: DataIssue["kind"], message: string, handling: string) =>
    report({ code, severity, kind, refs: [ref], message, handling, ...(financialYear ? { financialYear } : {}) });
  let status: Filing["status"] = "included";
  if (!object(raw) || !ref.id || !form) {
    status = "invalid";
    add("INVALID_RECORD", "high", "confirmed", "A filing is not an object or lacks an ID or form.", "Preserved for inspection; excluded from analytics.");
  } else if (!FORMS.has(form)) {
    status = "unsupported";
    add("UNKNOWN_FORM", "warning", "limitation", "The filing type is not supported.", "Preserved without interpretation.");
  }
  if (!date) add("INVALID_DATE", "warning", "confirmed", "Filing date is missing or invalid.", "No guessed date; undated filing remains inspectable.");
  else if (source.filed !== date) add("DATE_NORMALIZED", "info", "confirmed", "Filing date uses DD/MM/YYYY.", "Normalized under the Indian date convention; original retained.");
  if (annual && !financialYear) {
    status = "invalid";
    add("INVALID_FY", "high", "confirmed", "Annual filing has an absent or invalid reporting period.", "Excluded from year-based metrics.");
  }
  if (!annual && source.financial_year != null && financialYear !== groupYear)
    add("EVENT_PERIOD_MISMATCH", "warning", "limitation", "Event's declared reporting period differs from its filing-date grouping.", "Original retained; grouped by filing date only.");
  const supportedCurrency = source.currency == null || (typeof source.currency === "string" && ["inr", "₹"].includes(source.currency.trim().toLowerCase()));
  const revenue = form === "Accounts" ? monetary(source.revenue, supportedCurrency ? unit : null, ref) : absent("missing", [ref]);
  const profit = form === "Accounts" ? monetary(source.profit, supportedCurrency ? unit : null, ref) : absent("missing", [ref]);
  if (form === "Accounts") {
    if (!unit || !supportedCurrency) add("UNKNOWN_UNIT", "high", "confirmed", "Monetary denomination or currency is unsupported.", "Financial values unavailable; no unit or FX assumption.");
    if (revenue.value === null || profit.value === null)
      add("INCOMPLETE_ACCOUNTS", "high", "confirmed", "An account amount is missing, invalid, or unsupported.", "Unavailable metrics remain null; valid independent metrics retained.");
    if (revenue.value !== null && revenue.value < 0)
      add("NEGATIVE_REVENUE", "warning", "suspected", "Reported revenue is negative.", "Preserve value; suppress ratios with non-positive revenue.");
  }
  const eventField = form === "Incorporation" ? "capital_inr" : form === "Share allotment" ? "raised_inr" : form === "Loan registered" || form === "Loan repaid" ? "amount_inr" : null;
  const eventAmount = eventField ? monetary(source[eventField], "rupees", ref) : absent("missing", [ref]);
  if (eventField && (eventAmount.value === null || eventAmount.value < 0))
    add("EVENT_AMOUNT_REVIEW", "warning", "limitation", "Event amount is missing, invalid or negative.", "Preserve record; do not infer capital or debt.");
  const shareholders = count(source.shareholders), shares = count(source.shares);
  if (form === "Annual return" && shareholders === null) add("INVALID_SHAREHOLDERS", "warning", "confirmed", "Shareholder count is unavailable or invalid.", "Do not carry forward or estimate.");
  if (form === "Share allotment" && shares === null) add("INVALID_SHARES", "warning", "confirmed", "Allotted share count is unavailable or invalid.", "Display as unavailable.");
  const directors = Array.isArray(source.directors) ? source.directors.map(string).filter((v): v is string => v !== null) : [];
  const name = string(source.name), lender = string(source.lender);
  if ((form === "Director joined" || form === "Director left") && !name) add("DIRECTOR_NAME_MISSING", "warning", "limitation", "Director name is unavailable.", "Keep event without identity inference.");
  if ((form === "Loan registered" || form === "Loan repaid") && !lender) add("LENDER_MISSING", "warning", "limitation", "Lender name is unavailable.", "Keep event independent.");
  return { ref, original: raw, form, date, financialYear, groupYear, scope, status, unit, revenue, profit, eventAmount, shareholders, shares, lender, name, directors, revised: typeof source.note === "string" && source.note.trim().toLowerCase() === "revised" };
}
