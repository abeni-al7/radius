import { BookOpenText, Check, Copy, FolderOpen, Link2 } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { countsLine, EXAMPLES, markdown, toShared, type Finding, type Report, type Severity, type SharedReview } from '@radius/core'
import { Band } from './components/Band.tsx'
import { Intake } from './components/Intake.tsx'
import { CommentPanel, ExplainPanel, SharePanel } from './components/Panels.tsx'
import { Resources } from './components/Resources.tsx'
import { Tag } from './components/Tag.tsx'
import { expiry, SEVERITY } from './lib/format.ts'
import { reviewPlan, Superseded } from './lib/reviewer.ts'
import { load, sharedIdFromPath } from './lib/share.ts'

type Tab = 'resources' | 'comment' | 'share' | 'explain'
type Filter = 'all' | Severity

interface Shared {
  id: string
  doc: SharedReview
  expiresAt: string
}

const TABS: { id: Tab; label: string }[] = [
  { id: 'resources', label: 'Resources' },
  { id: 'comment', label: 'Comment' },
  { id: 'share', label: 'Share' },
  { id: 'explain', label: 'Explain' },
]

/** A shared review has no plan; this fills the report shape the comment needs. */
function sharedReport(doc: SharedReview, findings: Finding[]): Report {
  return {
    plan: { terraformVersion: doc.terraformVersion, formatVersion: '1.2', changes: [], drift: 0 },
    counts: { ...doc.counts, read: 0, noop: 0 },
    findings,
    verdict: doc.verdict,
  }
}

