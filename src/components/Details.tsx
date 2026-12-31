import { useState, useRef, useEffect, type ReactNode } from 'react'
import {
  X,
  FileJson,
  Info,
  ChevronDown,
  ChevronRight,
  Search,
  ArrowUpDown,
  CalendarRange,
  Landmark,
  Users,
  Building2,
  Layers3,
  ChartColumn,
  FileText,
} from 'lucide-react'
import { type Report, type Issue, type Projected } from '../domain/engine'
import { type Filing } from '../domain/schema'
import { fy, dateLabel, compact, fmt, money, type Display } from '../domain/values'
import type { Inspect } from './Overview'

export function Modal({
  title,
  close,
  children,
}: {
  title: string
  close: () => void
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = ref.current!
    el.showModal()
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      el.close()
      document.body.style.overflow = prev
    }
  }, [])
  return (
    <dialog
      aria-labelledby="dialog-title"
      ref={ref}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) close()
      }}
    >
      <div className="dialog-scroll">
        <div className="modal-head flex items-center justify-between gap-3">
          <h2 id="dialog-title">{title}</h2>
          <button onClick={close} className="iconBtn" aria-label="Close">
            <X size={21} />
          </button>
        </div>
        <div className="modal-body">{children}</div>
      </div>
    </dialog>
  )
}
const id = (r: Report, n: number) => {
  const raw = r.data.filings[n]
  return raw && typeof raw === 'object' && 'id' in raw && typeof raw.id === 'string'
    ? raw.id
    : 'Row ' + (n + 1)
}
function status(i: Issue, corrected: boolean) {
  return i.code === 'units' && corrected ? 'Assumption applied' : i.status
}
export function Evidence({
  r,
  item,
  corrected,
  toggle,
}: {
  r: Report
  item: Issue
  corrected: boolean
  toggle: () => void
}) {
  const [limit, setLimit] = useState(10)
  const isUnit = item.code === 'units'
  return (
    <>
      <span className={'badge ' + item.status}>{status(item, corrected)}</span>
      <p className="reading">{item.detail}</p>
      {isUnit && (
        <div className="evidence-note">
          <p>
            Flagged because each adjacent year reports 40–250 times this revenue and at least one uses
            crores. This pattern alone cannot establish an error.
          </p>
          <button className="link mt-3" onClick={toggle}>
            {corrected ? 'Use as-filed figures' : 'Preview assumed correction'} for all flagged years
          </button>
        </div>
      )}
      {!!item.rows.length && (
        <>
          <h3 className="mb-3 flex items-center gap-2">
            <FileJson size={17} />
            {item.code === 'gap' ? 'Neighbouring filings' : 'Original records'} ({item.rows.length})
          </h3>
          {item.rows.slice(0, limit).map((n) => (
            <details key={n} open={item.rows.length <= 3} className="raw">
              <summary>
                {id(r, n)} · Source row {n + 1}
              </summary>
              <pre>{JSON.stringify(r.data.filings[n], null, 2)}</pre>
            </details>
          ))}
          {item.rows.length > limit && (
            <button className="link" onClick={() => setLimit(limit + 20)}>
              Show more records
            </button>
          )}
        </>
      )}
    </>
  )
}
export function Audit({ r, open, corrected }: { r: Report; open: Inspect; corrected: boolean }) {
  const [filter, setFilter] = useState('All'),
    [search, setSearch] = useState(''),
    [limit, setLimit] = useState(10)
  const filtered = r.issues.filter(
    (i) =>
      (filter === 'All' || i.status === filter) &&
      (!search ||
        [i.title, i.detail, ...i.rows.map((n) => id(r, n))]
          .join(' ')
          .toLowerCase()
          .includes(search.toLowerCase())),
  )
  return (
    <section className="card lower" id="quality">
      <div className="lower-head">
        <h2>Data quality &amp; audit log</h2>
        <button
          className="link flex gap-2 items-center"
          onClick={() =>
            open({
              title: 'Source filings',
              code: 'raw',
              detail:
                'All original rows in input order. Rows may include duplicates, superseded statements and invalid data.',
              rows: r.data.filings.map((_, i) => i),
              status: 'Information',
            })
          }
        >
          <FileJson size={16} />
          All {r.data.filings.length} records
        </button>
      </div>
      <p className="muted text-sm mb-5">
        {r.data.filings.length} source rows · {r.unique.length} distinct valid filings ·{' '}
        {r.series.filter((p) => p.account).length} years of accounts
      </p>
      <div className="filters">
        <label className="search flex gap-2 items-center">
          <Search size={16} />
          <input
            value={search}
            type="search"
            placeholder="Find an issue or filing ID"
            aria-label="Search audit log"
            onChange={(e) => {
              setSearch(e.target.value)
              setLimit(10)
            }}
          />
        </label>
        <select
          aria-label="Filter audit status"
          onChange={(e) => {
            setFilter(e.target.value)
            setLimit(10)
          }}
        >
          {['All', 'Review', 'Resolved', 'Information'].map((v) => (
            <option key={v} value={v}>
              {v === 'All' ? 'All statuses' : v}
            </option>
          ))}
        </select>
      </div>
      {filtered.slice(0, limit).map((i, n) => (
        <button className="audit-row" onClick={() => open(i)} key={n}>
          <span className={'badge ' + i.status}>{status(i, corrected)}</span>
          <span>
            <b>{i.title}</b>
            <span className="block">{i.detail}</span>
          </span>
          <small>
            {i.rows
              .slice(0, 3)
              .map((n) => id(r, n))
              .join(' · ')}{' '}
            {i.rows.length > 3 ? ' +' + (i.rows.length - 3) : ''}
          </small>
          <ChevronRight size={17} />
        </button>
      ))}
      {!filtered.length && <div className="empty">No entries match this filter.</div>}
      {filtered.length > limit && (
        <button className="more" onClick={() => setLimit(limit + 20)}>
          Show more entries ({filtered.length - limit})
        </button>
      )}
    </section>
  )
}

