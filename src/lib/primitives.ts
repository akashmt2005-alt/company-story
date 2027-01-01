import type { Metric, MissingReason, Money, SourceRef, Unit } from "../types/story";

export const UNIT_FACTORS: Readonly<Record<Unit, number>> = {
  rupees: 100, lakhs: 10_000_000, crores: 1_000_000_000,
};
export const present = <T>(value: T, refs: readonly SourceRef[] = [], caution?: string): Metric<T> =>
  ({ value, refs, ...(caution ? { caution } : {}) });
export const absent = <T = number>(reason: MissingReason, refs: readonly SourceRef[] = []): Metric<T> =>
  ({ value: null, reason, refs });
export const object = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);
export const string = (v: unknown): string | null =>
  typeof v === "string" && v.trim() ? v.trim() : null;
export const count = (v: unknown): number | null =>
  typeof v === "number" && Number.isSafeInteger(v) && v >= 0 ? v : null;

export function parseUnit(v: unknown): Unit | null {
  if (typeof v !== "string") return null;
  const key = v.trim().toLowerCase();
  return key === "rupees" || key === "lakhs" || key === "crores" ? key : null;
}

/** Convert decimal representation without binary floating-point money multiplication.
 *  Reject sub-paise precision and values beyond JS safe-integer paise rather than round.
 *  JSON numeric text is retained in sourceText; unsafe numbers are rejected.
 */
export function toPaise(v: unknown, unit: Unit): Money | null {
  if (typeof v !== "number" || !Number.isFinite(v) || Math.abs(v) > Number.MAX_SAFE_INTEGER) return null;
  const match = /^(-?)(\d+)(?:\.(\d+))?(?:e([+-]?\d+))?$/i.exec(String(v));
  if (!match) return null;
  const fraction = match[3] ?? "";
  const exponent = Number(match[4] ?? 0) - fraction.length;
  const scale = String(UNIT_FACTORS[unit]).length - 1;
  const shift = exponent + scale;
  let amount = BigInt((match[2] ?? "0") + fraction);
  if (amount === 0n) return 0;
  if (shift > 16 || shift < -32) return null;
  if (shift >= 0) amount *= 10n ** BigInt(shift);
  else {
    const divisor = 10n ** BigInt(-shift);
    if (amount % divisor !== 0n) return null;
    amount /= divisor;
  }
  if (amount > BigInt(Number.MAX_SAFE_INTEGER)) return null;
  return Number(match[1] === "-" ? -amount : amount);
}

export function monetary(v: unknown, unit: Unit | null, ref: SourceRef): Metric<Money> {
  if (v === null || v === undefined) return absent("missing", [ref]);
  if (!unit) return absent("unsupported-unit", [ref]);
  const money = toPaise(v, unit);
  return money === null ? absent("invalid", [ref]) : present(money, [ref]);
}

/** The supported slash convention is explicitly Indian DD/MM/YYYY. No rollover or Date.parse. */
export function parseDate(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const a = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v);
  const b = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(v);
  if (!a && !b) return null;
  const y = Number(a ? a[1] : b?.[3]);
  const m = Number(a ? a[2] : b?.[2]);
  const d = Number(a ? a[3] : b?.[1]);
  if (y < 1000 || y > 9999 || m < 1 || m > 12 || d < 1) return null;
  const monthDays = [31, y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  if (d > (monthDays[m - 1] ?? 0)) return null;
  return [String(y), String(m).padStart(2, "0"), String(d).padStart(2, "0")].join("-");
}

export const yearLabel = (start: number): string => `${start}-${String((start + 1) % 100).padStart(2, "0")}`;
export const yearStart = (fy: string): number => Number(fy.slice(0, 4));
export function parseYear(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const m = /^(\d{4})[-–](\d{2}|\d{4})$/.exec(v.trim());
  if (!m) return null;
  const y = Number(m[1]), end = m[2]!;
  if (y < 1000 || y > 9998 || Number(end) !== (end.length === 4 ? y + 1 : (y + 1) % 100)) return null;
  return yearLabel(y);
}
export function dateYear(date: string | null): string | null {
  if (!date) return null;
  const start = Number(date.slice(0, 4)) - (Number(date.slice(5, 7)) < 4 ? 1 : 0);
  return start >= 1000 && start <= 9998 ? yearLabel(start) : null;
}

/** Stable canonical representation for parsed JSON values. Only known deterministic formatting is normalized. */
export function canonical(v: unknown): string {
  if (Array.isArray(v)) return "[" + v.map(canonical).join(",") + "]";
  if (object(v)) return "{" + Object.keys(v).sort().map(k => JSON.stringify(k) + ":" + canonical(v[k])).join(",") + "}";
  return JSON.stringify(v);
}
export function freezeJson<T>(v: T): T {
  // Iterative traversal avoids recursion on valid, deeply nested JSON.
  const stack: unknown[] = [v];
  while (stack.length) {
    const next = stack.pop();
    if (next && typeof next === "object" && !Object.isFrozen(next)) {
      Object.freeze(next);
      for (const child of Object.values(next)) stack.push(child);
    }
  }
  return v;
}
