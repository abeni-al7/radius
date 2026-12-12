import { ChevronRight } from 'lucide-react'
import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import { diff, pathText, show, type Change, type Finding } from '@radius/core'
import { ACTION } from '../lib/format.ts'
import { breakable } from '../lib/text.tsx'

interface Props {
  changes: Change[]
  findings: Finding[]
  open: string | null
  onOpen: (address: string | null) => void
  onTag: (tagNumber: number) => void
}

const ORDER: Record<Change['kind'], number> = { delete: 0, replace: 1, create: 2, update: 3, move: 4, read: 5, noop: 6 }

/** Every changed resource, grouped by module, as a dense placard table. */
export function Resources({ changes, findings, open, onOpen, onTag }: Props) {
  const [unchanged, setUnchanged] = useState(false)
  const tagsFor = useMemo(() => {
    const m = new Map<string, { n: number; f: Finding }[]>()
    findings.forEach((f, i) => {
      for (const a of [f.address, f.moved?.to].filter(Boolean) as string[]) {
        m.set(a, [...(m.get(a) ?? []), { n: i + 1, f }])
      }
    })
    return m
  }, [findings])

  const groups = useMemo(() => {
    const shown = changes.filter((c) => unchanged || c.kind !== 'noop')
    const by = new Map<string, Change[]>()
    for (const c of shown) by.set(c.module, [...(by.get(c.module) ?? []), c])
    return [...by.entries()]
      .sort(([a], [b]) => (a === '' ? -1 : b === '' ? 1 : a.localeCompare(b)))
      .map(([module, list]) => ({ module, list: list.sort((a, b) => ORDER[a.kind] - ORDER[b.kind] || a.address.localeCompare(b.address)) }))
  }, [changes, unchanged])

  const noops = changes.filter((c) => c.kind === 'noop').length
  const openRow = useRef<HTMLTableRowElement>(null)
  useEffect(() => {
    openRow.current?.scrollIntoView({ block: 'nearest' })
  }, [open])

  let point = 0
  return (
    <div className="resources">
      <div className="resources-head">
        <p>
          Every resource the plan changes, grouped by module. Select one to see its attributes; sensitive values stay masked.
        </p>
        {noops > 0 && (
          <label className="check">
            <input type="checkbox" checked={unchanged} onChange={(e) => setUnchanged(e.target.checked)} />
            Show {noops} unchanged
          </label>
        )}
      </div>
      {groups.length === 0 ? (
        <p className="empty">This plan changes no resources.</p>
      ) : (
        <table className="placard">
          <colgroup>
            <col className="c-point" />
            <col className="c-action" />
            <col />
            <col className="c-tags" />
          </colgroup>
          <thead>
            <tr>
              <th scope="col">No.</th>
              <th scope="col">Action</th>
              <th scope="col">Resource</th>
              <th scope="col">Tags</th>
            </tr>
          </thead>
          {groups.map(({ module, list }) => (
            <tbody key={module || 'root'}>
              <tr className="group">
                <th colSpan={4} scope="colgroup">
                  {module ? <code>{breakable(module)}</code> : 'Root module'}
                  <span className="group-count">{list.length}</span>
                </th>
              </tr>
              {list.map((c) => {
                point++
                const isOpen = open === c.address
                const tags = tagsFor.get(c.address) ?? []
                const local = module ? c.address.slice(module.length + 1) : c.address
                return (
                  <Fragment key={c.address}>
                    <tr className={`row kind-${c.kind}${isOpen ? ' is-open' : ''}`} ref={isOpen ? openRow : undefined}>
                      <td className="num">R{point}</td>
                      <td className="action">
                        <span className="sym" aria-hidden="true">
                          {ACTION[c.kind].symbol}
                        </span>
                        {ACTION[c.kind].word}
                      </td>
                      <td className="addr-cell">
                        <button type="button" className="row-toggle" aria-expanded={isOpen} onClick={() => onOpen(isOpen ? null : c.address)}>
                          <ChevronRight size={16} className="chev" aria-hidden="true" />
                          <code>{breakable(local)}</code>
                        </button>
                        {c.previousAddress && c.previousAddress !== c.address && (
                          <span className="from">
                            from <code>{breakable(c.previousAddress)}</code>
                          </span>
                        )}
                      </td>
                      <td className="tags-cell">
                        {tags.map(({ n, f }) => (
                          <button key={n} type="button" className={`chip chip-${f.severity}`} onClick={() => onTag(n)} aria-label={`Tag T${n}, ${f.severity}`}>
                            T{n}
                          </button>
                        ))}
                      </td>
                    </tr>
                    {isOpen && (
                      <tr className="diff-row">
                        <td colSpan={4}>
                          <Diff change={c} />
                        </td>
                      </tr>
                    )}
                  </Fragment>
                )
              })}
            </tbody>
          ))}
        </table>
      )}
    </div>
  )
}

function Diff({ change }: { change: Change }) {
  const leaves = useMemo(() => (change.kind === 'delete' ? [] : diff(change).sort((a, b) => Number(b.forcesReplacement) - Number(a.forcesReplacement))), [change])
  const meta = [change.type, change.provider, change.reason?.replaceAll('_', ' ')].filter(Boolean).join(', ')
  return (
    <div className="diff">
      <p className="diff-meta">{meta}</p>
      {change.kind === 'delete' ? (
        <p className="diff-note">The whole resource is destroyed.</p>
      ) : leaves.length === 0 ? (
        <p className="diff-note">{change.kind === 'move' ? 'Only the address changes.' : 'No attribute changes.'}</p>
      ) : (
        <dl className="diff-list">
          {leaves.slice(0, 200).map((l) => (
            <div key={pathText(l.path)} className={l.forcesReplacement ? 'forces' : undefined}>
              <dt>
                <code>{breakable(pathText(l.path))}</code>
                {l.forcesReplacement && <span className="flag flag-forces">forces replacement</span>}
                {l.sensitive && <span className="flag">sensitive</span>}
              </dt>
              <dd>
                {change.kind !== 'create' && (
                  <>
                    {l.before === undefined || l.before === null ? <span className="later">none</span> : <code className="before">{show(l.before, 80)}</code>}
                    <span className="arrow" aria-label="becomes">
                      →
                    </span>
                  </>
                )}
                {l.unknown ? <span className="later">known after apply</span> : <code className="after">{show(l.after, 80)}</code>}
              </dd>
            </div>
          ))}
          {leaves.length > 200 && <p className="diff-note">{leaves.length - 200} more attributes not shown.</p>}
        </dl>
      )}
    </div>
  )
}
