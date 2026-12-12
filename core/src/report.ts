// Counts, verdict and the pull request comment for one reviewed plan.

import type { Kind, Plan } from './plan.ts'
import { RULES, movedBlock, review, verdictOf, type Finding, type Verdict } from './rules.ts'

export type Counts = Record<Kind, number>

export interface Report {
  plan: Plan
  counts: Counts
  findings: Finding[]
  verdict: Verdict
}

export function countKinds(plan: Plan): Counts {
  const counts: Counts = { create: 0, update: 0, replace: 0, delete: 0, move: 0, read: 0, noop: 0 }
  for (const c of plan.changes) counts[c.kind]++
  return counts
}

export function analyse(plan: Plan): Report {
  const findings = review(plan)
  return { plan, counts: countKinds(plan), findings, verdict: verdictOf(findings) }
}

export const VERDICT_TEXT: Record<Verdict, string> = {
  hold: 'Hold: this plan destroys data, opens access or removes a safeguard.',
  review: 'Review: nothing is lost outright, but some changes need a second look.',
  routine: 'Routine: no findings.',
}

export function countsLine(c: Counts): string {
  const parts: string[] = []
  const add = (n: number, word: string) => n && parts.push(`${n} ${word}`)
  add(c.create, 'to create')
  add(c.update, 'to update')
  add(c.replace, 'to replace')
  add(c.delete, 'to destroy')
  add(c.move, 'moved')
  return parts.length ? parts.join(', ') : 'No changes'
}

const cell = (s: string) => s.replaceAll('|', '\\|').replaceAll('\n', ' ')

/** A Markdown comment for the pull request. Sensitive values were masked when the diff was built. */
export function markdown(r: Report): string {
  const lines = [`### Radius: ${r.verdict}`, '', VERDICT_TEXT[r.verdict], '', `${countsLine(r.counts)}.`, '']
  if (r.findings.length) {
    lines.push('| | Rule | Resource | Finding |', '|---|---|---|---|')
    for (const f of r.findings) lines.push(`| ${f.severity} | ${RULES[f.rule].name} | \`${cell(f.address)}\` | ${cell(f.title.replace(`${f.address} `, '').replace(`${f.address}: `, ''))} |`)
    lines.push('')
  }
  const moves = r.findings.filter((f) => f.moved)
  if (moves.length) {
    lines.push('If these are renames, add:', '', '```hcl', ...moves.map((f) => movedBlock(f.moved!)).join('\n\n').split('\n'), '```', '')
  }
  return lines.join('\n')
}
