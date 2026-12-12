// The review rules. Each finding names a resource, a rule, the evidence (the
// attribute and its old and new values) and what to do about it.

import { diff, pathText, show, type Leaf } from './diff.ts'
import type { Change, Json, Plan } from './plan.ts'

export type Severity = 'hold' | 'review' | 'note'

export type RuleId = 'stateful-destroy' | 'stateful-replace' | 'replace' | 'refactor' | 'exposure' | 'iam' | 'protection' | 'secret'

export interface Evidence {
  path: string
  before: string
  after: string
}

export interface Finding {
  id: string
  rule: RuleId
  severity: Severity
  address: string
  title: string
  detail: string
  evidence: Evidence[]
  /** A `moved` block to paste, for refactors. */
  moved?: { from: string; to: string }
}

export const RULES: Record<RuleId, { name: string; why: string }> = {
  'stateful-destroy': { name: 'Data destroyed', why: 'The resource holds data or identity that does not come back when it is recreated.' },
  'stateful-replace': { name: 'Data replaced', why: 'A changed attribute forces Terraform to destroy and recreate a resource that holds data.' },
  replace: { name: 'Replaced', why: 'A changed attribute forces Terraform to destroy and recreate the resource; its ID and anything pointing at it changes.' },
  refactor: { name: 'Rename without a moved block', why: 'A destroy and a create of the same type with near-identical settings is usually a rename or a move into a module. Without a moved block, apply deletes the real object.' },
  exposure: { name: 'Network exposure widened', why: 'The change opens a port, a bucket or a database to more of the internet.' },
  iam: { name: 'Permissions widened', why: 'The change grants broader actions, resources or roles.' },
  protection: { name: 'Protection removed', why: 'A safeguard against data loss is being turned off.' },
  secret: { name: 'Secret value changes', why: 'A sensitive value changes; the services that use it may need a coordinated rollout.' },
}

/** Resource types whose loss loses data, identity or history. Prefix matches end in an underscore. */
const STATEFUL = [
  'aws_db_instance', 'aws_rds_cluster', 'aws_rds_cluster_instance', 'aws_s3_bucket', 'aws_ebs_volume', 'aws_efs_file_system', 'aws_fsx_',
  'aws_dynamodb_table', 'aws_elasticache_cluster', 'aws_elasticache_replication_group', 'aws_memorydb_cluster', 'aws_docdb_cluster',
  'aws_neptune_cluster', 'aws_redshift_cluster', 'aws_opensearch_domain', 'aws_elasticsearch_domain', 'aws_route53_zone', 'aws_kms_key',
  'aws_sqs_queue', 'aws_kinesis_stream', 'aws_msk_cluster', 'aws_secretsmanager_secret', 'aws_ecr_repository', 'aws_cloudwatch_log_group',
  'aws_cognito_user_pool', 'aws_backup_vault', 'aws_glacier_vault', 'aws_timestreamwrite_table',
  'google_sql_database_instance', 'google_sql_database', 'google_storage_bucket', 'google_compute_disk', 'google_bigquery_dataset',
  'google_bigquery_table', 'google_spanner_', 'google_bigtable_', 'google_filestore_instance', 'google_kms_crypto_key', 'google_redis_instance',
  'google_dns_managed_zone', 'google_pubsub_topic', 'google_firestore_database',
  'azurerm_storage_account', 'azurerm_mssql_database', 'azurerm_mssql_server', 'azurerm_postgresql_', 'azurerm_mysql_', 'azurerm_cosmosdb_',
  'azurerm_managed_disk', 'azurerm_key_vault', 'azurerm_redis_cache', 'azurerm_dns_zone',
  'kubernetes_persistent_volume_claim', 'kubernetes_persistent_volume', 'digitalocean_database_cluster', 'digitalocean_volume',
]

export function isStateful(type: string): boolean {
  return STATEFUL.some((t) => (t.endsWith('_') ? type.startsWith(t) : type === t))
}

/** Attributes that never identify a resource; ignored when matching destroys to creates. */
const VOLATILE = /^(id|arn|tags_all|owner_id|self_link|creation_date|create_date|created_at|etag|version_id|unique_id|.*_id|.*_arn)$/

const isObj = (x: unknown): x is Record<string, Json> => !!x && typeof x === 'object' && !Array.isArray(x)