function describe(f: Filing, p?: Projected, unit: Display = 'crores') {
  switch (f.form) {
    case 'Incorporation':
      return (
        'Incorporated with ' +
        compact(f.capital_inr * 100) +
        ' in capital' +
        (f.directors.length ? ' · ' + f.directors.join(' and ') : '')
      )
    case 'Share allotment':
      return 'Raised ' + compact(f.raised_inr * 100) + ' through ' + fmt(f.shares) + ' shares'
    case 'Director left':
      return f.name + ' left the board'
    case 'Director joined':
      return f.name + ' joined the board'
    case 'Loan registered':
    case 'Loan repaid':
      return f.form + ' · ' + compact(f.amount_inr * 100) + ' · ' + f.lender
    case 'Annual return':
      return 'Annual return · ' + fmt(f.shareholders) + ' shareholders'
    case 'Accounts':
      return (
        money(p?.revenue, unit, true) +
        ' revenue · ' +
        money(p?.profit, unit, true) +
        ((p?.profit ?? 0) < 0 ? ' loss' : ' profit')
      )
  }
}
function category(f: Filing) {
  if (f.form.startsWith('Loan')) return 'Loans'
  if (f.form.startsWith('Director')) return 'Directors'
  if (f.form === 'Share allotment') return 'Funding'
  if (f.form === 'Accounts') return 'Financials'
  return f.form
}
export function Timeline({
  r,
  points,
  unit,
  open,
}: {
  r: Report
  points: Projected[]
  unit: Display
  open: Inspect
}) {
  const [filter, setFilter] = useState('All events'),
    [reverse, setReverse] = useState(false),
    [limit, setLimit] = useState(10)
  const [expanded, setExpanded] = useState<Record<number, boolean>>({})
  const map = new Map(points.map((p) => [p.year, p]))
  const alerts = new Map<number, Issue>()
  r.issues
    .filter((i) => i.status === 'Review' && i.code !== 'gap')
    .forEach((i) => i.rows.slice(0, i.code === 'units' ? 1 : undefined).forEach((n) => alerts.set(n, i)))
  function getRows(y: number) {
    return (r.timeline.get(y) ?? []).filter(
      (f) =>
        filter === 'All events' ||
        category(f) === filter ||
        (filter === 'Flagged' && alerts.has(f.index)),
    )
  }
  const years = r.years.filter(
    (y) =>
      getRows(y).length ||
      (['Financials', 'All events', 'Flagged'].includes(filter) && map.has(y) && !map.get(y)?.account),
  )
  if (reverse) years.reverse()
  return (
    <section className="card lower" id="timeline">
      <div className="lower-head">
        <h2>Company timeline</h2>
        <div className="flex items-center flex-wrap gap-3">
          <select
            value={filter}
            aria-label="Filter events"
            onChange={(e) => {
              setFilter(e.target.value)
              setLimit(10)
            }}
          >
            {[
              'All events',
              'Financials',
              'Directors',
              'Funding',
              'Loans',
              'Flagged',
              'Annual return',
              'Incorporation',
            ].map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
          <button className="link inline-flex items-center gap-1.5" onClick={() => setReverse(!reverse)}>
            <ArrowUpDown size={15} />
            {reverse ? 'Newest first' : 'Oldest first'}
          </button>
        </div>
      </div>
      <p className="muted text-sm mb-6">
        Grouped by financial year. Dates show when each record was filed.
      </p>
      {years.slice(0, limit).map((y) => {
        const p = map.get(y),
          rows = getRows(y),
          show = expanded[y] ?? (years.length <= 10 || filter !== 'All events')
        const groups: Filing[][] = []
        rows.forEach((f) => {
          const prior = groups.at(-1)
          if (
            prior &&
            category(f) === 'Directors' &&
            category(prior[0]) === 'Directors' &&
            prior[0].iso === f.iso
          )
            prior.push(f)
          else groups.push([f])
        })
        return (
          <div key={y} className="year">
            <button
              aria-expanded={show}
              className="year-switch"
              onClick={() => setExpanded({ ...expanded, [y]: !show })}
            >
              <span>FY {fy(y)}</span>
              {!show && <small>{rows.length} records</small>}
              {show ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
            </button>
            {show && (
              <div className="entries">
                {groups.map((group) => {
                  const f = group[0],
                    c = category(f),
                    alert = alerts.get(f.index)
                  const Icon =
                    c === 'Financials'
                      ? ChartColumn
                      : c === 'Loans'
                        ? Landmark
                        : c === 'Funding'
                          ? Layers3
                          : c === 'Directors'
                            ? Users
                            : c === 'Incorporation'
                              ? Building2
                              : FileText
                  const description = group.map((e) => describe(e, p, unit)).join(' · ')
                  const revision =
                    f.form === 'Accounts' && p?.revised
                      ? r.issues.find((i) => i.year === y && i.code === 'revision')
                      : undefined
                  return (
                    <button
                      className="entry"
                      key={f.index}
                      onClick={() =>
                        open(
                          alert ||
                            revision || {
                              code: 'filing',
                              title: 'FY ' + fy(y) + ' · ' + f.form,
                              status: 'Information',
                              detail: description,
                              rows: group.map((e) => e.index),
                            },
                        )
                      }
                    >
                      <Icon size={17} />
                      <span>
                        {description}
                        {(alert || revision) && (
                          <small className={alert ? 'warn' : ''}>
                            {' '}
                            {p?.adjusted && f.form === 'Accounts'
                              ? 'Assumption applied'
                              : alert
                                ? 'Review'
                                : 'Revised'}
                          </small>
                        )}
                      </span>
                      <small>
                        {dateLabel(f.iso)} · {group.map((e) => e.id).join(' / ')}
                      </small>
                    </button>
                  )
                })}
                {p && !p.account && (
                  <span className="entry warn">
                    <CalendarRange size={17} />
                    {p.blocked ? 'Conflicting accounts' : 'Accounts unavailable'}
                  </span>
                )}
              </div>
            )}
          </div>
        )
      })}
      {!years.length && (
        <p className="empty">
          <Info size={16} className="inline" /> No matching events.
        </p>
      )}
      {years.length > limit && (
        <button className="more" onClick={() => setLimit(limit + 10)}>
          Show more years ({years.length - limit})
        </button>
      )}
    </section>
  )
}
