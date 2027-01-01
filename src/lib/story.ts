import type { CompanyStory, DataIssue } from "../types/story";
import { freezeJson, object, string } from "./primitives";
import { normalizeRecord } from "./normalize";
import { reconcileIds, reconcileYears } from "./reconcile";
import { detectScenarios, flagLoanChronology, DEFAULT_POLICY, type AnalysisPolicy } from "./anomalies";
import { describeCoverage } from "./audit";

export const LIMITS = Object.freeze({ bytes: 5 * 1024 * 1024, records: 20_000, depth: 80 });

/** Compare a number's exact decimal spelling with the parsed number's decimal spelling.
 *  Harmless trailing zeros/exponent notation are equivalent; silently rounded inputs are not.
 */
function decimalIdentity(token: string): string | null {
  const m = /^(-?)(\d+)(?:\.(\d+))?(?:e([+-]?\d+))?$/i.exec(token);
  if (!m) return null;
  const fraction = m[3] ?? "";
  let digits = (m[2]! + fraction).replace(/^0+/, "");
  if (!digits) return "0";
  let exponent = Number(m[4] ?? 0) - fraction.length;
  if (!Number.isSafeInteger(exponent)) return null;
  const trimmed = digits.replace(/0+$/, "");
  exponent += digits.length - trimmed.length;
  digits = trimmed;
  return `${m[1]}${digits}e${exponent}`;
}

/** JSON syntax is validated by JSON.parse first. Scan tokens to prevent silent duplicate
 *  object-key overwrites, numeric precision loss, and excessive nesting.
 */
function inspectTokens(text: string): string | null {
  const pattern = /"(?:[^"\\]|\\[\s\S])*"|-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?|[{}\[\],:]|true|false|null/g;
  const stack: Array<{ object: boolean; keys: Set<string>; expectingKey: boolean }> = [];
  for (const m of text.matchAll(pattern)) {
    const t = m[0], top = stack[stack.length - 1];
    if (t === "{" || t === "[") {
      stack.push({ object: t === "{", keys: new Set(), expectingKey: t === "{" });
      if (stack.length > LIMITS.depth) return "JSON nesting exceeds the supported limit.";
    } else if (t === "}" || t === "]") stack.pop();
    else if (t === "," && top?.object) top.expectingKey = true;
    else if (t.startsWith('"') && top?.object && top.expectingKey) {
      const key = JSON.parse(t) as string;
      if (top.keys.has(key)) return `Duplicate JSON object key "${key}" would overwrite source data.`;
      top.keys.add(key);
      top.expectingKey = false;
    } else if (/^-?\d/.test(t)) {
      const parsed = Number(t);
      const exact = decimalIdentity(t);
      if (!Number.isFinite(parsed) || exact === null || exact !== decimalIdentity(String(parsed))) return "A numeric literal loses precision when parsed. Provide an exact supported number.";
    }
  }
  return null;
}

export function buildStory(sourceText: string, overrides: Partial<AnalysisPolicy> = {}): CompanyStory {
  const issues: DataIssue[] = [];
  const report = (issue: DataIssue) => issues.push(issue);
  const empty = (code: string, message: string): CompanyStory => {
    report({ code, severity: "critical", kind: "confirmed", refs: [], message, handling: "No analytics generated. Source text retained for inspection." });
    return { sourceText, company: null, note: null, validInput: false, records: [], years: [], issues, scenarios: [] };
  };
  if (typeof sourceText !== "string") return empty("INPUT_TYPE", "Input must be JSON text.");
  if (!sourceText.trim()) return empty("EMPTY_INPUT", "No JSON was supplied.");
  if (sourceText.length > LIMITS.bytes || new TextEncoder().encode(sourceText).byteLength > LIMITS.bytes) return empty("INPUT_TOO_LARGE", "JSON exceeds the 5 MiB input limit.");
  let parsed: unknown;
  try { parsed = JSON.parse(sourceText); } catch { return empty("INVALID_JSON", "Invalid JSON syntax."); }
  if (!object(parsed) || !Array.isArray(parsed.filings) || !string(parsed.company))
    return empty("INVALID_STRUCTURE", "Expected a company name and a filings array.");
  if (parsed.filings.length > LIMITS.records) return empty("TOO_MANY_RECORDS", "Dataset exceeds the 20,000 record limit.");
  let tokenProblem: string | null;
  try { tokenProblem = inspectTokens(sourceText); } catch { return empty("UNSAFE_JSON", "JSON exceeds safe token inspection limits."); }
  if (tokenProblem) return empty("UNSAFE_JSON", tokenProblem);
  freezeJson(parsed);
  const company = string(parsed.company)!, note = string(parsed.note);
  const initial = parsed.filings.map((raw, index) => normalizeRecord(raw, index, report));
  const inversions = initial.filter((r, i) => r.date && i > 0 && initial[i - 1]?.date && r.date < initial[i - 1]!.date!);
  if (inversions.length) report({ code: "UNSORTED_DATES", severity: "warning", kind: "confirmed", refs: inversions.flatMap(r => [initial[r.ref.index - 1]!.ref, r.ref]), message: "The input is not chronologically ordered.", handling: "Sort valid filing dates for presentation; preserve source order for audit." });
  const { records, years } = reconcileYears(reconcileIds(initial, report), report);
  const accounts = records.filter(r => r.form === "Accounts" && r.unit);
  if (new Set(accounts.map(r => r.unit)).size > 1)
    report({ code: "MIXED_UNITS", severity: "high", kind: "confirmed", refs: accounts.map(r => r.ref), message: "Accounts use different declared monetary units.", handling: "Convert to safe integer INR paise using declared units." });
  describeCoverage(records, years, report);
  flagLoanChronology(records, report);
  const anomalyFactor = overrides.anomalyFactor ?? DEFAULT_POLICY.anomalyFactor;
  const scenarioFitFactor = overrides.scenarioFitFactor ?? DEFAULT_POLICY.scenarioFitFactor;
  const policy = {
    anomalyFactor: Number.isFinite(anomalyFactor) && anomalyFactor > 1 ? anomalyFactor : DEFAULT_POLICY.anomalyFactor,
    scenarioFitFactor: Number.isFinite(scenarioFitFactor) && scenarioFitFactor >= 1 ? scenarioFitFactor : DEFAULT_POLICY.scenarioFitFactor,
  };
  const scenarios = detectScenarios(years, report, policy);
  report({ code: "SOURCE_LIMITATION", severity: "info", kind: "limitation", refs: [], message: "The supplied records alone do not establish completeness, legal status, current ownership, debt, or the definition of profit.", handling: "Show reporting periods and provenance; no independent verification or compliance claims." });
  return freezeJson({ sourceText, company, note, validInput: true, records, years, issues, scenarios });
}
