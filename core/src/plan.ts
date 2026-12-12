// Reads the output of `terraform show -json plan.out` (or `tofu show -json`)
// into a flat list of changes. Only resource_changes are used: the plan's
// configuration and prior state are not needed to review it.

export type Kind = 'create' | 'update' | 'replace' | 'delete' | 'move' | 'read' | 'noop'

export type Json = null | boolean | number | string | Json[] | { [k: string]: Json }

export interface Change {
  address: string
  previousAddress?: string
  module: string
  type: string
  name: string
  provider: string
  kind: Kind
  /** True when the plan creates the new object before destroying the old one. */
  createFirst: boolean
  before: Json
  after: Json
  /** The same shape as after, with true where the value is only known after apply. */
  afterUnknown: Json
  beforeSensitive: Json
  afterSensitive: Json
  /** Attribute paths that force replacement, as Terraform reports them. */
  replacePaths: (string | number)[][]
  /** Terraform's reason for the action, such as replace_because_cannot_update. */
  reason?: string
}

export interface Plan {
  terraformVersion: string
  formatVersion: string
  changes: Change[]
  /** Resources Terraform found changed outside of Terraform. */
  drift: number
}

export class PlanError extends Error {
  override name = 'PlanError'
}

/** The largest plan the page or CLI will read. */
export const MAX_PLAN_BYTES = 50 * 1024 * 1024
export const MAX_CHANGES = 20_000

const isObj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x)

export function kindOf(actions: string[]): Kind {
  const a = actions.join(',')
  switch (a) {
    case 'create':
      return 'create'
    case 'update':
      return 'update'
    case 'delete':
      return 'delete'
    case 'delete,create':
    case 'create,delete':
      return 'replace'
    case 'read':
      return 'read'
    case 'no-op':
      return 'noop'
    default:
      throw new PlanError(`Unknown change actions: ${a || 'none'}.`)
  }
}

/** Splits `module.a.module.b.aws_x.y["k"]` into module path, type and name. */
export function splitAddress(address: string): { module: string; type: string; name: string } {
  const parts: string[] = []
  let i = 0
  while (i < address.length) {
    let j = i
    while (j < address.length && address[j] !== '.') {
      if (address[j] === '[') {
        // Skip an index, which may hold dots inside quotes.
        const close = address.indexOf(']', address[j + 1] === '"' ? address.indexOf('"', j + 2) : j)
        j = close === -1 ? address.length : close + 1
      } else j++
    }
    parts.push(address.slice(i, j))
    i = j + 1
  }
  const modules: string[] = []
  let k = 0
  while (parts[k] === 'module' && k + 1 < parts.length) {
    modules.push(`module.${parts[k + 1]}`)
    k += 2
  }
  if (parts[k] === 'data') k++
  return { module: modules.join('.'), type: parts[k] ?? '', name: parts.slice(k + 1).join('.') }
}

export function parsePlan(text: string): Plan {
  if (text.length > MAX_PLAN_BYTES) throw new PlanError('This plan is over 50 MB. Split the configuration or review it with the CLI.')
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    if (/Terraform will perform the following actions|Plan: \d+ to add/.test(text)) {
      throw new PlanError('This is the text output of terraform plan. Save the plan with `terraform plan -out plan.out`, then run `terraform show -json plan.out`.')
    }
    throw new PlanError('This is not JSON. Run `terraform show -json plan.out` and paste its output.')
  }
  if (!isObj(raw)) throw new PlanError('This JSON is not a Terraform plan.')
  if (typeof raw.format_version !== 'string') throw new PlanError('This JSON has no format_version, so it is not output from terraform show -json.')
  if (!/^1\./.test(raw.format_version)) throw new PlanError(`Plan format ${raw.format_version} is not supported; Radius reads format 1.x.`)
  if (!('resource_changes' in raw) && 'values' in raw && !('planned_values' in raw)) {
    throw new PlanError('This is a state file, not a plan. Run `terraform show -json plan.out` on a saved plan.')
  }
  const list = raw.resource_changes ?? []
  if (!Array.isArray(list)) throw new PlanError('resource_changes is not a list.')
  if (list.length > MAX_CHANGES) throw new PlanError(`This plan changes more than ${MAX_CHANGES.toLocaleString('en')} resources.`)

  const changes: Change[] = []
  for (const rc of list) {
    if (!isObj(rc) || typeof rc.address !== 'string' || !isObj(rc.change) || !Array.isArray(rc.change.actions)) {
      throw new PlanError('A resource change is malformed.')
    }
    if (rc.mode === 'data') continue
    const c = rc.change
    let kind = kindOf(c.actions as string[])
    const previous = typeof rc.previous_address === 'string' ? rc.previous_address : undefined
    if (kind === 'noop' && previous && previous !== rc.address) kind = 'move'
    const { module, type, name } = splitAddress(rc.address)
    changes.push({
      address: rc.address,
      previousAddress: previous,
      module: typeof rc.module_address === 'string' ? rc.module_address : module,
      type: typeof rc.type === 'string' ? rc.type : type,
      name: typeof rc.name === 'string' ? rc.name : name,
      provider: typeof rc.provider_name === 'string' ? rc.provider_name.replace(/^registry\.(terraform|opentofu)\.io\//, '') : '',
      kind,
      createFirst: (c.actions as string[])[0] === 'create' && kind === 'replace',
      before: (c.before ?? null) as Json,
      after: (c.after ?? null) as Json,
      afterUnknown: (c.after_unknown ?? {}) as Json,
      beforeSensitive: (c.before_sensitive ?? false) as Json,
      afterSensitive: (c.after_sensitive ?? false) as Json,
      replacePaths: Array.isArray(c.replace_paths) ? (c.replace_paths as (string | number)[][]) : [],
      reason: typeof rc.action_reason === 'string' ? rc.action_reason : undefined,
    })
  }
  return {
    terraformVersion: typeof raw.terraform_version === 'string' ? raw.terraform_version : 'unknown',
    formatVersion: raw.format_version,
    changes,
    drift: Array.isArray(raw.resource_drift) ? raw.resource_drift.length : 0,
  }
}
