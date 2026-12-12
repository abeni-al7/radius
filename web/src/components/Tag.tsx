import { Check, Copy, TriangleAlert } from 'lucide-react'
import { useState } from 'react'
import { movedBlock, RULES, type Finding } from '@radius/core'
import { FIX, SEVERITY } from '../lib/format.ts'
import { breakable, withAddresses } from '../lib/text.tsx'

interface Props {
  finding: Finding
  number: number
  /** True for a moment after a lock jumps here. */
  target?: boolean
  /** Selects the resource in the table; absent on a shared review, which has no plan. */
  onResource?: (address: string) => void
}

/** One finding, hung on its resource as a safety tag: signal band, then fixed fields. */
export function Tag({ finding: f, number, target, onResource }: Props) {
  const [copied, setCopied] = useState(false)
  const block = f.moved ? movedBlock(f.moved) : ''
  const rest = f.title.startsWith(f.address) ? f.title.slice(f.address.length).replace(/^:\s*/, ': ') : null

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(block)
      setCopied(true)
      setTimeout(() => setCopied(false), 1600)
    } catch {
      // Clipboard refused (permissions or an insecure context): the block stays selectable.
    }
  }

  return (
    <article className={`tag tag-${f.severity}${target ? ' is-target' : ''}`} id={`tag-${number}`} tabIndex={-1} aria-labelledby={`tag-${number}-title`}>
      <header className="tag-band">
        <span className="grommet" aria-hidden="true" />
        {f.severity !== 'note' && <TriangleAlert className="tag-alert" size={20} strokeWidth={2.4} aria-hidden="true" />}
        <span className="tag-signal">{SEVERITY[f.severity].word}</span>
        <span className="tag-rule">{RULES[f.rule].name}</span>
        <span className="tag-no">T{number}</span>
      </header>
      <div className="tag-body">
        <h3 className="tag-title" id={`tag-${number}-title`}>
          {rest !== null ? (
            <>
              {onResource ? (
                <button type="button" className="addr addr-link" onClick={() => onResource(f.address)}>
                  {breakable(f.address)}
                </button>
              ) : (
                <code className="addr">{breakable(f.address)}</code>
              )}
              {withAddresses(rest)}
            </>
          ) : (
            withAddresses(f.title)
          )}
        </h3>
        <p className="tag-detail">{f.detail}</p>
        {f.evidence.length > 0 && (
          <table className="evidence">
            <thead>
              <tr>
                <th scope="col">Attribute</th>
                <th scope="col">Before</th>
                <th scope="col">After</th>
              </tr>
            </thead>
            <tbody>
              {f.evidence.map((e, i) => (
                <tr key={i}>
                  <th scope="row">
                    <code>{breakable(e.path)}</code>
                  </th>
                  <td data-label="Before">{e.before ? <code>{breakable(e.before)}</code> : <span className="none">none</span>}</td>
                  <td data-label="After">{e.after ? <code>{breakable(e.after)}</code> : <span className="none">left out</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <div className="tag-fix">
          <span className="field-name">Do this</span>
          <p>{FIX[f.rule]}</p>
          {block && (
            <div className="moved">
              <pre>
                <code>{block}</code>
              </pre>
              <button type="button" className="btn btn-small" onClick={copy}>
                {copied ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
                {copied ? 'Copied' : 'Copy block'}
              </button>
            </div>
          )}
        </div>
      </div>
    </article>
  )
}
