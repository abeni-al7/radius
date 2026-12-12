// The document a share link stores: the review, not the plan. It is rebuilt
// from known fields only, so nothing else the page holds can ride along.
// server/internal/api/review.go mirrors these checks.

import type { Report } from './report.ts'
import { RULES, type Finding, type RuleId, type Severity, type Verdict } from './rules.ts'

export interface SharedFinding {
  rule: RuleId
  severity: Severity
  address: string
  title: string
  detail: string
  evidence: { path: string; before: string; after: string }[]
  moved?: { from: string; to: string }
}

export interface SharedReview {
  v: 1
  title: string
  terraformVersion: string
  verdict: Verdict
  counts: { create: number; update: number; replace: number; delete: number; move: number }
  findings: SharedFinding[]
}

export const SHARE_LIMITS = { findings: 200, evidence: 6, title: 120, address: 300, text: 400, value: 200 }

export class ShareError extends Error {
  override name = 'ShareError'
}

const SEVERITIES: Severity[] = ['hold', 'review', 'note']
const VERDICTS: Verdict[] = ['hold', 'review', 'routine']

function str(x: unknown, max: number, what: string, empty = false): string {
  if (typeof x !== 'string' || (!empty && !x.trim()) || [...x].length > max || /[\u0000-\u0008\u000b-\u001f]/.test(x)) {
    throw new ShareError(`${what} is missing or too long.`)
  }
  return x
}

function count(x: unknown, what: string): number {
  if (typeof x !== 'number' || !Number.isInteger(x) || x < 0 || x > 100_000) throw new ShareError(`${what} is not a count.`)
  return x
}

const isObj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x)

/** Builds the shared document from a report. With values off, evidence keeps only attribute paths. */
export function toShared(r: Report, title: string, withValues: boolean): SharedReview {
  const cut = (s: string, n: number) => ([...s].length > n ? `${[...s].slice(0, n - 1).join('')}…` : s)
  return checkShared({
    v: 1,
    title: cut(title.trim() || 'Terraform plan', SHARE_LIMITS.title),
    terraformVersion: cut(r.plan.terraformVersion, 40),
    verdict: r.verdict,
    counts: { create: r.counts.create, update: r.counts.update, replace: r.counts.replace, delete: r.counts.delete, move: r.counts.move },
    findings: r.findings.slice(0, SHARE_LIMITS.findings).map((f: Finding) => ({
      rule: f.rule,
      severity: f.severity,
      address: cut(f.address, SHARE_LIMITS.address),
      title: cut(f.title, SHARE_LIMITS.text),
      detail: cut(f.detail, SHARE_LIMITS.text),
      evidence: f.evidence.slice(0, SHARE_LIMITS.evidence).map((e) => ({
        path: cut(e.path, SHARE_LIMITS.address),
        before: withValues ? cut(e.before, SHARE_LIMITS.value) : '',
        after: withValues ? cut(e.after, SHARE_LIMITS.value) : '',
      })),
      ...(f.moved ? { moved: { from: cut(f.moved.from, SHARE_LIMITS.address), to: cut(f.moved.to, SHARE_LIMITS.address) } } : {}),
    })),
  })
}

export function checkShared(raw: unknown): SharedReview {
  if (!isObj(raw) || raw.v !== 1) throw new ShareError('This is not a shared review.')
  if (!VERDICTS.includes(raw.verdict as Verdict)) throw new ShareError('Unknown verdict.')
  if (!isObj(raw.counts)) throw new ShareError('Counts are missing.')
  if (!Array.isArray(raw.findings) || raw.findings.length > SHARE_LIMITS.findings) throw new ShareError('Too many findings.')
  const c = raw.counts
  return {
    v: 1,
    title: str(raw.title, SHARE_LIMITS.title, 'The title'),
    terraformVersion: str(raw.terraformVersion, 40, 'The Terraform version'),
    verdict: raw.verdict as Verdict,
    counts: { create: count(c.create, 'create'), update: count(c.update, 'update'), replace: count(c.replace, 'replace'), delete: count(c.delete, 'delete'), move: count(c.move, 'move') },
    findings: raw.findings.map((f: unknown) => {
      if (!isObj(f)) throw new ShareError('A finding is malformed.')
      if (!(typeof f.rule === 'string' && f.rule in RULES)) throw new ShareError('Unknown rule.')
      if (!SEVERITIES.includes(f.severity as Severity)) throw new ShareError('Unknown severity.')
      if (!Array.isArray(f.evidence) || f.evidence.length > SHARE_LIMITS.evidence) throw new ShareError('Too much evidence.')
      const moved = f.moved === undefined ? undefined : isObj(f.moved) ? { from: str(f.moved.from, SHARE_LIMITS.address, 'moved.from'), to: str(f.moved.to, SHARE_LIMITS.address, 'moved.to') } : null
      if (moved === null) throw new ShareError('moved is malformed.')
      return {
        rule: f.rule as RuleId,
        severity: f.severity as Severity,
        address: str(f.address, SHARE_LIMITS.address, 'An address'),
        title: str(f.title, SHARE_LIMITS.text, 'A finding title'),
        detail: str(f.detail, SHARE_LIMITS.text, 'A finding detail'),
        evidence: f.evidence.map((e: unknown) => {
          if (!isObj(e)) throw new ShareError('Evidence is malformed.')
          return { path: str(e.path, SHARE_LIMITS.address, 'An evidence path'), before: str(e.before, SHARE_LIMITS.value, 'A value', true), after: str(e.after, SHARE_LIMITS.value, 'A value', true) }
        }),
        ...(moved ? { moved } : {}),
      }
    }),
  }
}
