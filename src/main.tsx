import {
  Component,
  lazy,
  StrictMode,
  Suspense,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { createRoot } from 'react-dom/client'
import { Upload, Database, ArrowUp, ArrowRight, ChevronDown, FileJson, ShieldCheck } from 'lucide-react'
import { review, project, type Issue, type Report, type Projected } from './domain/engine'
import { parseText } from './domain/schema'
import { fy, fmt, dateLabel, money, pct, type Display } from './domain/values'
import { Modal, Timeline, Audit, Evidence } from './components/Details'
import { LoadDialog } from './components/LoadDialog'
import { Overview, Flags } from './components/Overview'
import './styles.css'
const Financials = lazy(() => import('./components/Financials').then((m) => ({ default: m.Financials })))
const tabs = [
  ['overview', 'Overview'],
  ['financials', 'Financials'],
  ['timeline', 'Timeline'],
  ['quality', 'Data quality'],
]
function Header({ load, r }: { load: () => void; r?: Report }) {
  const [current, setCurrent] = useState('overview')
  useEffect(() => {
    const update = () => {
      setCurrent(
        tabs
          .filter(
            ([id]) => (document.getElementById(id)?.getBoundingClientRect().top ?? Infinity) <= 165,
          )
          .at(-1)?.[0] ?? 'overview',
      )
    }
    update()
    window.addEventListener('scroll', update, { passive: true })
    return () => window.removeEventListener('scroll', update)
  }, [r])
  return (
    <header>
      <div className="wrap bar">
        <a href="#overview" className="brand flex items-center gap-2.5">
          <img src="/mark.svg" width="35" height="35" alt="" />
          Company Story
        </a>
        {!!r?.data.filings.length && (
          <nav>
            {tabs.map(([id, name]) => (
              <a key={id} href={'#' + id} aria-current={current === id ? 'location' : undefined}>
                {name}
                {id === 'quality' && r.issues.some((i) => i.status === 'Review') && (
                  <i className="nav-alert" />
                )}
              </a>
            ))}
          </nav>
        )}
        <button className="load-data" onClick={load}>
          <Upload size={16} />
          Load data
          <ChevronDown size={15} />
        </button>
      </div>
    </header>
  )
}
function ReportView({ r, source, load }: { r: Report; source: string; load: () => void }) {
  const [unit, setUnit] = useState<Display>('crores')
  const [corrected, correct] = useState(false)
  const [issue, open] = useState<Issue>()
  const points = useMemo(() => project(r, corrected), [r, corrected])
  const toggle = () => correct((v) => !v)
  const inspect = (p: Projected) => {
    const i = r.issues.find(
      (i) =>
        (i.code === 'units' || i.code === 'gap' || i.code === 'revision' || i.code === 'versions') &&
        p.year === i.year,
    )
    open(
      i ?? {
        code: 'account',
        title: 'FY ' + fy(p.year),
        detail: p.account
          ? 'As filed on ' +
            dateLabel(p.account.iso) +
            ' · ' +
            money(p.revenue) +
            ' revenue (' +
            pct(p.growth) +
            ' YoY) and ' +
            money(p.profit) +
            ' profit (' +
            pct(p.profitGrowth) +
            ' YoY).' +
            (p.affectedGrowth ? ' Growth depends on the disputed unit in the prior period.' : '')
          : 'No usable accounts in this period.',
        status: 'Information',
        rows: p.account ? [p.account.index] : [],
      },
    )
  }
  const current = r.unique.at(-1),
    lastReturn = r.returns.at(-1)
  return (
    <>
      <Overview r={r} points={points} unit={unit} source={source} />
      {r.data.filings.length === 0 ? (
        <section className="card empty">
          <Database className="mx-auto mb-4" size={30} />
          <h2>No filings to display</h2>
          <p className="mt-2 mb-5">
            The filings array is empty. Load another file or restore the sample.
          </p>
          <button className="primary mx-auto" onClick={load}>
            Load data <ArrowRight size={16} />
          </button>
        </section>
      ) : (
        <>
          <div className="analysis-grid">
            <Financials
              points={points}
              unit={unit}
              setUnit={setUnit}
              corrected={corrected}
              toggle={toggle}
              inspect={inspect}
            />
            <div className="sidebar">
              <Flags r={r} open={open} corrected={corrected} />
              <div className="card facts">
                <h3>Filing snapshot</h3>
                {r.incorp && (
                  <div>
                    Incorporation filed<b>{dateLabel(r.incorp.iso)}</b>
                  </div>
                )}
                {current && (
                  <div>
                    Latest filing<b>{dateLabel(current.iso)}</b>
                  </div>
                )}
                {lastReturn && (
                  <div>
                    Shareholders · FY {fy(lastReturn.year)}
                    <b>{fmt(lastReturn.shareholders)}</b>
                  </div>
                )}
                {!r.unique.length && (
                  <p className="muted text-sm">No valid filings. Check the audit log.</p>
                )}
              </div>
            </div>
          </div>
          <Timeline r={r} points={points} unit={unit} open={open} />
          <Audit r={r} open={open} corrected={corrected} />
        </>
      )}
      <footer className="flex flex-wrap gap-3 items-center justify-between">
        <span className="flex items-center gap-2">
          <ShieldCheck size={17} />
          {source === 'Sample data' ? 'Fictional company and figures. ' : ''}Based on supplied records
          only.
        </span>
        <a href="#overview" className="link flex items-center gap-1">
          Back to top <ArrowUp size={15} />
        </a>
      </footer>
      {issue && (
        <Modal title={issue.title} close={() => open(undefined)}>
          <Evidence r={r} item={issue} corrected={corrected} toggle={toggle} />
        </Modal>
      )}
    </>
  )
}
function App() {
  const [sample, setSample] = useState(''),
    [failure, setFailure] = useState(false)
  const [view, setView] = useState<{ report: Report; source: string; key: number }>()
  const [dialog, setDialog] = useState(false)
  useEffect(() => {
    const controller = new AbortController()
    fetch('/data/filings.json', { signal: controller.signal })
      .then((res) => {
        if (!res.ok) throw Error()
        return res.text()
      })
      .then((raw) => {
        const report = review(parseText(raw))
        setSample(raw)
        setView((v) => v ?? { report, source: 'Sample data', key: 0 })
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailure(true)
      })
    return () => controller.abort()
  }, [])
  useEffect(() => {
    document.title = view ? view.report.data.company + ' · Company Story' : 'Company Story'
  }, [view])
  const load = () => setDialog(true)
  function apply(report: Report, source: string) {
    setView((v) => ({ report, source, key: (v?.key ?? 0) + 1 }))
    setDialog(false)
    history.replaceState(null, '', location.pathname + location.search)
    window.scrollTo({ top: 0, behavior: 'instant' })
  }
  return (
    <>
      <a href="#overview" className="skip">
        Skip to report
      </a>
      <Header load={load} r={view?.report} />
      <main className="wrap">
        <Suspense fallback={<p className="empty">Preparing report…</p>}>
          {view ? (
            <ReportView key={view.key} r={view.report} source={view.source} load={load} />
          ) : failure ? (
            <div className="empty">
              <FileJson className="mx-auto" />
              <h2>Couldn’t open the sample file</h2>
              <button className="link" onClick={() => location.reload()}>
                Retry
              </button>{' '}
              or use Load data.
            </div>
          ) : (
            <p className="empty">Reading filings…</p>
          )}
        </Suspense>
      </main>
      {dialog && <LoadDialog apply={apply} sample={sample} close={() => setDialog(false)} />}
    </>
  )
}
class Boundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? (
      <main className="wrap empty">
        <h2>We couldn’t show this report</h2>
        <button className="primary mx-auto mt-4" onClick={() => location.reload()}>
          Reload sample data
        </button>
      </main>
    ) : (
      this.props.children
    )
  }
}
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Boundary>
      <App />
    </Boundary>
  </StrictMode>,
)
