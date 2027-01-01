import type { Filing, Unit, UnitScenario, YearRecord } from "../types/story";
import { object, string, toPaise } from "./primitives";
import type { ReportIssue } from "./normalize";

export interface AnalysisPolicy {
  /** Both observed neighbours must differ by this factor. Screening heuristic only. */
  readonly anomalyFactor: number;
  /** Hypothetical amounts must fit within this factor of both neighbouring observations. */
  readonly scenarioFitFactor: number;
}
export const DEFAULT_POLICY: AnalysisPolicy = Object.freeze({ anomalyFactor: 10, scenarioFitFactor: 3 });
const units: readonly Unit[] = ["rupees", "lakhs", "crores"];

export function detectScenarios(years: readonly YearRecord[], report: ReportIssue, policy: AnalysisPolicy): UnitScenario[] {
  const scenarios: UnitScenario[] = [];
  for (let i = 1; i + 1 < years.length; i++) {
    const previous = years[i - 1]!, current = years[i]!, next = years[i + 1]!;
    const r = current.selected, p = previous.selected, n = next.selected;
    if (!r || !p || !n || !r.unit || p.scope !== r.scope || n.scope !== r.scope ||
        current.startYear - previous.startYear !== 1 || next.startYear - current.startYear !== 1) continue;
    const a = previous.revenue.value, b = current.revenue.value, c = next.revenue.value;
    if (a === null || b === null || c === null || a <= 0 || b <= 0 || c <= 0) continue;
    const low = a / b >= policy.anomalyFactor && c / b >= policy.anomalyFactor;
    const high = b / a >= policy.anomalyFactor && b / c >= policy.anomalyFactor;
    if (!low && !high) continue;
    report({ code: "REVENUE_OUTLIER", severity: "high", kind: "suspected", refs: [p.ref, r.ref, n.ref], financialYear: current.financialYear, message: "An isolated revenue observation differs substantially from both adjacent years.", handling: "Preserve reported values. A genuine business change remains possible." });
    const profit = current.profit.value, priorProfit = previous.profit.value, nextProfit = next.profit.value;
    if (profit === null || priorProfit === null || nextProfit === null || profit <= 0 || priorProfit <= 0 || nextProfit <= 0 || !object(r.original)) continue;
    const near = (x: number, y: number): boolean => x / y <= policy.scenarioFitFactor && y / x <= policy.scenarioFitFactor;
    for (const assumedUnit of units) {
      if (assumedUnit === r.unit) continue;
      const adjustedRevenue = toPaise(r.original.revenue, assumedUnit);
      const adjustedProfit = toPaise(r.original.profit, assumedUnit);
      if (adjustedRevenue === null || adjustedProfit === null || adjustedRevenue <= 0 || adjustedProfit <= 0 ||
          !near(adjustedRevenue, a) || !near(adjustedRevenue, c) || !near(adjustedProfit, priorProfit) || !near(adjustedProfit, nextProfit)) continue;
      scenarios.push({ id: `unit:${r.ref.index}:${assumedUnit}`, ref: r.ref, financialYear: current.financialYear, originalUnit: r.unit, assumedUnit,
        originalRevenue: b, originalProfit: profit, adjustedRevenue, adjustedProfit,
        evidence: `Changing the declared unit from ${r.unit} to ${assumedUnit} puts both monetary amounts within the configured factor of neighbouring years. Not independently verified; a real financial change is possible.` });
    }
    if (scenarios.some(s => s.ref.index === r.ref.index))
      report({ code: "SUSPECTED_UNIT", severity: "critical", kind: "suspected", refs: [p.ref, r.ref, n.ref], financialYear: current.financialYear, message: "A different monetary denomination is a plausible but unverified explanation for the outlier.", handling: "Default as filed. Offer explicitly labelled alternative scenarios; never overwrite original records." });
  }
  return scenarios;
}

/** Compare only candidate similarities; never establish loan identity or compute outstanding debt. */
export function flagLoanChronology(records: readonly Filing[], report: ReportIssue): void {
  const buckets = new Map<string, { repaid: Filing[]; registered: Filing[] }>();
  for (const r of records) {
    if (r.status !== "included" || (r.form !== "Loan registered" && r.form !== "Loan repaid") || !r.date || !r.lender || r.eventAmount.value === null || r.eventAmount.value <= 0) continue;
    const raw = object(r.original) ? r.original : {};
    // Distinct explicit identifiers are never treated as similar loan candidates.
    const k = JSON.stringify([r.lender.toLowerCase(), r.eventAmount.value, string(raw.loan_id), string(raw.charge_id)]);
    let bucket = buckets.get(k);
    if (!bucket) { bucket = { repaid: [], registered: [] }; buckets.set(k, bucket); }
    (r.form === "Loan repaid" ? bucket.repaid : bucket.registered).push(r);
  }
  for (const { repaid, registered } of buckets.values()) {
    if (!repaid.length || !registered.length) continue;
    const earliestRepayment = repaid.reduce((a,b) => a.date! <= b.date! ? a : b);
    const latestRegistration = registered.reduce((a,b) => a.date! >= b.date! ? a : b);
    if (earliestRepayment.date! < latestRegistration.date!)
      report({ code: "POSSIBLE_LOAN_CHRONOLOGY", severity: "high", kind: "suspected", refs: [...repaid.filter(r => r.date! < latestRegistration.date!), ...registered.filter(r => r.date! > earliestRepayment.date!)].map(r => r.ref),
        message: "A repayment filing predates a registration with matching lender and amount; loan identity is not established.",
        handling: "Keep independent events. Do not infer repayment of a particular loan or outstanding debt." });
  }
}
