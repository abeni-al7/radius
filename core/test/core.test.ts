import { describe, expect, it } from 'vitest'
import { diff, MASK } from '../src/diff.ts'
import { ordersPlan, tagsPlan } from '../src/examples.ts'
import { kindOf, parsePlan, PlanError, splitAddress, type Plan } from '../src/plan.ts'
import { analyse, markdown } from '../src/report.ts'
import { checkShared, ShareError, toShared } from '../src/share.ts'
import { isStateful, review, similarity } from '../src/rules.ts'

const planOf = (changes: object[]): Plan => parsePlan(JSON.stringify({ format_version: '1.2', terraform_version: '1.9.8', resource_changes: changes }))

const rc = (address: string, actions: string[], before: object | null, after: object | null, change: object = {}, extra: object = {}) => {
  const [type, name] = address.split('.').slice(-2)
  return { address, mode: 'managed', type, name, provider_name: 'registry.terraform.io/hashicorp/aws', change: { actions, before, after, after_unknown: {}, ...change }, ...extra }
}

describe('reading plans', () => {
  it('maps action lists to kinds', () => {
    expect(kindOf(['delete', 'create'])).toBe('replace')
    expect(kindOf(['create', 'delete'])).toBe('replace')
    expect(kindOf(['no-op'])).toBe('noop')
    expect(() => kindOf(['explode'])).toThrow(PlanError)
  })

  it('splits addresses with modules, indexes and dotted keys', () => {
    expect(splitAddress('module.net.module.sg.aws_security_group.this["a.b"]')).toEqual({ module: 'module.net.module.sg', type: 'aws_security_group', name: 'this["a.b"]' })
    expect(splitAddress('aws_instance.web[0]')).toEqual({ module: '', type: 'aws_instance', name: 'web[0]' })
  })

  it('explains what to run when given the wrong thing', () => {
    expect(() => parsePlan('Terraform will perform the following actions:')).toThrow(/terraform show -json/)
    expect(() => parsePlan('{"format_version":"1.0","values":{}}')).toThrow(/state file/)
    expect(() => parsePlan('{"resource_changes":[]}')).toThrow(/format_version/)
    expect(() => parsePlan('{"format_version":"2.0","resource_changes":[]}')).toThrow(/not supported/)
    expect(() => parsePlan('[1]')).toThrow(/not a Terraform plan/)
  })

  it('treats a no-op with a previous address as a move and skips data sources', () => {
    const plan = planOf([
      rc('module.m.aws_s3_bucket.logs', ['no-op'], {}, {}, {}, { previous_address: 'aws_s3_bucket.logs' }),
      { ...rc('data.aws_iam_policy_document.x', ['read'], null, {}), mode: 'data' },
    ])
    expect(plan.changes.map((c) => c.kind)).toEqual(['move'])
  })
})

describe('the attribute diff', () => {
  it('masks sensitive values and marks forcing paths', () => {
    const [c] = planOf([
      rc('aws_db_instance.a', ['delete', 'create'], { password: 'old', engine_version: '15', tags: { a: '1' } }, { password: 'new', engine_version: '16', tags: { a: '1' } }, {
        before_sensitive: { password: true },
        after_sensitive: { password: true },
        replace_paths: [['engine_version']],
      }),
    ]).changes
    const leaves = diff(c!)
    expect(leaves.map((l) => [l.path.join('.'), l.before, l.after, l.forcesReplacement])).toEqual([
      ['engine_version', '15', '16', true],
      ['password', MASK, MASK, false],
    ])
    expect(JSON.stringify(leaves)).not.toMatch(/"old"|"new"/)
  })

  it('reports values known only after apply', () => {
    const [c] = planOf([rc('aws_instance.a', ['update'], { ami: 'x', private_ip: '10.0.0.1' }, { ami: 'x' }, { after_unknown: { private_ip: true } })]).changes
    expect(diff(c!)).toMatchObject([{ path: ['private_ip'], unknown: true, after: undefined }])
  })
})