function flatten(x: Json, prefix = '', out: Map<string, string> = new Map()): Map<string, string> {
  if (isObj(x)) for (const [k, v] of Object.entries(x)) {
    if (!prefix && VOLATILE.test(k)) continue
    flatten(v, prefix ? `${prefix}.${k}` : k, out)
  }
  else if (Array.isArray(x)) x.forEach((v, i) => flatten(v, `${prefix}[${i}]`, out))
  else if (x !== null && x !== '' && !(Array.isArray(x) && !x.length)) out.set(prefix, JSON.stringify(x))
  return out
}

/** How alike a destroyed object and a created one are, 0 to 1, over known attributes. */
export function similarity(before: Json, after: Json, afterUnknown: Json): number {
  const a = flatten(before)
  const b = flatten(after)
  const unknown = flatten(afterUnknown)
  let same = 0
  let total = 0
  for (const [k, v] of b) {
    if (unknown.has(k)) continue
    total++
    if (a.get(k) === v) same++
  }
  for (const k of a.keys()) if (!b.has(k) && !unknown.has(k)) total++
  return total ? same / total : 0
}

const ev = (l: Leaf): Evidence => ({ path: pathText(l.path), before: show(l.before), after: l.unknown ? '(known after apply)' : show(l.after) })

const OPEN_V4 = '0.0.0.0/0'
const OPEN_V6 = '::/0'
const SENSITIVE_PORTS = new Set([22, 3389, 3306, 5432, 1433, 1521, 6379, 27017, 9200, 5601, 11211, 2375, 2379, 9092])

function portsOf(rule: Record<string, Json>): [number, number] | null {
  const from = Number(rule.from_port ?? rule.port ?? -1)
  const to = Number(rule.to_port ?? rule.port ?? from)
  if (!Number.isFinite(from)) return null
  return [from, to]
}

function hitsSensitivePort(range: [number, number] | null): boolean {
  if (!range) return true
  const [a, b] = range
  if (a <= 0 && (b <= 0 || b >= 65535)) return true
  for (const p of SENSITIVE_PORTS) if (p >= a && p <= b) return true
  return false
}

function ruleText(r: Record<string, Json>): string {
  const p = portsOf(r)
  const proto = typeof r.protocol === 'string' && r.protocol !== '-1' ? r.protocol : 'any protocol'
  const where = [r.cidr_blocks, r.ipv6_cidr_blocks, r.source_ranges, r.cidr_ipv4, r.cidr_ipv6, r.source_address_prefix, r.source_address_prefixes]
    .flatMap((v) => (Array.isArray(v) ? v : v == null || v === '' ? [] : [v]))
    .filter((v): v is string => typeof v === 'string')
  const ports = !p || (p[0] <= 0 && p[1] <= 0) || (p[0] <= 0 && p[1] >= 65535) ? 'all ports' : p[0] === p[1] ? `port ${p[0]}` : `ports ${p[0]}-${p[1]}`
  return `${proto} ${ports} from ${where.join(', ') || 'anywhere'}`
}

function opensToWorld(r: Record<string, Json>): boolean {
  const list = [r.cidr_blocks, r.ipv6_cidr_blocks, r.source_ranges, r.cidr_ipv4, r.cidr_ipv6, r.source_address_prefix, r.source_address_prefixes]
  return list.some((v) => (Array.isArray(v) ? v.some((x) => x === OPEN_V4 || x === OPEN_V6 || x === '*' || x === 'Internet') : v === OPEN_V4 || v === OPEN_V6 || v === '*' || v === 'Internet'))
}

/** Ingress rules (as objects) present after the change and not before. */
function newIngress(c: Change): Record<string, Json>[] {
  const pick = (x: Json): Record<string, Json>[] => {
    if (!isObj(x)) return []
    if (c.type === 'aws_security_group') return Array.isArray(x.ingress) ? x.ingress.filter(isObj) : []
    if (c.type === 'aws_security_group_rule') return x.type === 'ingress' ? [x] : []
    if (c.type === 'aws_vpc_security_group_ingress_rule') return [x]
    if (c.type === 'google_compute_firewall') return x.direction === 'EGRESS' ? [] : [{ ...x, from_port: 0, to_port: 65535 }]
    if (c.type === 'azurerm_network_security_rule') return x.direction === 'Inbound' && x.access === 'Allow' ? [{ ...x, port: Number(x.destination_port_range) || -1 }] : []
    return []
  }
  const before = new Set(pick(c.before).map((r) => JSON.stringify(r)))
  return pick(c.after).filter((r) => !before.has(JSON.stringify(r)))
}

