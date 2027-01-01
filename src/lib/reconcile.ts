import type { Filing, YearRecord } from "../types/story";
import { absent, canonical, dateYear, object, yearLabel, yearStart } from "./primitives";
import { isAnnual, type ReportIssue } from "./normalize";

export const chronological = (a: Filing, b: Filing): number =>
  (a.date ?? "9999-99-99").localeCompare(b.date ?? "9999-99-99") || a.ref.index - b.ref.index;

function fingerprint(record: Filing): string {
  if (!object(record.original)) return canonical(record.original);
  return canonical({
    ...record.original,
    ...(record.date ? { filed: record.date } : {}),
    ...(record.financialYear ? { financial_year: record.financialYear } : {}),
    ...(record.unit ? { unit: record.unit } : {}),
  });
}

/** Work on normalized copies; never mutate source objects. */
export function reconcileIds(records: Filing[], report: ReportIssue): Filing[] {
  const groups = new Map<string, Filing[]>();
  for (const r of records) {
    if (!r.ref.id) continue;
    const group = groups.get(r.ref.id);
    if (group) group.push(r); else groups.set(r.ref.id, [r]);
  }
  const changes = new Map<number, Filing["status"]>();
  for (const group of groups.values()) {
    if (group.length < 2) continue;
    const keys = new Set(group.map(fingerprint));
    if (keys.size === 1) {
      for (const r of group.slice(1)) changes.set(r.ref.index, "duplicate");
      report({ code: "DUPLICATE", severity: "high", kind: "confirmed", refs: group.map(r => r.ref), message: "Equivalent filings share an ID.", handling: "Count the equivalent record once; retain every original." });
    } else {
      for (const r of group) changes.set(r.ref.index, "conflict");
      report({ code: "ID_CONFLICT", severity: "high", kind: "confirmed", refs: group.map(r => r.ref), message: "Filings with the same ID have conflicting content.", handling: "No automatic winner; affected financial periods remain unresolved." });
    }
  }
  return records.map(r => changes.has(r.ref.index) ? { ...r, status: changes.get(r.ref.index)! } : r);
}

export const MAX_DENSE_YEAR_SPAN = 120;

