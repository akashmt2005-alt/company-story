import {
  TrendingUp,
  Wallet,
  Percent,
  Layers3,
  Landmark,
  CalendarDays,
  ArrowRight,
  ChevronRight,
  TriangleAlert,
  Database,
  FileText,
  ChartNoAxesCombined,
  BadgeCheck,
  CalendarX2,
} from 'lucide-react'
import { fy, fmt, compact, dateLabel, money, type Display } from '../domain/values'
import { type Report, type Issue, type Projected } from '../domain/engine'
import { Artwork } from './Artwork'

export type Inspect = (item: Issue) => void
export function Overview({
  r,
  points,
  unit,
  source,
}: {
  r: Report
  points: Projected[]
  unit: Display
  source: string
}) {
  const last = points.findLast((p) => p.account)
  const early = points.find((p) => p.account)
  const ratio =
    last?.revenue && last.profit != null ? fmt((last.profit / last.revenue) * 100, 2, 2) + '%' : '—'
  const fyTime = last ? 'FY ' + fy(last.year) + (last.adjusted ? ' · Assumed' : '') : 'Unavailable'
  const issueYear = points.find((p) => p.adjusted)
  const tiles = [
    {
      title: 'Revenue',
      value: money(last?.revenue, unit, true),
      foot: fyTime,
      icon: TrendingUp,
      color: 'purple',
    },
    {
      title: 'Profit',
      value: money(last?.profit, unit, true),
      foot: fyTime,
      icon: Wallet,
      color: 'green',
    },
    { title: 'Profit margin', value: ratio, foot: fyTime, icon: Percent, color: 'blue' },
    {
      title: 'Equity raised',
      value: r.raised == null ? '—' : money(r.raised, unit, true),
      foot:
        r.raised == null
          ? 'Unavailable'
          : r.allotments.length === 1
            ? dateLabel(r.allotments[0].iso)
            : fmt(r.allotments.length) + ' allotments',
      icon: Layers3,
      color: 'peach',
    },
  ]
  const loss = points.findLast((p) => (p.profit ?? 0) < 0)
  const rebound = loss && points.find((p) => p.year > loss.year && (p.profit ?? 0) > 0)
  const parts: string[] = []
  const words = (n: number) => compact(n).replace(/ L$/, ' lakh').replace(/ Cr$/, ' crore')
  if (r.incorp) {
    let s =
      'Incorporated in ' +
      r.incorp.iso.slice(0, 4) +
      ' with ' +
      words(r.incorp.capital_inr * 100) +
      ' in capital'
    if (r.raised != null)
      s +=
        ', the company raised ' +
        words(r.raised) +
        (r.allotments.length === 1
          ? ' in ' + r.allotments[0].iso.slice(0, 4)
          : ' through share allotments')
    else s += ' according to the filing'
    parts.push(s + '.')
  } else if (r.raised != null) parts.push('Share allotments raised ' + words(r.raised) + '.')
  if (loss && rebound)
    parts.push(
      'After a ' +
        words(Math.abs(loss.profit!)) +
        ' loss in FY ' +
        fy(loss.year) +
        ', it reported a profit in FY ' +
        fy(rebound.year) +
        '.',
    )
  if (last && early && last.year !== early.year)
    parts.push(
      'Revenue ' +
        (last.revenue! >= early.revenue! ? 'grew' : 'fell') +
        ' from ' +
        words(early.revenue!) +
        ' to ' +
        words(last.revenue!) +
        ' across the period.',
    )
  if (r.directors.length) {
    const left = r.directors.find((d) => d.form === 'Director left'),
      joined = r.directors.find((d) => d.form === 'Director joined')
    parts.push(
      left && joined && left.iso === joined.iso && r.directors.length === 2
        ? left.name + ' left the board and ' + joined.name + ' joined in ' + left.iso.slice(0, 4) + '.'
        : r.directors.length + ' board change' + (r.directors.length > 1 ? 's' : '') + ' reported.',
    )
  }
  const years = r.years
  return (
    <>
      <section className="intro" id="overview">
        <div className="copy">
          <div className="meta flex flex-wrap items-center">
            <span className="source-tag">
              <Database size={13} />
              {source}
            </span>
            <span>
              <FileText size={15} />
              {fmt(r.data.filings.length)} filing{r.data.filings.length === 1 ? '' : 's'}
            </span>
            {years.length > 0 && (
              <span>
                <CalendarDays size={15} />
                FY {fy(years[0])}
                {years.length > 1 ? ' to ' + fy(years.at(-1)!) : ''}
              </span>
            )}
          </div>
          <h1>{r.data.company}</h1>
          <p>{parts.join(' ') || 'Explore the supplied records and check their sources below.'}</p>
          {issueYear && (
            <small className="notice">
              The charts and growth figures use an unverified unit assumption.
            </small>
          )}
        </div>
        {source === 'Sample data' && <Artwork />}
      </section>
      {!!r.data.filings.length && (
        <div className="card metrics grid grid-cols-2 lg:grid-cols-4">
          {tiles.map(({ title, value, foot, icon: Icon, color }) => (
            <div className="metric" key={title}>
              <div className="metric-title flex items-center gap-2">
                <i className={'metricIcon ' + color}>
                  <Icon size={18} />
                </i>
                {title}
              </div>
              <div className={'metric-num ' + (value.startsWith('−') ? 'negative' : '')}>{value}</div>
              <div className="caption">
                {title === 'Equity raised' && r.allotments.length === 1 && r.raised != null
                  ? 'Allotment · ' + dateLabel(r.allotments[0].iso)
                  : foot}
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  )
}
export function Flags({ r, open, corrected }: { r: Report; open: Inspect; corrected: boolean }) {
  const pending = r.issues.filter((i) => i.status === 'Review')

  return (
    <aside className="card flags">
      <div className="flex items-center gap-2.5">
        <TriangleAlert size={20} color="#bf710d" />
        <h2>Needs review</h2>
        <span className="count">{pending.length}</span>
      </div>
      {!pending.length && (
        <div className="empty">
          <BadgeCheck className="mx-auto mb-2" color="teal" />
          No review flags detected in this dataset.
        </div>
      )}
      {pending.slice(0, 3).map((i, n) => {
        const loan =
          i.code === 'loan'
            ? r.loans.find((l) => i.rows.includes(l.index) && l.form === 'Loan registered')
            : undefined
        const Icon =
          i.code === 'units'
            ? ChartNoAxesCombined
            : i.code === 'gap'
              ? CalendarX2
              : i.code === 'loan'
                ? Landmark
                : FileText
        const summary =
          i.code === 'units'
            ? 'FY ' + fy(i.year!) + (corrected ? ' · Using assumed crores' : ' · Lakhs may mean crores')
            : i.code === 'gap'
              ? 'FY ' + fy(i.year!) + ' · No accounts supplied'
              : i.code === 'loan' && loan
                ? compact(loan.amount_inr * 100) + ' repayment filed before registration'
                : i.detail.slice(0, 78) + (i.detail.length > 78 ? '…' : '')
        return (
          <button className="flagItem flex items-center gap-3" key={n} onClick={() => open(i)}>
            <i className="flag-icon">
              <Icon size={18} />
            </i>
            <span className="flex-1">
              <b>{i.title}</b>
              <span className="block">{summary}</span>
            </span>
            <ChevronRight size={17} />
          </button>
        )
      })}
      <a href="#quality" className="view-log link flex items-center justify-center gap-2">
        View audit log <ArrowRight size={16} />
      </a>
    </aside>
  )
}