interface Statement {
  Effect?: string
  Action?: string | string[]
  NotAction?: string | string[]
  Resource?: string | string[]
}

function statements(policy: Json | undefined): Statement[] {
  if (typeof policy !== 'string') return []
  try {
    const doc = JSON.parse(policy) as { Statement?: Statement | Statement[] }
    const s = doc.Statement
    return (Array.isArray(s) ? s : s ? [s] : []).filter((x) => x && x.Effect !== 'Deny')
  } catch {
    return []
  }
}

const list = (x: string | string[] | undefined) => (Array.isArray(x) ? x : x ? [x] : [])

/** Broad grants in a policy: wildcard actions, wildcard resources, PassRole, NotAction. */
function broadGrants(policy: Json | undefined): Set<string> {
  const out = new Set<string>()
  for (const s of statements(policy)) {
    for (const a of list(s.Action)) {
      if (a === '*') out.add('every action ("*")')
      else if (/^[a-z0-9-]+:\*$/i.test(a)) out.add(`every ${a.split(':')[0]} action ("${a}")`)
      else if (a.toLowerCase() === 'iam:passrole') out.add('iam:PassRole')
    }
    if (list(s.NotAction).length) out.add('NotAction (everything except a list)')
    if (list(s.Resource).includes('*') && list(s.Action).length) out.add('every resource ("*")')
  }
  return out
}

const ADMIN_POLICIES = /arn:aws:iam::aws:policy\/(AdministratorAccess|PowerUserAccess|IAMFullAccess)$/
const ADMIN_ROLES = /^roles\/(owner|editor|iam\.securityAdmin|resourcemanager\.projectIamAdmin)$|^(Owner|Contributor|User Access Administrator)$/

const PROTECTION: { path: RegExp; from: (v: Json | undefined) => boolean; to: (v: Json | undefined) => boolean; title: string; what: string; severity: Severity }[] = [
  { path: /^deletion_protection(_enabled)?$/, from: (v) => v === true || v === 'ENABLED', to: (v) => v === false || v === 'DISABLED', title: 'turns off deletion protection', what: 'Deletion protection is turned off.', severity: 'hold' },
  { path: /^skip_final_snapshot$/, from: (v) => v === false, to: (v) => v === true, title: 'skips the final snapshot', what: 'No final snapshot will be taken if this database is deleted.', severity: 'review' },
  { path: /^(backup_retention_period|backup_retention_days)$/, from: (v) => typeof v === 'number' && v > 0, to: (v) => v === 0, title: 'turns off automated backups', what: 'Automated backups are turned off.', severity: 'hold' },
  { path: /^(storage_encrypted|encrypted)$/, from: (v) => v === true, to: (v) => v === false, title: 'turns off encryption at rest', what: 'Encryption at rest is turned off.', severity: 'review' },
  { path: /^force_destroy$/, from: (v) => v !== true, to: (v) => v === true, title: 'turns on force_destroy', what: 'force_destroy lets Terraform delete the bucket with everything in it.', severity: 'review' },
  { path: /^versioning_configuration\[0\]\.status$|^versioning\[0\]\.enabled$/, from: (v) => v === 'Enabled' || v === true, to: (v) => v === 'Suspended' || v === 'Disabled' || v === false, title: 'suspends versioning', what: 'Versioning is suspended, so overwritten and deleted objects cannot be recovered.', severity: 'review' },
  { path: /^point_in_time_recovery\[0\]\.enabled$/, from: (v) => v === true, to: (v) => v === false, title: 'turns off point-in-time recovery', what: 'Point-in-time recovery is turned off.', severity: 'hold' },
  { path: /^prevent_destroy$|^termination_protection$|^disable_api_termination$/, from: (v) => v === true, to: (v) => v === false, title: 'turns off termination protection', what: 'Termination protection is turned off.', severity: 'review' },
]

