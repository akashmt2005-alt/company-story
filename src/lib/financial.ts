import type { CompanyStory, FinancialYearView, Metric, Money, SourceRef, StoryView, Unit, UnitScenario, YearRecord } from "../types/story";
import { absent, present, UNIT_FACTORS } from "./primitives";

const mergeRefs = (...groups: readonly (readonly SourceRef[])[]): SourceRef[] => [...new Map(groups.flat().map(r => [r.index, r])).values()];
const combine = (...messages: (string | undefined)[]): string | undefined =>
  [...new Set(messages.filter((m): m is string => !!m))].join(" ") || undefined;

function comparable(a: YearRecord, b: YearRecord): boolean {
  return !!a.selected && !!b.selected && a.selected.scope === b.selected.scope;
}
export function growth(current: Metric, previous: Metric | undefined, canCompare: boolean, caution?: string): Metric {
  const refs = mergeRefs(current.refs, previous?.refs ?? []);
  if (current.value === null) return absent(current.reason ?? "missing", refs);
  if (!previous || previous.value === null) return absent("no-baseline", refs);
  if (!canCompare) return absent("not-comparable", refs);
  if (previous.value <= 0) return absent("non-positive-baseline", refs);
  return present((current.value / previous.value - 1) * 100, refs, combine(current.caution, previous.caution, caution));
}

export function margin(revenue: Metric, profit: Metric): Metric {
  const refs = mergeRefs(revenue.refs, profit.refs);
  if (revenue.value === null || profit.value === null) return absent(revenue.reason ?? profit.reason ?? "missing", refs);
  if (revenue.value <= 0) return absent("non-positive-baseline", refs);
  return present(profit.value / revenue.value * 100, refs, combine(revenue.caution, profit.caution));
}

function profitChange(current: Metric, previous: Metric | undefined, canCompare: boolean): Metric<Money> {
  const refs = mergeRefs(current.refs, previous?.refs ?? []);
  if (current.value === null) return absent(current.reason ?? "missing", refs);
  if (!previous || previous.value === null) return absent("no-baseline", refs);
  if (!canCompare) return absent("not-comparable", refs);
  const difference = current.value - previous.value;
  return Number.isSafeInteger(difference) ? present(difference, refs, combine(current.caution, previous.caution)) : absent("invalid", refs);
}

/** Explicit scenario IDs only. Multiple alternatives for one record are rejected as ambiguous. */
export function deriveView(story: CompanyStory, scenarioIds: readonly string[] = []): StoryView {
  const options = new Map(story.scenarios.map(s => [s.id, s]));
  const chosen = new Map<number, UnitScenario[]>();
  const rejected: string[] = [];
  for (const id of new Set(scenarioIds)) {
    const scenario = options.get(id);
    if (!scenario) { rejected.push(id); continue; }
    const sameRecord = chosen.get(scenario.ref.index);
    if (sameRecord) sameRecord.push(scenario); else chosen.set(scenario.ref.index, [scenario]);
  }
  const flaggedYears = new Set(story.issues.filter(i => i.code === "REVENUE_OUTLIER" || i.code === "SUSPECTED_UNIT").map(i => i.financialYear));
  const applied: string[] = [];
  const base: (YearRecord & { scenario: UnitScenario | null })[] = story.years.map(y => {
    const candidates = y.selected ? chosen.get(y.selected.ref.index) ?? [] : [];
    if (candidates.length > 1) rejected.push(...candidates.map(s => s.id));
    const scenario = candidates.length === 1 ? candidates[0]! : null;
    if (scenario) {
      applied.push(scenario.id);
      const caution = "Assumed unit interpretation; not verified.";
      return { ...y, scenario, revenue: present(scenario.adjustedRevenue, [scenario.ref], caution), profit: present(scenario.adjustedProfit, [scenario.ref], caution) };
    }
    if (flaggedYears.has(y.financialYear)) {
      const caution = "As filed; unusual revenue observation requires review.";
      return { ...y, scenario: null, revenue: { ...y.revenue, caution }, profit: { ...y.profit, caution } };
    }
    return { ...y, scenario: null };
  });
  const years: FinancialYearView[] = base.map((y, i) => {
    const previous = base[i - 1];
    const adjacent = previous && y.startYear - previous.startYear === 1 ? previous : undefined;
    const canCompare = !!adjacent && comparable(y, adjacent);
    const periodCaution = adjacent?.partialFirstYear || y.partialFirstYear ? "The first accounting period may be shorter." : undefined;
    const lossCaution = adjacent && adjacent.profit.value !== null && adjacent.profit.value > 0 && y.profit.value !== null && y.profit.value < 0
      ? "Transition from profit to loss; use absolute change and loss label." : undefined;
    return {
      ...y,
      revenueGrowth: growth(y.revenue, adjacent?.revenue, canCompare, periodCaution),
      profitGrowth: growth(y.profit, adjacent?.profit, canCompare, combine(periodCaution, lossCaution)),
      profitChange: profitChange(y.profit, adjacent?.profit, canCompare),
      profitMargin: margin(y.revenue, y.profit),
    };
  });
  return { years, appliedScenarioIds: applied, unresolvedScenarioIds: rejected, latestReported: years.findLast(y => y.selected && (y.revenue.value !== null || y.profit.value !== null)) ?? null };
}

export function cagr(view: StoryView, fromYear: string, toYear: string, field: "revenue" | "profit" = "revenue"): Metric {
  const start = view.years.find(y => y.financialYear === fromYear);
  const end = view.years.find(y => y.financialYear === toYear);
  if (!start || !end) return absent("missing");
  const a = start[field], b = end[field], refs = mergeRefs(a.refs, b.refs);
  const periods = end.startYear - start.startYear;
  if (a.value === null || b.value === null) return absent(a.reason ?? b.reason ?? "missing", refs);
  if (periods <= 0 || !comparable(start, end) || start.partialFirstYear || end.partialFirstYear) return absent("not-comparable", refs);
  if (a.value <= 0 || b.value <= 0) return absent("non-positive-baseline", refs);
  const availableIntermediate = view.years.filter(y => y.startYear > start.startYear && y.startYear < end.startYear && y[field].value !== null && comparable(start, y)).length;
  const caution = combine(a.caution, b.caution, availableIntermediate < periods - 1
    ? "Endpoint CAGR across missing or non-comparable intermediate periods; does not establish year-by-year performance." : undefined);
  return present((Math.pow(b.value / a.value, 1 / periods) - 1) * 100, refs, caution);
}

export function amountInUnit(paise: Money | null, unit: Unit): number | null {
  return paise === null ? null : paise / UNIT_FACTORS[unit];
}

/** Indian grouping and exact paise-to-unit formatting, with display rounding only. */
export function formatMoney(paise: Money | null, unit: Unit = "lakhs", decimals = 2): string {
  if (paise === null || !Number.isSafeInteger(paise) || !Number.isInteger(decimals) || decimals < 0 || decimals > 9) return "—";
  const sign = paise < 0 ? "−" : "";
  const magnitude = BigInt(Math.abs(paise)), divisor = BigInt(UNIT_FACTORS[unit]), scale = 10n ** BigInt(decimals);
  const rounded = (magnitude * scale + divisor / 2n) / divisor;
  const integer = rounded / scale;
  const fraction = decimals ? "." + String(rounded % scale).padStart(decimals, "0") : "";
  const suffix = unit === "lakhs" ? " L" : unit === "crores" ? " Cr" : "";
  return `${sign}₹${integer.toLocaleString("en-IN")}${fraction}${suffix}`;
}
