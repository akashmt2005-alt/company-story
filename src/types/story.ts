/** Monetary values are safe integer INR paise; null is never a missing-value substitute of zero. */
export type Unit = "rupees" | "lakhs" | "crores";
export type Money = number;
export type JsonObject = Readonly<Record<string, unknown>>;
export type Severity = "info" | "warning" | "high" | "critical";
export type IssueKind = "confirmed" | "suspected" | "valid-event" | "limitation";
export type RecordStatus = "included" | "duplicate" | "superseded" | "conflict" | "invalid" | "unsupported";
export type MissingReason = "missing" | "invalid" | "conflict" | "unsupported-unit" | "no-baseline" | "non-positive-baseline" | "not-comparable";
export interface SourceRef {
  /** Zero-based source array position; IDs may be duplicated or missing. */
  readonly index: number;
  readonly id: string | null;
}
export interface DataIssue {
  readonly code: string;
  readonly severity: Severity;
  readonly kind: IssueKind;
  readonly refs: readonly SourceRef[];
  readonly message: string;
  readonly handling: string;
  readonly financialYear?: string;
}
export interface Metric<T = number> {
  readonly value: T | null;
  readonly reason?: MissingReason;
  readonly refs: readonly SourceRef[];
  readonly caution?: string;
}
export interface Filing {
  readonly ref: SourceRef;
  readonly original: unknown;
  readonly form: string | null;
  readonly date: string | null;
  readonly financialYear: string | null;
  readonly groupYear: string | null;
  readonly scope: string;
  readonly status: RecordStatus;
  readonly unit: Unit | null;
  readonly revenue: Metric<Money>;
  readonly profit: Metric<Money>;
  readonly eventAmount: Metric<Money>;
  readonly shareholders: number | null;
  readonly shares: number | null;
  readonly lender: string | null;
  readonly name: string | null;
  readonly directors: readonly string[];
  readonly revised: boolean;
}
export interface YearRecord {
  readonly financialYear: string;
  readonly startYear: number;
  readonly selected: Filing | null;
  readonly versions: readonly Filing[];
  readonly revenue: Metric<Money>;
  readonly profit: Metric<Money>;
  readonly partialFirstYear: boolean;
  readonly corporateEvents: readonly Filing[];
  readonly annualReturns: readonly Filing[];
}
export interface UnitScenario {
  readonly id: string;
  readonly ref: SourceRef;
  readonly financialYear: string;
  readonly originalUnit: Unit;
  readonly assumedUnit: Unit;
  readonly originalRevenue: Money;
  readonly originalProfit: Money;
  readonly adjustedRevenue: Money;
  readonly adjustedProfit: Money;
  readonly evidence: string;
}
export interface CompanyStory {
  readonly sourceText: string;
  readonly company: string | null;
  readonly note: string | null;
  readonly validInput: boolean;
  readonly records: readonly Filing[];
  readonly years: readonly YearRecord[];
  readonly issues: readonly DataIssue[];
  readonly scenarios: readonly UnitScenario[];
}
export interface FinancialYearView extends YearRecord {
  readonly scenario: UnitScenario | null;
  readonly revenueGrowth: Metric;
  readonly profitGrowth: Metric;
  readonly profitMargin: Metric;
  readonly profitChange: Metric<Money>;
}
export interface StoryView {
  readonly years: readonly FinancialYearView[];
  readonly appliedScenarioIds: readonly string[];
  readonly latestReported: FinancialYearView | null;
  readonly unresolvedScenarioIds: readonly string[];
}