describe('the rules', () => {
  it('knows which types hold data', () => {
    expect(isStateful('aws_db_instance')).toBe(true)
    expect(isStateful('aws_fsx_lustre_file_system')).toBe(true)
    expect(isStateful('aws_instance')).toBe(false)
  })

  it('scores identical settings as 1 and ignores ids and unknowns', () => {
    expect(similarity({ name: 'q', id: 'a', arn: 'x' }, { name: 'q', id: 'b' }, { arn: true })).toBe(1)
    expect(similarity({ name: 'q', size: 1 }, { name: 'r', size: 2 }, {})).toBe(0)
  })

  it('reviews the orders example worst first', () => {
    const r = analyse(parsePlan(JSON.stringify(ordersPlan)))
    expect(r.verdict).toBe('hold')
    expect(r.counts).toMatchObject({ create: 2, update: 5, replace: 2, delete: 1, move: 1, noop: 1 })
    expect(r.findings.map((f) => `${f.severity} ${f.rule} ${f.address}`)).toEqual([
      'hold stateful-replace aws_db_instance.orders',
      'hold exposure aws_security_group.bastion',
      'hold refactor aws_sqs_queue.jobs',
      'review iam aws_iam_role_policy.worker',
      'review protection aws_s3_bucket_versioning.exports',
      'note replace aws_instance.web[0]',
      'note secret aws_secretsmanager_secret_version.stripe',
    ])
    expect(r.findings[1]!.evidence[0]!.after).toBe('tcp port 22 from 0.0.0.0/0')
    expect(r.findings[2]!.moved).toEqual({ from: 'aws_sqs_queue.jobs', to: 'module.queues.aws_sqs_queue.jobs' })
  })

  it('calls the tags example routine', () => {
    const r = analyse(parsePlan(JSON.stringify(tagsPlan)))
    expect(r.verdict).toBe('routine')
    expect(r.findings).toEqual([])
  })

  it('destroys of stateful resources hold unless they pair with a create', () => {
    const lone = review(planOf([rc('aws_s3_bucket.a', ['delete'], { bucket: 'a' }, null)]))
    expect(lone).toMatchObject([{ rule: 'stateful-destroy', severity: 'hold' }])
    const unlike = review(planOf([rc('aws_s3_bucket.a', ['delete'], { bucket: 'a', acl: 'private' }, null), rc('aws_s3_bucket.b', ['create'], null, { bucket: 'b', acl: 'log' })]))
    expect(unlike.map((f) => f.rule)).toEqual(['stateful-destroy'])
  })

  it('pairs each destroy with at most one create, best match first', () => {
    const q = { name: 'jobs', delay_seconds: 0, visibility_timeout_seconds: 30, message_retention_seconds: 60 }
    const f = review(planOf([
      rc('aws_sqs_queue.old', ['delete'], q, null),
      rc('aws_sqs_queue.near', ['create'], null, { ...q, delay_seconds: 5 }),
      rc('aws_sqs_queue.same', ['create'], null, q),
    ])).filter((x) => x.rule === 'refactor')
    expect(f.map((x) => x.moved)).toEqual([{ from: 'aws_sqs_queue.old', to: 'aws_sqs_queue.same' }])
  })

  it('flags world-open ingress by port', () => {
    const sg = (ingress: object[]) => ({ name: 'sg', ingress })
    const https = { cidr_blocks: ['0.0.0.0/0'], from_port: 443, to_port: 443, protocol: 'tcp' }
    const all = { cidr_blocks: [], ipv6_cidr_blocks: ['::/0'], from_port: 0, to_port: 0, protocol: '-1' }
    const f = review(planOf([rc('aws_security_group.web', ['update'], sg([]), sg([https])), rc('aws_security_group.db', ['update'], sg([]), sg([all]))]))
    expect(f.map((x) => [x.address, x.severity, x.evidence[0]!.after])).toEqual([
      ['aws_security_group.db', 'hold', 'any protocol all ports from ::/0'],
      ['aws_security_group.web', 'review', 'tcp port 443 from 0.0.0.0/0'],
    ])
    const unchanged = review(planOf([rc('aws_security_group.web', ['update'], { ...sg([https]), description: 'a' }, { ...sg([https]), description: 'b' })]))
    expect(unchanged).toEqual([])
  })

  it('flags IAM growth but not policies that were already broad', () => {
    const pol = (a: string, r: string) => JSON.stringify({ Statement: { Effect: 'Allow', Action: a, Resource: r } })
    expect(review(planOf([rc('aws_iam_policy.p', ['update'], { policy: pol('s3:GetObject', 'arn:aws:s3:::b/*') }, { policy: pol('*', '*') })]))).toMatchObject([{ rule: 'iam', severity: 'hold' }])
    expect(review(planOf([rc('aws_iam_policy.p', ['update'], { policy: pol('*', '*'), path: '/' }, { policy: pol('*', '*'), path: '/x/' })]))).toEqual([])
    expect(review(planOf([rc('aws_iam_role_policy_attachment.a', ['create'], null, { policy_arn: 'arn:aws:iam::aws:policy/AdministratorAccess', role: 'ci' })]))).toMatchObject([{ rule: 'iam', severity: 'hold' }])
    // A Deny statement with a wildcard is a restriction, not a grant.
    const deny = JSON.stringify({ Statement: [{ Effect: 'Deny', Action: '*', Resource: '*' }] })
    expect(review(planOf([rc('aws_iam_policy.p', ['create'], null, { policy: deny })]))).toEqual([])
  })

  it('flags protection turned off but not on', () => {
    const off = review(planOf([rc('aws_db_instance.a', ['update'], { deletion_protection: true, backup_retention_period: 7 }, { deletion_protection: false, backup_retention_period: 0 })]))
    expect(off.map((f) => f.rule)).toEqual(['protection', 'protection'])
    const on = review(planOf([rc('aws_db_instance.a', ['update'], { deletion_protection: false }, { deletion_protection: true })]))
    expect(on).toEqual([])
  })
})

