import { type Dataset, type Filing, type Account, parseFiling } from './schema'
import { fy, paise, compact, total, dateLabel, change } from './values'

export type Status = 'Review' | 'Resolved' | 'Information'
export interface Issue {
  code: string
  title: string
  status: Status
  detail: string
  rows: number[]
  year?: number
}
export type Point = {
  year: number
  account?: Account
  revenue: number | null
  profit: number | null
  suspect: boolean
  adjusted: boolean
  revised: boolean
  blocked: boolean
}
function bucket<T, K>(list: T[], key: (item: T) => K) {
  const groups = new Map<K, T[]>()
  list.forEach((v) => {
    const k = key(v)
    if (!groups.has(k)) groups.set(k, [])
    groups.get(k)!.push(v)
  })
  return groups
}
const indices = (rows: Filing[]) => rows.map((f) => f.index)
const annual = (row: Filing) => row.form === 'Accounts' || row.form === 'Annual return'
const cmp = (a: Filing, b: Filing) => a.iso.localeCompare(b.iso) || a.index - b.index
const byYear = (a: Filing, b: Filing) => a.year - b.year || cmp(a, b)
function sameRecord(raw: unknown, iso: string) {
  const record = { ...(raw as object), filed: iso }
  return JSON.stringify(Object.entries(record).sort(([a], [b]) => a.localeCompare(b)))
}
// Hypothesis only. Require two adjacent, positive, materially larger comparators.
// No automatic changes to the as-filed series.
function likelyCrores(a: Account, prev?: Account, next?: Account) {
  if (a.unit !== 'lakhs' || a.revenue <= 0 || !prev || !next) return false
  if (![prev, next].some((s) => s.unit === 'crores')) return false
  if (
    ![prev, next].every((s) => {
      const ratio = paise(s.revenue, s.unit) / paise(a.revenue, a.unit)
      return ratio >= 40 && ratio <= 250
    })
  )
    return false
  try {
    paise(a.revenue, 'crores')
    paise(a.profit, 'crores')
    return true
  } catch {
    return false
  }
}
export function review(data: Dataset) {
  const issues: Issue[] = []
  function log(
    code: string,
    title: string,
    status: Status,
    detail: string,
    rows: number[],
    year?: number,
  ) {
    issues.push({ code, title, status, detail, rows, year })
  }
  const valid: Filing[] = []
  data.filings.forEach((v, i) => {
    try {
      valid.push(parseFiling(v, i))
    } catch (e) {
      log(
        'invalid',
        'Invalid filing · row ' + (i + 1),
        'Review',
        (e as Error).message + ' Excluded from calculations. The original row is preserved.',
        [i],
      )
    }
  })
  const normalized = valid.filter((r) => r.iso !== r.filed)
  if (normalized.length)
    log(
      'dates',
      'Date format standardized',
      'Resolved',
      'Converted unambiguous DD/MM/YYYY dates to YYYY-MM-DD before comparing or sorting records. ' +
        normalized
          .slice(0, 3)
          .map((r) => r.filed + ' → ' + r.iso)
          .join(', ') +
        '.',
      indices(normalized),
    )
  const unique: Filing[] = []
  const blocked = new Set<number>()
  for (const [id, group] of bucket(valid, (r) => r.id)) {
    const first = group[0]
    if (group.length > 1) {
      const keys = new Set(group.map((f) => sameRecord(data.filings[f.index], f.iso)))
      if (keys.size > 1) {
        log(
          'conflict',
          'Conflicting ID · ' + id,
          'Review',
          'These records share an ID but differ after date normalization. All versions are excluded until verified.',
          indices(group),
        )
        group.forEach((r) => {
          if (r.form === 'Accounts') blocked.add(r.year)
        })
        continue
      }
      log(
        'duplicate',
        'Duplicate filing · ' + id,
        'Resolved',
        group.length +
          ' copies agree after date normalization. Counted the first once and retained all source rows.',
        indices(group),
        first.year,
      )
    }
    unique.push(first)
  }
  const disorder = new Set<number>()
  unique.forEach((r, i) => {
    const prev = unique[i - 1]
    if (prev && r.iso < prev.iso) {
      disorder.add(prev.index)
      disorder.add(r.index)
    }
  })
  if (disorder.size)
    log(
      'order',
      'Out-of-order records',
      'Resolved',
      'Sorted by filing date, retaining source order for ties. These rows mark reversals in the input.',
      [...disorder],
    )
  unique.sort(cmp)
  const accounts = unique.filter((f): f is Account => f.form === 'Accounts')
  const returns = unique.filter((f) => f.form === 'Annual return').sort(byYear)
  const events = unique.filter((f) => f.form !== 'Accounts' && f.form !== 'Annual return')
  const dated = unique.filter(annual).sort(byYear)
  const chosen = new Map<number, Account>()
  const revised = new Set<number>()
  for (const [year, group] of bucket(accounts, (a) => a.year)) {
    const latest = group.at(-1)!
    if (group.length > 1) {
      const previous = group.at(-2)!
      if (latest.note?.trim().toLowerCase() !== 'revised' || previous.iso === latest.iso) {
        blocked.add(year)
        log(
          'versions',
          'Conflicting accounts · FY ' + fy(year),
          'Review',
          'Several accounts exist without a clear, later revision. No figures selected.',
          indices(group),
          year,
        )
        continue
      }
      revised.add(year)
      log(
        'revision',
        'Revised accounts · FY ' + fy(year),
        'Resolved',
        latest.id +
          ' is explicitly marked Revised and dated later. Revenue changed from ' +
          compact(paise(previous.revenue, previous.unit)) +
          ' to ' +
          compact(paise(latest.revenue, latest.unit)) +
          ' and profit from ' +
          compact(paise(previous.profit, previous.unit)) +
          ' to ' +
          compact(paise(latest.profit, latest.unit)) +
          '. Prior versions are retained.',
        indices(group),
        year,
      )
    }
    chosen.set(year, latest)
  }
  const missingReturns: number[] = []
  const annualYears = new Set(returns.map((r) => r.year))
  const series: Point[] = []
  const first = dated[0]?.year,
    last = dated.at(-1)?.year
  if (first != null && last != null && last - first > 500)
    throw Error('Reporting span exceeds 501 financial years. Check financial_year values.')
  for (let year = first; year <= last!; year++) {
    if (!annualYears.has(year)) missingReturns.push(year)
    const a = chosen.get(year),
      prev = chosen.get(year - 1),
      next = chosen.get(year + 1)
    const suspect = !!a && likelyCrores(a, prev, next)
    if (a && suspect)
      log(
        'units',
        'Suspected unit mismatch',
        'Review',
        'FY ' +
          fy(year) +
          ' reports ' +
          compact(paise(a.revenue, a.unit)) +
          ' revenue and ' +
          compact(paise(a.profit, a.unit)) +
          ' profit. Neighbouring revenues are ' +
          compact(paise(prev!.revenue, prev!.unit)) +
          ' and ' +
          compact(paise(next!.revenue, next!.unit)) +
          '. Interpreting both fields as crores gives ' +
          compact(paise(a.revenue, 'crores')) +
          ' revenue and ' +
          compact(paise(a.profit, 'crores')) +
          ' profit. This is an unverified assumption.',
        [a.index, prev!.index, next!.index],
        year,
      )
    if (!a && !blocked.has(year))
      log(
        'gap',
        'Missing accounts',
        'Review',
        'FY ' +
          fy(year) +
          ' has no usable accounts in this file. We leave a gap and omit growth across it. This does not establish a failure to file.',
        [...(prev ? [prev.index] : []), ...(next ? [next.index] : [])],
        year,
      )
    series.push({
      year,
      account: a,
      revenue: a ? paise(a.revenue, a.unit) : null,
      profit: a ? paise(a.profit, a.unit) : null,
      suspect,
      revised: revised.has(year),
      blocked: blocked.has(year),
      adjusted: false,
    })
  }
  const loans = events.filter((e) => e.form === 'Loan registered' || e.form === 'Loan repaid')
  for (const group of bucket(loans, (l) =>
    JSON.stringify([l.lender.toLowerCase(), l.amount_inr]),
  ).values()) {
    const registration = group.find((l) => l.form === 'Loan registered')
    const paid = group.find((l) => l.form === 'Loan repaid')
    if (registration && paid && registration.iso > paid.iso) {
      const days = (Date.parse(registration.iso) - Date.parse(paid.iso)) / 86400000
      log(
        'loan',
        'Loan date conflict',
        'Review',
        paid.lender +
          ' repayment of ' +
          compact(paise(paid.amount_inr)) +
          ' was filed on ' +
          dateLabel(paid.iso) +
          ', ' +
          days +
          ' days before registration on ' +
          dateLabel(registration.iso) +
          '. Without a charge ID, we cannot confirm a match or determine the outstanding balance.',
        indices(group),
        paid.year,
      )
    }
  }
  if (loans.length)
    log(
      'balance',
      'Loan balances unverified',
      'Information',
      'Registration and repayment are shown separately. Matching amounts and lender names alone cannot establish the balance or the loan identity.',
      indices(loans),
    )
  const incorp = events.find((f) => f.form === 'Incorporation')
  const allotments = events.filter((f) => f.form === 'Share allotment')
  const raised = total(allotments.map((a) => paise(a.raised_inr)))
  if (allotments.length)
    log(
      'capital',
      'Capital and equity proceeds',
      raised == null ? 'Review' : 'Information',
      'Sum only share allotment proceeds for equity raised. Initial capital is separate. Face values and ownership data are unavailable.' +
        (raised == null ? ' The total exceeds the safe numeric range and was withheld.' : ''),
      indices([...(incorp ? [incorp] : []), ...allotments]),
    )
  const directors = events.filter((f) => f.form === 'Director joined' || f.form === 'Director left')
  if (directors.length || incorp)
    log(
      'board',
      'Director identity and dates',
      'Information',
      'Changes sharing a filing date are grouped. Names are shown as reported. The data cannot establish an exact handover, verified identity or current board.',
      indices([...(incorp ? [incorp] : []), ...directors]),
    )
  if (missingReturns.length)
    log(
      'returns',
      'Incomplete annual returns',
      'Information',
      'No return supplied for ' +
        missingReturns.map(fy).join(', ') +
        '. Shareholder counts are shown only for their reported years. No ownership change is inferred.',
      indices(returns),
    )
  if (dated.length)
    log(
      'periods',
      'Reporting year vs filing date',
      'Information',
      'Accounts and annual returns use their stated FY. The date shown on each source is its filing date. A different calendar year does not establish a late filing.',
      indices(dated),
    )
  const grouped = events.filter((e) => e.financial_year == null)
  if (grouped.length)
    log(
      'derived',
      'Events without a financial year',
      'Resolved',
      'Grouped by the April–March year of filing. The original financial_year stays empty. Filing dates may differ from effective dates.',
      indices(grouped),
    )
  if (accounts.length)
    log(
      'money',
      'Currency normalization',
      'Resolved',
      'Converted rupees, lakhs (×1,00,000) and crores (×1,00,00,000) into integer paise. Explicit INR fields are rupees. Display units never change the underlying figures.',
      indices(
        valid.filter((r) => !['Director joined', 'Director left', 'Annual return'].includes(r.form)),
      ),
    )
  const losses = [...chosen.values()].filter((a) => a.profit < 0)
  if (losses.length)
    log(
      'loss',
      'Reported losses',
      'Information',
      'Negative profits are valid. Losses appear below zero. Profit growth is omitted when the base is non-positive or profit turns negative.',
      indices(losses),
    )
  if (incorp && chosen.has(incorp.year) && !incorp.iso.endsWith('04-01'))
    log(
      'partial',
      'Partial incorporation year',
      'Information',
      'The incorporation filing falls partway through FY ' +
        fy(incorp.year) +
        '. First-year results may cover fewer months and are not annualized.',
      [incorp.index, chosen.get(incorp.year)!.index],
    )
  if (data.filings.length)
    log(
      'scope',
      'Source and coverage',
      'Information',
      'Based solely on the loaded JSON. No independent MCA verification, statutory compliance assessment or guarantee of completeness. Profit is shown as supplied.' +
        (data.note ? ' Source note — ' + data.note : ''),
      [],
    )
  const priority = (i: Issue) =>
    i.code === 'units'
      ? -3
      : i.code === 'gap'
        ? -2
        : i.code === 'loan'
          ? -1
          : ['Review', 'Resolved', 'Information'].indexOf(i.status)
  issues.sort((a, b) => priority(a) - priority(b))
  const timeline = bucket([...events, ...returns, ...chosen.values()].sort(cmp), (r) => r.year)
  for (const p of series) if (!timeline.has(p.year)) timeline.set(p.year, [])
  return {
    data,
    issues,
    series,
    incorp,
    allotments,
    raised,
    directors,
    loans,
    returns,
    unique,
    timeline,
    years: [...timeline.keys()].sort((a, b) => a - b),
  }
}
export type Report = ReturnType<typeof review>
export function project(report: Report, corrected: boolean) {
  const points = report.series.map((p) => {
    if (!corrected || !p.suspect || !p.account) return p
    return {
      ...p,
      adjusted: true,
      revenue: paise(p.account.revenue, 'crores'),
      profit: paise(p.account.profit, 'crores'),
    }
  })
  return points.map((p, i) => ({
    ...p,
    affectedGrowth: p.suspect || !!points[i - 1]?.suspect,
    growth: change(p.revenue, points[i - 1]?.revenue ?? null),
    profitGrowth: change(p.profit, points[i - 1]?.profit ?? null),
  }))
}
export type Projected = ReturnType<typeof project>[number]
