// Small text helpers: identifiers that wrap only at their own separators, and
// inline `code` in messages.

import { Fragment, type ReactNode } from 'react'

/** Lets an address or path wrap after `.`, `_`, `[`, `/` or `:`, never mid-word. */
export function breakable(text: string): ReactNode {
  const parts = text.split(/(?<=[._[/:])/)
  return parts.map((p, i) => (
    <Fragment key={i}>
      {p}
      {i < parts.length - 1 && <wbr />}
    </Fragment>
  ))
}

/** Renders `backticked` spans as code. */
export function withCode(text: string): ReactNode {
  return text.split(/(`[^`]+`)/g).map((p, i) => (p.startsWith('`') && p.endsWith('`') ? <code key={i}>{p.slice(1, -1)}</code> : <Fragment key={i}>{p}</Fragment>))
}

const ADDRESS = /((?:module\.[\w-]+(?:\[[^\]]*\])?\.)*[a-z][a-z0-9]*_[a-z0-9_]+\.[\w-]+(?:\[[^\]]*\])?)/g

/** Sets every resource address inside a sentence as code. */
export function withAddresses(text: string): ReactNode {
  return text.split(ADDRESS).map((p, i) => (i % 2 === 1 ? <code key={i} className="addr">{breakable(p)}</code> : <Fragment key={i}>{p}</Fragment>))
}
