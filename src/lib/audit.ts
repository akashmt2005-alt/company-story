import type { Filing, YearRecord } from "../types/story";
import { dateYear, object } from "./primitives";
import { isAnnual, type ReportIssue } from "./normalize";

/** Contextual notices are separate from confirmed data errors. */
export function describeCoverage(records: readonly Filing[], years: readonly YearRecord[], report: ReportIssue): void {
  const included = records.filter(r => r.status === "included");
  const accountYears = years.filter(y => y.selected);
  const knownAnnual = years.filter(y => y.versions.length || y.annualReturns.length);
  const lastKnown = knownAnnual.at(-1)?.startYear;
  const firstKnown = knownAnnual[0]?.startYear;
  const incorporation = included.find(r => r.form === "Incorporation");
  const coverageStart = incorporation?.groupYear ? Math.min(firstKnown ?? Infinity, Number(incorporation.groupYear.slice(0, 4))) : firstKnown;
  const missingReturns = years.filter(y => coverageStart !== undefined && lastKnown !== undefined && y.startYear >= coverageStart && y.startYear <= lastKnown && !y.annualReturns.length);
  if (missingReturns.length) report({
    code: "RETURN_COVERAGE", severity: "warning", kind: "limitation", refs: missingReturns.flatMap(y => y.selected ? [y.selected.ref] : y.versions.map(r => r.ref)),
    message: `No usable annual return is available for ${missingReturns.map(y => y.financialYear).join(", ")}.`,
    handling: "Show shareholder counts only for their reported FY; no carry-forward or inference of current ownership.",
  });
  if (!accountYears.length) report({ code: "NO_USABLE_ACCOUNTS", severity: "info", kind: "limitation", refs: [], message: "No uniquely selected financial statements are available.", handling: "Show available corporate events; do not fabricate financial performance." });
  const eventGrouping = included.filter(r => !isAnnual(r.form) && r.groupYear && !r.financialYear);
  if (eventGrouping.length) report({ code: "EVENT_FY_DERIVED", severity: "info", kind: "valid-event", refs: eventGrouping.map(r => r.ref),
    message: "Corporate event records have no declared financial year.",
    handling: "Group by April–March filing-date period, not assumed effective date; retain original null." });
  const priorPeriods = included.filter(r => isAnnual(r.form) && r.date && r.financialYear && dateYear(r.date) !== r.financialYear);
  if (priorPeriods.length) report({ code: "FILING_VS_REPORTING_PERIOD", severity: "info", kind: "valid-event", refs: priorPeriods.map(r => r.ref),
    message: "Some annual records were filed outside their declared reporting period.", handling: "Use reported FY for financial metrics and filing date for chronology. Do not infer statutory lateness." });
  const directorEvents = included.filter(r => ["Incorporation","Director joined","Director left"].includes(r.form ?? "") &&
    (!object(r.original) || !r.original.din));
  if (directorEvents.length) report({ code: "DIRECTOR_HISTORY_LIMITATION", severity: "info", kind: "limitation", refs: directorEvents.map(r => r.ref),
    message: "Director history is reported without complete unique identity and effective-date evidence.", handling: "Show recorded appointments and departures; do not infer a verified present board or direct replacement." });
  const capitalEvents = included.filter(r => r.form === "Incorporation" || r.form === "Share allotment");
  if (capitalEvents.length) report({ code: "CAPITAL_DISTINCTION", severity: "info", kind: "limitation", refs: capitalEvents.map(r => r.ref),
    message: "Incorporation capital and allotment proceeds are different measures.", handling: "Display separately; no paid-up capital or dilution calculation." });
  for (const row of accountYears) {
    if (row.profit.value !== null && row.profit.value < 0) report({ code: "REPORTED_LOSS", severity: "info", kind: "valid-event", refs: row.profit.refs,
      financialYear: row.financialYear, message: "Reported profit is negative.", handling: "Preserve loss and signed amount; do not infer the reason." });
  }
}