export function reconcileYears(records: Filing[], report: ReportIssue): { records: Filing[]; years: YearRecord[] } {
  const byYear = new Map<string, Filing[]>();
  for (const r of records) {
    if (!r.groupYear) continue;
    const group = byYear.get(r.groupYear);
    if (group) group.push(r); else byYear.set(r.groupYear, [r]);
  }
  const periods = new Set(byYear.keys());
  const annualPeriods = records.filter(r => isAnnual(r.form) && r.financialYear && r.status !== "invalid").map(r => yearStart(r.financialYear!));
  const incorporations = records.filter(r => r.form === "Incorporation" && r.status === "included" && r.date);
  const incorporation = incorporations.length === 1 ? incorporations[0] : undefined;
  const firstFY = dateYear(incorporation?.date ?? null);
  if (annualPeriods.length) {
    const minYear = Math.min(...annualPeriods, ...(firstFY ? [yearStart(firstFY)] : []));
    const maxYear = Math.max(...annualPeriods);
    if (maxYear - minYear <= MAX_DENSE_YEAR_SPAN) {
      for (let y = minYear; y <= maxYear; y++) periods.add(yearLabel(y));
    } else {
      report({ code: "YEAR_RANGE_LIMIT", severity: "warning", kind: "limitation", refs: [], message: "Financial coverage spans an unusually large number of years.", handling: "Show observed periods only; gaps remain explicit via non-adjacent years." });
    }
  }
  const statusChanges = new Map<number, Filing["status"]>();
  const draft: YearRecord[] = [];
  const earliestAnnual = annualPeriods.length ? Math.min(...annualPeriods, ...(firstFY ? [yearStart(firstFY)] : [])) : null;
  const latestAnnual = annualPeriods.length ? Math.max(...annualPeriods) : null;
  for (const fy of [...periods].sort()) {
    const rowRecords = byYear.get(fy) ?? [];
    const versions = rowRecords.filter(r => r.form === "Accounts").sort(chronological);
    const candidates = versions.filter(r => r.status === "included");
    const hasConflict = versions.some(r => r.status === "conflict");
    let selected: Filing | null = null;
    let conflict = hasConflict;
    if (!hasConflict && candidates.length === 1) {
      selected = candidates[0]!;
      // A malformed sibling with this same period may represent a different statement.
      if (versions.some(r => r.status === "invalid")) { selected = null; conflict = true; }
    } else if (!hasConflict && candidates.length > 1) {
      const revised = candidates.filter(r => r.revised);
      const originals = candidates.filter(r => !r.revised);
      const newer = revised[0], older = originals[0];
      // Without explicit version links, only the unambiguous two-record case is resolved.
      if (candidates.length === 2 && revised.length === 1 && originals.length === 1 && newer?.date && older?.date &&
          newer.date > older.date && newer.scope === older.scope && !versions.some(r => r.status === "invalid")) {
        selected = newer;
        statusChanges.set(older.ref.index, "superseded");
        report({ code: "REVISION", severity: "warning", kind: "valid-event", refs: [older.ref, newer.ref], financialYear: fy, message: "A later statement is explicitly labelled Revised for the same reporting period and scope.", handling: "Prefer revised figures analytically; retain original. Legal supersession is not verified." });
      } else conflict = true;
    }
    if (conflict) {
      for (const r of candidates) statusChanges.set(r.ref.index, "conflict");
      report({ code: "ACCOUNTS_CONFLICT", severity: "high", kind: "confirmed", refs: versions.map(r => r.ref), financialYear: fy, message: "The annual statements cannot be uniquely reconciled.", handling: "Show all versions; withhold disputed annual metrics." });
    } else if (!selected && earliestAnnual !== null && latestAnnual !== null && yearStart(fy) >= earliestAnnual && yearStart(fy) <= latestAnnual) {
      report({ code: versions.length ? "ACCOUNTS_UNUSABLE" : "MISSING_ACCOUNTS", severity: "high", kind: "limitation", refs: versions.map(r => r.ref), financialYear: fy, message: "No usable accounts are available for this financial year.", handling: "Use null, not zero or interpolation. Dataset absence is not a statutory compliance finding." });
    }
    const returns = rowRecords.filter(r => r.form === "Annual return" && r.status === "included").sort(chronological);
    if (returns.length > 1 && new Set(returns.map(r => r.shareholders)).size > 1)
      report({ code: "RETURN_CONFLICT", severity: "warning", kind: "confirmed", refs: returns.map(r => r.ref), financialYear: fy, message: "Annual returns report different shareholder counts.", handling: "Show each report; do not infer a single count." });
    const partialFirstYear = firstFY === fy && !!incorporation?.date && !incorporation.date.endsWith("-04-01");
    if (partialFirstYear && selected)
      report({ code: "PARTIAL_FIRST_YEAR", severity: "info", kind: "limitation", refs: [incorporation!.ref, selected.ref], financialYear: fy, message: "Incorporation occurred after the conventional FY start.", handling: "Period length may differ; do not annualize without the actual accounting dates." });
    draft.push({
      financialYear: fy, startYear: yearStart(fy), selected, versions,
      revenue: selected?.revenue ?? absent(conflict ? "conflict" : versions.length ? "invalid" : "missing", versions.map(r => r.ref)),
      profit: selected?.profit ?? absent(conflict ? "conflict" : versions.length ? "invalid" : "missing", versions.map(r => r.ref)),
      partialFirstYear,
      corporateEvents: rowRecords.filter(r => !isAnnual(r.form) && r.status === "included").sort(chronological),
      annualReturns: returns,
    });
  }
  const finalRecords = records.map(r => statusChanges.has(r.ref.index) ? { ...r, status: statusChanges.get(r.ref.index)! } : r);
  const byIndex = new Map(finalRecords.map(r => [r.ref.index, r]));
  const years = draft.map(y => ({ ...y, selected: y.selected ? byIndex.get(y.selected.ref.index)! : null, versions: y.versions.map(r => byIndex.get(r.ref.index)!) }));
  return { records: finalRecords, years };
}
