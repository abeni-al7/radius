import { CircleCheck, TriangleAlert } from 'lucide-react'
import type { Finding, Verdict } from '@radius/core'
import { ACTION, VERDICT } from '../lib/format.ts'

export interface BandCounts {
  create: number
  update: number
  replace: number
  delete: number
  move: number
}

interface Props {
  verdict: Verdict
  counts: BandCounts
  findings: Finding[]
  onLock: (tagNumber: number) => void
}

const MAX_LOCKS = 8

/** A padlock on the hasp, numbered with the tag it stands for. */
function Padlock({ n }: { n: number }) {
  return (
    <svg viewBox="0 0 40 52" width="38" height="49" aria-hidden="true" className="padlock">
      <path d="M11 22V14a9 9 0 0 1 18 0v8" fill="none" stroke="currentColor" strokeWidth="4.5" />
      <rect x="3" y="21" width="34" height="29" rx="3" className="padlock-body" />
      <text x="20" y="41" textAnchor="middle" className="padlock-no">
        {n}
      </text>
    </svg>
  )
}

/** The verdict, in its signal colour, with one lock per hold finding. */
export function Band({ verdict, counts, findings, onLock }: Props) {
  const holds = findings.map((f, i) => ({ f, n: i + 1 })).filter((x) => x.f.severity === 'hold')
  const shown = holds.slice(0, MAX_LOCKS)
  const reviews = findings.filter((f) => f.severity === 'review').length
  const kinds = (['create', 'update', 'replace', 'delete', 'move'] as const).filter((k) => counts[k] > 0)

  return (
    <section className={`band band-${verdict}`} aria-labelledby="verdict">
      <div className="band-verdict">
        {verdict === 'routine' ? <CircleCheck size={40} strokeWidth={2.2} aria-hidden="true" /> : <TriangleAlert size={40} strokeWidth={2.2} aria-hidden="true" />}
        <div>
          <h1 id="verdict" className="band-word">
            {VERDICT[verdict].word}
          </h1>
          <p className="band-line">{VERDICT[verdict].line}</p>
        </div>
      </div>

      {holds.length > 0 ? (
        <div className="hasp" role="group" aria-label={`${holds.length} ${holds.length === 1 ? 'lock' : 'locks'} on this plan`}>
          <div className="hasp-locks">
            <span className="hasp-bar" aria-hidden="true" />
            {shown.map(({ f, n }) => (
              <button key={f.id} type="button" className="lock" onClick={() => onLock(n)} title={f.title}>
                <Padlock n={n} />
                <span className="sr-only">
                  Lock {n}: {f.title}. Go to tag T{n}.
                </span>
              </button>
            ))}
          </div>
          {holds.length > MAX_LOCKS && <span className="lock-more">+{holds.length - MAX_LOCKS}</span>}
          <span className="hasp-caption">
            {holds.length} {holds.length === 1 ? 'lock' : 'locks'}
            {reviews ? `, ${reviews} to review` : ''}
          </span>
        </div>
      ) : (
        <p className="hasp-caption">{reviews ? `No locks, ${reviews} to review` : 'No locks, nothing to review'}</p>
      )}

      <dl className="band-counts">
        {kinds.length ? (
          kinds.map((k) => (
            <div key={k}>
              <dt>
                <span className="sym" aria-hidden="true">
                  {ACTION[k].symbol}
                </span>
                {ACTION[k].word}
              </dt>
              <dd>{counts[k].toLocaleString('en')}</dd>
            </div>
          ))
        ) : (
          <div>
            <dt>Changes</dt>
            <dd>0</dd>
          </div>
        )}
      </dl>
    </section>
  )
}
