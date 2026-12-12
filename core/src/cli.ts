#!/usr/bin/env node
// radius check <plan.json>: the same review the web app shows, for CI.

import { readFileSync, statSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { MAX_PLAN_BYTES, parsePlan, PlanError } from './plan.ts'
import { analyse, countsLine, markdown, VERDICT_TEXT } from './report.ts'
import { movedBlock, RULES } from './rules.ts'

const USAGE = `Usage:
  terraform show -json plan.out > plan.json
  radius check <plan.json|-> [options]

Options:
  --fail-on <level>  hold (default), review or never: exit 1 at this verdict or worse
  --format <f>       text (default), markdown or json
`

function fail(message: string, code = 2): never {
  process.stderr.write(`radius: ${message}\n`)
  process.exit(code)
}

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    'fail-on': { type: 'string', default: 'hold' },
    format: { type: 'string', default: 'text' },
    help: { type: 'boolean', short: 'h' },
  },
})

if (values.help) {
  process.stdout.write(USAGE)
  process.exit(0)
}
const [command, file] = positionals
if (command !== 'check' || !file) fail(`expected "check <plan.json>"\n\n${USAGE}`)
const failOn = values['fail-on']
if (!['hold', 'review', 'never'].includes(failOn)) fail('--fail-on must be hold, review or never')
if (!['text', 'markdown', 'json'].includes(values.format)) fail('--format must be text, markdown or json')

let text: string
try {
  if (file !== '-' && statSync(file).size > MAX_PLAN_BYTES) fail(`${file} is over 50 MB`)
  text = readFileSync(file === '-' ? 0 : file, 'utf8')
} catch (e) {
  fail(`cannot read ${file}: ${(e as Error).message}`)
}

let report
try {
  report = analyse(parsePlan(text))
} catch (e) {
  if (e instanceof PlanError) fail(e.message)
  throw e
}

if (values.format === 'json') {
  const { plan, ...rest } = report
  process.stdout.write(`${JSON.stringify({ terraformVersion: plan.terraformVersion, ...rest }, null, 2)}\n`)
} else if (values.format === 'markdown') {
  process.stdout.write(markdown(report))
} else {
  const out = [`${VERDICT_TEXT[report.verdict]}`, `${countsLine(report.counts)}.`, '']
  for (const f of report.findings) {
    out.push(`${f.severity.toUpperCase().padEnd(7)}${RULES[f.rule].name}: ${f.title}`)
    for (const e of f.evidence) out.push(`         ${e.path}: ${e.before || '(none)'} -> ${e.after}`)
    if (f.moved) out.push(...movedBlock(f.moved).split('\n').map((l) => `         ${l}`))
  }
  process.stdout.write(`${out.join('\n')}\n`)
}

const rank = { routine: 0, review: 1, hold: 2 }
if (failOn !== 'never' && rank[report.verdict] >= rank[failOn as 'hold' | 'review']) process.exit(1)
