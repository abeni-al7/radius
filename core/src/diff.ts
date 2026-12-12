// The attribute diff of one change, flattened to leaves. Sensitive values are
// masked here, once, so no caller can show or send them by accident.

import type { Change, Json } from './plan.ts'

export type Path = (string | number)[]

export interface Leaf {
  path: Path
  before: Json | undefined
  after: Json | undefined
  /** The new value is only known after apply. */
  unknown: boolean
  sensitive: boolean
  forcesReplacement: boolean
}

export const MASK = '(sensitive)'

export function pathText(path: Path): string {
  return path.map((p, i) => (typeof p === 'number' ? `[${p}]` : i === 0 ? p : `.${p}`)).join('')
}

const isObj = (x: unknown): x is Record<string, Json> => !!x && typeof x === 'object' && !Array.isArray(x)

function at(x: Json | undefined, key: string | number): Json | undefined {
  if (Array.isArray(x) && typeof key === 'number') return x[key]
  if (isObj(x) && typeof key === 'string') return x[key]
  return undefined
}

/** Terraform marks sensitivity as true for a whole value or as a mirror of its shape. */
function flag(mask: Json | undefined): boolean {
  return mask === true
}

function samePath(a: Path, b: Path): boolean {
  return a.length === b.length && a.every((p, i) => p === b[i])
}

function startsWith(path: Path, prefix: Path): boolean {
  return prefix.length <= path.length && prefix.every((p, i) => p === path[i])
}

export function diff(c: Change): Leaf[] {
  const out: Leaf[] = []
  const walk = (b: Json | undefined, a: Json | undefined, unk: Json | undefined, bs: Json | undefined, as: Json | undefined, path: Path) => {
    const sensitive = flag(bs) || flag(as)
    const unknown = unk === true
    const bothObj = isObj(b) || isObj(a)
    const bothArr = Array.isArray(b) || Array.isArray(a)
    if (!sensitive && !unknown && (bothObj || bothArr) && !(b != null && a != null && Array.isArray(b) !== Array.isArray(a))) {
      const keys = bothArr
        ? Array.from({ length: Math.max(Array.isArray(b) ? b.length : 0, Array.isArray(a) ? a.length : 0, Array.isArray(unk) ? unk.length : 0) }, (_, i) => i)
        : [...new Set([...Object.keys(isObj(b) ? b : {}), ...Object.keys(isObj(a) ? a : {}), ...Object.keys(isObj(unk) ? unk : {})])].sort()
      if (!keys.length && JSON.stringify(b) !== JSON.stringify(a)) {
        out.push(leaf(path, b, a, false, false))
        return
      }
      for (const k of keys) walk(at(b, k), at(a, k), at(unk, k), at(bs, k), at(as, k), [...path, k])
      return
    }
    // Compare the real values (the plan holds them), then mask what is sensitive.
    if (unknown || JSON.stringify(b) !== JSON.stringify(a)) out.push(leaf(path, b, a, unknown, sensitive))
  }
  const leaf = (path: Path, b: Json | undefined, a: Json | undefined, unknown: boolean, sensitive: boolean): Leaf => ({
    path,
    before: sensitive && b !== undefined && b !== null ? MASK : b,
    after: unknown ? undefined : sensitive && a !== undefined && a !== null ? MASK : a,
    unknown,
    sensitive,
    forcesReplacement: c.replacePaths.some((p) => samePath(p, path) || startsWith(path, p)),
  })
  walk(c.kind === 'create' ? null : c.before, c.kind === 'delete' ? null : c.after, c.afterUnknown, c.beforeSensitive, c.afterSensitive, [])
  return out
}

/** A short printable form of a value for findings and comments. Never prints more than it must. */
export function show(v: Json | undefined, max = 60): string {
  if (v === undefined) return '(known after apply)'
  if (v === null) return 'null'
  if (v === MASK) return MASK
  const s = JSON.stringify(v)
  return s.length > max ? `${s.slice(0, max - 1)}…` : s
}
