import { useState } from 'react'
import {
  BarChart,
  Bar,
  ResponsiveContainer,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  ReferenceLine,
  ReferenceArea,
  Cell,
} from 'recharts'
import { ChartNoAxesColumn, Table2, TriangleAlert, ArrowLeft, ArrowRight, Info } from 'lucide-react'
import { fmt, fy, money, scale, pct, type Display } from '../domain/values'
import type { Projected as Point } from '../domain/engine'

type Props = {
  points: Point[]
  unit: Display
  setUnit: (u: Display) => void
  corrected: boolean
  toggle: () => void
  inspect: (p: Point) => void
}
function marker(p: Point) {
  return !p.account
    ? p.blocked
      ? 'Conflict'
      : 'Missing'
    : p.suspect
      ? p.adjusted
        ? 'Assumed'
        : 'Check unit'
      : p.revised
        ? 'Revised'
        : ''
}
const shortYear = (year: number) => fy(year).slice(2)
function Tip({ p, unit }: { p: Point | undefined; unit: Display }) {
  if (!p) return null
  return (
    <div className="tooltip">
      <strong>
        FY {fy(p.year)} {marker(p) && ' · ' + marker(p)}
      </strong>
      {p.account && (
        <>
          <div>
            Revenue <b>{money(p.revenue, unit, true)}</b>
          </div>
          <div>
            Profit <b>{money(p.profit, unit, true)}</b>
          </div>
          <div>
            Revenue YoY <b>{pct(p.growth)}</b>
          </div>
          {p.affectedGrowth && <small className="warn">YoY depends on a disputed unit.</small>}
          <small>
            {p.account.id} · Filed in {p.account.unit}
            <br />
            {fmt(p.account.revenue, 9)} revenue / {fmt(p.account.profit, 9)} profit
          </small>
        </>
      )}
    </div>
  )
}
function Plot({
  points,
  unit,
  field,
  inspect,
}: {
  points: Point[]
  unit: Display
  field: 'revenue' | 'profit'
  inspect: Props['inspect']
}) {
  const isRev = field === 'revenue'
  const rows = points.map((p) => ({
    ...p,
    x: shortYear(p.year),
    v: p[field] == null ? null : p[field] / scale(unit),
  }))
  const max = Math.max(0, ...rows.map((p) => p.v ?? 0)),
    min = Math.min(0, ...rows.map((p) => p.v ?? 0))
  const step = (max - min) / 4 || 1,
    base = 10 ** Math.floor(Math.log10(step))
  const tick = ([1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find((n) => n * base >= step) ?? 10) * base
  const bottom = Math.floor(min / tick),
    top = Math.ceil(max / tick) || (min < 0 ? 0 : 1)
  const ticks = Array.from({ length: top - bottom + 1 }, (_, i) => (bottom + i) * tick)
  const vals = (v: number) =>
    Math.abs(v) >= 100000 || (Math.abs(v) > 0 && Math.abs(v) < 0.001) ? v.toExponential(1) : fmt(v, 4)
  const tone = isRev ? '#6655DF' : '#149985'
  return (
    <div className={'plot ' + field}>
      <div className="plot-label flex items-center gap-2">
        <span style={{ background: tone }} />
        {isRev ? 'Revenue' : 'Profit'}
        {min < 0 && (
          <>
            <span style={{ background: '#e56a63', marginLeft: 8 }} />
            Loss
          </>
        )}
      </div>
      <div className="plot-frame">
        <ResponsiveContainer width="100%" height="100%" minWidth={0}>
          <BarChart
            data={rows}
            margin={{ left: 0, right: 4, top: 12, bottom: 0 }}
            barCategoryGap="20%"
            onClick={(s) => {
              const p = rows[Number(s.activeTooltipIndex ?? -1)]
              if (p) inspect(p)
            }}
          >
            <defs>
              <pattern
                id={'hatch' + field}
                width="6"
                height="6"
                patternUnits="userSpaceOnUse"
                patternTransform="rotate(40)"
              >
                <rect width="6" height="6" fill="#F8F9FC" />
                <path d="M0 0V6" stroke="#e0e3ec" strokeWidth="2" />
              </pattern>
            </defs>
            <CartesianGrid vertical={false} strokeDasharray="3 4" stroke="#dfe2eb" />
            <XAxis
              dataKey="year"
              axisLine={false}
              tickLine={false}
              tickMargin={11}
              tick={{ fontSize: 11, fill: '#59647b' }}
              tickFormatter={shortYear}
              interval={0}
              height={30}
            />
            <YAxis
              axisLine={false}
              tickLine={false}
              tickMargin={9}
              width={max >= 100000 || min <= -100000 || tick < 0.001 ? 62 : 43}
              ticks={ticks}
              domain={[ticks[0], ticks.at(-1)!]}
              tickFormatter={vals}
              tick={{ fontSize: 11, fill: '#667187' }}
            />
            {rows.map((p) =>
              !p.account || p.suspect ? (
                <ReferenceArea
                  key={p.year}
                  x1={p.year}
                  x2={p.year}
                  fillOpacity={1}
                  fill={!p.account ? 'url(#hatch' + field + ')' : '#fff7e8'}
                  stroke="none"
                  label={
                    isRev
                      ? {
                          value: p.suspect ? '!' : '–',
                          position: 'insideTop',
                          fill: p.suspect ? '#AB610B' : '#64748b',
                          fontWeight: 700,
                          fontSize: 14,
                        }
                      : undefined
                  }
                />
              ) : null,
            )}
            <ReferenceLine y={0} stroke="#d1d6e2" />
            <Tooltip
              filterNull={false}
              cursor={{ fill: '#5951ae', opacity: 0.055 }}
              isAnimationActive={false}
              content={(props) => (
                <Tip unit={unit} p={rows.find((p) => p.year === Number(props.label))} />
              )}
            />
            <Bar
              dataKey="v"
              name={isRev ? 'Revenue' : 'Profit'}
              maxBarSize={44}
              radius={[5, 5, 0, 0]}
              isAnimationActive={false}
              minPointSize={(v) => (v === 0 ? 0 : 3)}
            >
              {rows.map((p) => (
                <Cell key={p.year} fill={p.suspect ? '#e8a13d' : (p.v ?? 0) < 0 ? '#e56a63' : tone} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
export function Financials({ points, unit, setUnit, corrected, toggle, inspect }: Props) {
  const [table, setTable] = useState(false),
    [offset, setOffset] = useState(0)
  const end = points.length - offset,
    range = points.slice(Math.max(end - 10, 0), end)
  const suspect = points.find((p) => p.suspect)
  return (
    <section className="card financials" id="financials">
      <div className="section-heading flex items-center justify-between flex-wrap gap-3">
        <h2>Financial performance</h2>
        <div className="flex items-center gap-3">
          <div className="segment" role="group" aria-label="Display currency">
            {(['lakhs', 'crores'] as const).map((u) => (
              <button key={u} aria-pressed={u === unit} onClick={() => setUnit(u)}>
                ₹ {u === 'lakhs' ? 'Lakhs' : 'Crores'}
              </button>
            ))}
          </div>
          <div className="segment" role="group" aria-label="Display mode">
            <button
              aria-label="Chart view"
              title="Chart view"
              aria-pressed={!table}
              onClick={() => setTable(false)}
            >
              <ChartNoAxesColumn size={17} />
            </button>
            <button
              aria-label="Table view"
              title="Table view"
              aria-pressed={table}
              onClick={() => setTable(true)}
            >
              <Table2 size={16} />
            </button>
          </div>
        </div>
      </div>
      {!!suspect && (
        <div className="assumption flex flex-wrap items-center gap-2">
          <button
            type="button"
            role="switch"
            aria-checked={corrected}
            aria-label="Apply suspected unit correction"
            onClick={toggle}
          >
            <i />
          </button>
          <span>{corrected ? 'Assumed unit correction' : 'As filed'}</span>
          <span className="muted">{corrected ? '· Unverified figures' : '· Apply unit correction'}</span>
          <button
            className="help"
            title="Review the unit assumption"
            aria-label="Review the unit assumption"
            onClick={() => inspect(suspect)}
          >
            <Info size={15} />
          </button>
        </div>
      )}
      {!points.length ? (
        <p className="empty">No reporting periods available for these filings.</p>
      ) : (
        <>
          {points.length > 10 && !table && (
            <div className="period flex items-center justify-between">
              <button
                className="iconBtn"
                aria-label="Earlier years"
                disabled={end <= 10}
                onClick={() => setOffset(Math.min(points.length - 10, offset + 10))}
              >
                <ArrowLeft size={17} />
              </button>
              FY {fy(range[0].year)} to FY {fy(range.at(-1)!.year)}
              <button
                className="iconBtn"
                aria-label="Later years"
                disabled={offset === 0}
                onClick={() => setOffset(Math.max(0, offset - 10))}
              >
                <ArrowRight size={17} />
              </button>
            </div>
          )}
          {table ? (
            <div className="financeTable">
              <table>
                <thead>
                  <tr>
                    <th>FY</th>
                    <th>Revenue</th>
                    <th>Profit</th>
                    <th>Rev. YoY</th>
                    <th>Profit YoY</th>
                  </tr>
                </thead>
                <tbody>
                  {points.map((p) => (
                    <tr key={p.year}>
                      <td>
                        <button className="link" onClick={() => inspect(p)}>
                          {fy(p.year)}
                        </button>
                        {marker(p) && <small>{marker(p)}</small>}
                      </td>
                      <td>
                        {money(p.revenue, unit, true)}
                        <small className="mobile-growth">
                          YoY {pct(p.growth)}
                          {p.affectedGrowth ? ' *' : ''}
                        </small>
                      </td>
                      <td className={(p.profit ?? 0) < 0 ? 'negative' : ''}>
                        {money(p.profit, unit, true)}
                        <small className="mobile-growth">
                          YoY {pct(p.profitGrowth)}
                          {p.affectedGrowth ? ' *' : ''}
                        </small>
                      </td>
                      <td>
                        {pct(p.growth)}
                        {p.affectedGrowth ? ' *' : ''}
                      </td>
                      <td>
                        {pct(p.profitGrowth)}
                        {p.affectedGrowth ? ' *' : ''}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {suspect && (
                <p className="text-xs warn mt-3">
                  * These rates depend on the disputed unit.{' '}
                  {corrected ? 'The assumed correction is active.' : 'Using the amounts as filed.'}
                </p>
              )}
              <p className="muted text-xs my-3">
                YoY compares consecutive years. A dash indicates unavailable figures or a comparison with
                a non-positive base or a change to loss.
              </p>
            </div>
          ) : (
            <>
              <Plot field="revenue" points={range} unit={unit} inspect={inspect} />
              <Plot field="profit" points={range} unit={unit} inspect={inspect} />
              <div className="legend flex flex-wrap gap-x-5 gap-y-2">
                {range.some((p) => !p.account) && (
                  <span>
                    <i className="hatch" />
                    Unavailable
                  </span>
                )}
                {range.some((p) => p.suspect) && (
                  <button onClick={() => inspect(range.find((p) => p.suspect)!)}>
                    <TriangleAlert size={14} color="#b76a10" />
                    {corrected ? 'Assumed correction' : 'Suspected unit error'}
                  </button>
                )}
                {range.some((p) => p.revised) && (
                  <button onClick={() => inspect(range.find((p) => p.revised)!)}>
                    <i className="rev">R</i> Revised FY {shortYear(range.find((p) => p.revised)!.year)}
                  </button>
                )}
              </div>
            </>
          )}
        </>
      )}
    </section>
  )
}