describe('the comment', () => {
  it('writes a table and the moved blocks, never secrets', () => {
    const md = markdown(analyse(parsePlan(JSON.stringify(ordersPlan))))
    expect(md).toContain('### Radius: hold')
    expect(md).toContain('moved {\n  from = aws_sqs_queue.jobs\n  to   = module.queues.aws_sqs_queue.jobs\n}')
    expect(md).not.toMatch(/sk_example|example-not-a-real-password/)
  })

  it('escapes pipes in addresses', () => {
    const md = markdown(analyse(planOf([rc('aws_s3_bucket.a["x|y"]', ['delete'], { bucket: 'a' }, null)])))
    expect(md).toContain('x\\|y')
  })
})

describe('sharing', () => {
  const r = analyse(parsePlan(JSON.stringify(ordersPlan)))

  it('matches the fixture the Go server tests read', async () => {
    const { readFileSync } = await import('node:fs')
    const fixture = JSON.parse(readFileSync(new URL('../../server/internal/api/testdata/orders-review.json', import.meta.url), 'utf8'))
    expect(toShared(r, 'Orders service: queue moved into a module', true)).toEqual(fixture)
  })

  it('drops values when asked and keeps paths', () => {
    const s = toShared(r, 'x', false)
    expect(s.findings.flatMap((f) => f.evidence).every((e) => e.before === '' && e.after === '' && e.path)).toBe(true)
    expect(JSON.stringify(s)).not.toContain('0.0.0.0/0')
  })

  it('rebuilds from known fields and refuses the unknown', () => {
    const s = toShared(r, 'x', true)
    const extra = { ...s, plan: { secret: 1 }, findings: [{ ...s.findings[0], html: '<b>' }] }
    expect(JSON.stringify(checkShared(extra))).not.toMatch(/secret|html/)
    expect(() => checkShared({ ...s, verdict: 'ship' })).toThrow(ShareError)
    expect(() => checkShared({ ...s, findings: [{ ...s.findings[0], rule: 'x' }] })).toThrow(ShareError)
    expect(() => checkShared({ ...s, title: 'a\u0000b' })).toThrow(ShareError)
  })
})