export function App() {
  const [report, setReport] = useState<Report | null>(null)
  const [shared, setShared] = useState<Shared | null>(null)
  const [source, setSource] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [intake, setIntake] = useState(true)
  const [tab, setTab] = useState<Tab>('resources')
  const [filter, setFilter] = useState<Filter>('all')
  const [openResource, setOpenResource] = useState<string | null>(null)
  const [madeLink, setMadeLink] = useState<string | null>(null)
  const [target, setTarget] = useState<number | null>(null)
  const [copied, setCopied] = useState(false)
  const timers = useRef<number[]>([])
  useEffect(() => () => timers.current.forEach(clearTimeout), [])

  const review = useCallback(async (text: string, from: string) => {
    if (!text.trim()) return
    setBusy(true)
    setError('')
    try {
      const r = await reviewPlan(text)
      setReport(r)
      setShared(null)
      setSource(from)
      setIntake(false)
      setFilter('all')
      setOpenResource(null)
      setMadeLink(null)
      setTab('resources')
      if (location.pathname !== '/') history.replaceState(null, '', '/')
      window.scrollTo(0, 0)
    } catch (e) {
      if (!(e instanceof Superseded)) setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }, [])

  const openExample = useCallback(
    (id: string) => {
      const x = EXAMPLES.find((e) => e.id === id)
      if (x) void review(JSON.stringify(x.plan), `Example: ${x.name}`)
    },
    [review],
  )

  useEffect(() => {
    const id = sharedIdFromPath(location.pathname)
    if (id) {
      setBusy(true)
      load(id)
        .then(({ review: doc, expiresAt }) => {
          setShared({ id, doc, expiresAt })
          setSource(doc.title)
          setIntake(false)
          setTab('comment')
        })
        .catch((e: Error) => setError(e.message))
        .finally(() => setBusy(false))
      return
    }
    const example = new URLSearchParams(location.search).get('example')
    if (example) openExample(example)
  }, [openExample])

  const view = useMemo(() => {
    if (report) return { verdict: report.verdict, counts: report.counts, findings: report.findings, report, title: source }
    if (shared) {
      const findings: Finding[] = shared.doc.findings.map((f, i) => ({ ...f, id: `shared-${i}` }))
      return { verdict: shared.doc.verdict, counts: shared.doc.counts, findings, report: sharedReport(shared.doc, findings), title: shared.doc.title }
    }
    return null
  }, [report, shared, source])

  const md = useMemo(() => (view ? markdown(view.report) : ''), [view])
  const line = view ? countsLine(view.report.counts) : ''

  const smooth = () => (matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth') as ScrollBehavior

  const goToTag = useCallback((n: number) => {
    setFilter('all')
    setTarget(n)
    timers.current.push(window.setTimeout(() => setTarget((t) => (t === n ? null : t)), 1800))
    requestAnimationFrame(() => {
      const el = document.getElementById(`tag-${n}`)
      if (!el) return
      el.scrollIntoView({ block: 'start', behavior: smooth() })
      el.focus({ preventScroll: true })
    })
  }, [])

  /** Switches the side tab and brings it into view, which matters when the panel sits below the tags. */
  const openTab = useCallback((t: Tab) => {
    setTab(t)
    requestAnimationFrame(() => {
      const el = document.getElementById(`tab-${t}`)
      if (!el) return
      const r = el.getBoundingClientRect()
      if (r.top < 60 || r.bottom > window.innerHeight) el.scrollIntoView({ block: 'start', behavior: smooth() })
      el.focus({ preventScroll: true })
    })
  }, [])

  const copyComment = async () => {
    try {
      await navigator.clipboard.writeText(md)
    } catch {
      openTab('comment')
      return
    }
    setCopied(true)
    timers.current.push(window.setTimeout(() => setCopied(false), 1600))
  }

  const goToResource = useCallback((address: string) => {
    setTab('resources')
    setOpenResource(address)
  }, [])

  const showIntake = intake || !view
  const numbered = view ? view.findings.map((f, i) => ({ f, n: i + 1 })) : []
  const shown = filter === 'all' ? numbered : numbered.filter((x) => x.f.severity === filter)
  const bySeverity = (s: Severity) => numbered.filter((x) => x.f.severity === s).length

  return (
    <div className="app">
      <header className="topbar">
        <a className="brand" href="/" onClick={(e) => { e.preventDefault(); setIntake(true); setShared(null); history.replaceState(null, '', '/') }}>
          <svg viewBox="0 0 28 36" width="22" height="28" aria-hidden="true" className="brand-mark">
            <path d="M3 9 L14 2 L25 9 V33 H3 Z" />
            <circle cx="14" cy="10" r="3.2" className="brand-hole" />
            <rect x="3" y="16" width="22" height="6" className="brand-band" />
          </svg>
          <span className="brand-name">Radius</span>
          <span className="brand-line">Terraform plan review</span>
        </a>
        {view && !showIntake && (
          <p className="source" title={view.title}>
            {shared ? `Shared review, until ${expiry(shared.expiresAt)}` : view.title}
          </p>
        )}
        <nav className="top-actions" aria-label="Plan">
          {!showIntake && view && (
            <>
              <button type="button" className="btn btn-on-dark" onClick={copyComment}>
                {copied ? <Check size={18} aria-hidden="true" /> : <Copy size={18} aria-hidden="true" />}
                {copied ? 'Copied' : <span><span className="wide-only">Copy comment</span><span className="narrow-only">Comment</span></span>}
              </button>
              {!shared && (
                <button type="button" className="btn btn-on-dark" onClick={() => openTab('share')}>
                  <Link2 size={18} aria-hidden="true" />
                  Share
                </button>
              )}
              <button type="button" className="btn btn-on-dark" onClick={() => openTab('explain')}>
                <BookOpenText size={18} aria-hidden="true" />
                Explain
              </button>
            </>
          )}
          <button
            type="button"
            className="btn btn-on-dark btn-strong"
            onClick={() => (showIntake ? document.getElementById('plan-file')?.click() : setIntake(true))}
          >
            <FolderOpen size={18} aria-hidden="true" />
            Open plan
          </button>
        </nav>
      </header>

      {showIntake ? (
        <main className="intake-wrap">
          <div className="intake-intro">
            <h1>See what a Terraform plan destroys before you approve it</h1>
            <p>
              Radius tags every replaced database, rename without a moved block, port opened to the internet, widened permission and safeguard turned off, worst first, with the evidence and the fix.
            </p>
          </div>
          <Intake busy={busy} error={error} onText={review} onExample={openExample} />
          {busy && <p className="busy" role="status">Reading the plan…</p>}
        </main>
      ) : (
        view && (
          <>
            <Band verdict={view.verdict} counts={view.counts} findings={view.findings} onLock={goToTag} />
            <main className="work">
              <section className="tags" aria-labelledby="tags-head">
                <div className="tags-head">
                  <h2 id="tags-head">Tags</h2>
                  {numbered.length > 0 && (
                    <div className="filter" role="group" aria-label="Show tags">
                      {(['all', 'hold', 'review', 'note'] as Filter[]).map((f) => {
                        const n = f === 'all' ? numbered.length : bySeverity(f)
                        if (f !== 'all' && n === 0) return null
                        return (
                          <button key={f} type="button" aria-pressed={filter === f} className={`seg seg-${f}`} onClick={() => setFilter(f)}>
                            {f === 'all' ? 'All' : SEVERITY[f].word} <span className="seg-n">{n}</span>
                          </button>
                        )
                      })}
                    </div>
                  )}
                </div>
                {numbered.length === 0 ? (
                  <div className="no-tags">
                    <h3>Nothing to tag</h3>
                    <p>No resource holding data is destroyed or replaced, no rename is missing a moved block, and no access or safeguard changes. Read the resource list for the routine changes.</p>
                  </div>
                ) : (
                  shown.map(({ f, n }) => <Tag key={f.id} finding={f} number={n} target={target === n} onResource={report ? goToResource : undefined} />)
                )}
                {report && (
                  <p className="tags-foot">
                    Terraform {report.plan.terraformVersion}
                    {report.plan.drift > 0 ? `; ${report.plan.drift} resources changed outside Terraform since the last apply` : ''}. Radius judges each change from its before and after values; it does not see the configuration or your organisation's policy.
                  </p>
                )}
              </section>

              <aside className="side" aria-label="Resources and actions">
                <div className="tabs" role="tablist" aria-label="Side panel">
                  {TABS.filter((t) => !(shared && (t.id === 'resources' || t.id === 'share'))).map((t) => (
                    <button key={t.id} type="button" role="tab" id={`tab-${t.id}`} aria-selected={tab === t.id} aria-controls="side-panel" className="tab" onClick={() => setTab(t.id)}>
                      {t.label}
                    </button>
                  ))}
                </div>
                <div className="side-panel" id="side-panel" role="tabpanel" aria-labelledby={`tab-${tab}`}>
                  {tab === 'resources' && report && (
                    <Resources changes={report.plan.changes} findings={report.findings} open={openResource} onOpen={setOpenResource} onTag={goToTag} />
                  )}
                  {tab === 'comment' && <CommentPanel markdown={md} />}
                  {tab === 'share' && report && (
                    <SharePanel
                      makeDoc={(title, withValues) => toShared(report, title, withValues)}
                      defaultTitle={source.replace(/^Example: /, '').replace(/\.json$/, '') || 'Terraform plan'}
                      sharedId={madeLink}
                      onShared={setMadeLink}
                      onRemoved={() => setMadeLink(null)}
                    />
                  )}
                  {tab === 'explain' && <ExplainPanel verdict={view.verdict} countsLine={line} findings={view.findings} onTag={goToTag} />}
                </div>
                {shared && <p className="hint side-note">The plan behind this review stayed with whoever shared it, so resources and attribute diffs are not here.</p>}
              </aside>
            </main>
          </>
        )
      )}
      <footer className="foot">
        <p>Plans are reviewed in this tab. Only a link you choose to make reaches the server, and it holds the tags, not the plan.</p>
      </footer>
    </div>
  )
}