export function review(plan: Plan): Finding[] {
  const findings: Finding[] = []
  const add = (f: Omit<Finding, 'id'>) => findings.push({ ...f, id: `${f.rule}:${f.address}:${findings.length}` })

  // Refactors: pair destroys with creates of the same type before judging either.
  const deletes = plan.changes.filter((c) => c.kind === 'delete')
  const creates = plan.changes.filter((c) => c.kind === 'create')
  const paired = new Set<string>()
  const candidates: { d: Change; c: Change; score: number }[] = []
  for (const d of deletes) {
    for (const c of creates) {
      if (c.type !== d.type || c.provider !== d.provider) continue
      const score = similarity(d.before, c.after, c.afterUnknown)
      if (score >= 0.75) candidates.push({ d, c, score })
    }
  }
  candidates.sort((x, y) => y.score - x.score)
  for (const { d, c, score } of candidates) {
    if (paired.has(d.address) || paired.has(c.address)) continue
    paired.add(d.address)
    paired.add(c.address)
    add({
      rule: 'refactor',
      severity: isStateful(d.type) ? 'hold' : 'review',
      address: d.address,
      title: `${d.address} is destroyed and ${c.address} created with ${Math.round(score * 100)}% of the same settings`,
      detail: `${isStateful(d.type) ? 'This resource holds data. ' : ''}If this is a rename or a move, add a moved block so Terraform keeps the existing object.`,
      evidence: [],
      moved: { from: d.address, to: c.address },
    })
  }

  for (const c of plan.changes) {
    if (c.kind === 'noop' || c.kind === 'read' || c.kind === 'move') continue
    const leaves = c.kind === 'delete' ? [] : diff(c)
    const stateful = isStateful(c.type)

    if (c.kind === 'delete' && !paired.has(c.address) && stateful) {
      add({
        rule: 'stateful-destroy',
        severity: 'hold',
        address: c.address,
        title: `${c.address} is destroyed`,
        detail: c.reason === 'delete_because_no_resource_config' ? 'It was removed from the configuration.' : c.reason ? `Terraform's reason: ${c.reason.replaceAll('_', ' ')}.` : 'Its data goes with it.',
        evidence: [],
      })
    }

    if (c.kind === 'replace') {
      const forcing = leaves.filter((l) => l.forcesReplacement)
      add({
        rule: stateful ? 'stateful-replace' : 'replace',
        severity: stateful ? 'hold' : 'note',
        address: c.address,
        title: `${c.address} is replaced${forcing.length ? ` because ${forcing.map((l) => pathText(l.path)).slice(0, 3).join(', ')} changed` : ''}`,
        detail: `${c.createFirst ? 'The new object is created before the old one is destroyed.' : 'The old object is destroyed before the new one is created.'}${stateful ? ' Its data does not move to the new object.' : ''}`,
        evidence: forcing.slice(0, 6).map(ev),
      })
    }

    if (c.kind === 'create' || c.kind === 'update' || c.kind === 'replace') {
      // Network exposure.
      const opened = newIngress(c).filter(opensToWorld)
      if (opened.length) {
        const risky = opened.some((r) => hitsSensitivePort(portsOf(r)))
        const ports = opened.map((r) => portsOf(r)).map((p) => (!p || (p[0] <= 0 && p[1] <= 0) ? 'all ports' : p[0] === p[1] ? `port ${p[0]}` : `ports ${p[0]}-${p[1]}`))
        add({
          rule: 'exposure',
          severity: risky ? 'hold' : 'review',
          address: c.address,
          title: `${c.address} accepts ${[...new Set(ports)].join(', ')} from anywhere`,
          detail: risky ? 'Admin, database and cache ports open to the internet are scanned within minutes.' : 'Check that this service is meant to be public.',
          evidence: opened.slice(0, 4).map((r) => ({ path: 'ingress', before: '', after: ruleText(r) })),
        })
      }
      for (const l of leaves) {
        const p = pathText(l.path)
        if (p === 'publicly_accessible' && l.after === true && l.before !== true) {
          add({ rule: 'exposure', severity: 'hold', address: c.address, title: `${c.address} becomes reachable from the internet`, detail: 'The database gets a public address.', evidence: [ev(l)] })
        }
        if (c.type === 'aws_s3_bucket_public_access_block' && /^(block_public_acls|block_public_policy|ignore_public_acls|restrict_public_buckets)$/.test(p) && l.after === false && l.before !== false) {
          add({ rule: 'exposure', severity: 'hold', address: c.address, title: `${c.address} stops blocking public access (${p})`, detail: 'Objects in the bucket can be made public.', evidence: [ev(l)] })
        }
        if (/^acl$/.test(p) && typeof l.after === 'string' && /^public-read/.test(l.after)) {
          add({ rule: 'exposure', severity: 'hold', address: c.address, title: `${c.address} becomes ${l.after}`, detail: 'Anyone can read the objects.', evidence: [ev(l)] })
        }
        if (/^(members?|member)$/.test(p) && (l.after === 'allUsers' || l.after === 'allAuthenticatedUsers')) {
          add({ rule: 'exposure', severity: 'hold', address: c.address, title: `${c.address} grants access to ${l.after}`, detail: 'The grant covers anyone on the internet.', evidence: [ev(l)] })
        }
      }

      // Permissions.
      const policyKey = isObj(c.after) && typeof c.after.policy === 'string' ? 'policy' : isObj(c.after) && typeof c.after.inline_policy === 'string' ? 'inline_policy' : null
      if (policyKey && isObj(c.after)) {
        const before = broadGrants(isObj(c.before) ? c.before[policyKey] : undefined)
        const grown = [...broadGrants(c.after[policyKey])].filter((g) => !before.has(g))
        if (grown.length) {
          add({
            rule: 'iam',
            severity: grown.some((g) => g.startsWith('every action') || g === 'NotAction (everything except a list)') ? 'hold' : 'review',
            address: c.address,
            title: `${c.address} now grants ${grown.join(', ')}`,
            detail: 'Narrow the actions and resources to what the workload uses.',
            evidence: [{ path: policyKey, before: c.kind === 'create' ? '(new)' : '(narrower)', after: grown.join('; ') }],
          })
        }
      }
      if (isObj(c.after)) {
        const arn = c.after.policy_arn
        if (typeof arn === 'string' && ADMIN_POLICIES.test(arn) && !(isObj(c.before) && c.before.policy_arn === arn)) {
          add({ rule: 'iam', severity: 'hold', address: c.address, title: `${c.address} attaches ${arn.split('/').pop()}`, detail: 'An administrator-level managed policy.', evidence: [{ path: 'policy_arn', before: show(isObj(c.before) ? c.before.policy_arn : null), after: show(arn) }] })
        }
        const role = c.after.role ?? c.after.role_definition_name
        if (typeof role === 'string' && ADMIN_ROLES.test(role) && !(isObj(c.before) && (c.before.role ?? c.before.role_definition_name) === role)) {
          add({ rule: 'iam', severity: 'hold', address: c.address, title: `${c.address} grants ${role}`, detail: 'A role that can change almost anything in the project or subscription.', evidence: [{ path: 'role', before: '', after: show(role) }] })
        }
      }

      // Protection removed, and secrets.
      if (c.kind !== 'create') {
        for (const l of leaves) {
          const p = pathText(l.path)
          for (const rule of PROTECTION) {
            if (rule.path.test(p) && rule.from(l.before) && rule.to(l.after)) {
              add({ rule: 'protection', severity: rule.severity, address: c.address, title: `${c.address} ${rule.title}`, detail: rule.what, evidence: [ev(l)] })
            }
          }
        }
        const secrets = leaves.filter((l) => l.sensitive && !l.unknown && l.before !== undefined && l.before !== null)
        if (secrets.length) {
          add({
            rule: 'secret',
            severity: 'note',
            address: c.address,
            title: `${c.address} changes ${secrets.map((l) => pathText(l.path)).slice(0, 3).join(', ')}`,
            detail: 'The value is sensitive, so Radius does not show it.',
            evidence: secrets.slice(0, 3).map(ev),
          })
        }
      }
    }
  }
  const order: Record<Severity, number> = { hold: 0, review: 1, note: 2 }
  return findings.sort((a, b) => order[a.severity] - order[b.severity] || a.address.localeCompare(b.address))
}

export type Verdict = 'hold' | 'review' | 'routine'

export function verdictOf(findings: Finding[]): Verdict {
  if (findings.some((f) => f.severity === 'hold')) return 'hold'
  if (findings.some((f) => f.severity === 'review')) return 'review'
  return 'routine'
}

export function movedBlock(m: { from: string; to: string }): string {
  return `moved {\n  from = ${m.from}\n  to   = ${m.to}\n}`
}
