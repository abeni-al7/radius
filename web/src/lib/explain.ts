// The Explain prompt. It carries rule names, severities, addresses, titles
// and attribute paths; before and after values never leave the page.

import { RULES, type Finding, type Verdict } from '@radius/core'

export function buildPrompt(verdict: Verdict, countsLine: string, findings: Finding[]): string {
  const lines = findings.map((f, i) => {
    const paths = f.evidence.map((e) => e.path).filter((p) => p !== 'ingress')
    return `T${i + 1}. [${f.severity}] ${RULES[f.rule].name}: ${f.title}.${paths.length ? ` Attributes: ${paths.join(', ')}.` : ''}${f.moved ? ' A moved block is suggested.' : ''}`
  })
  return [
    'You are helping an engineer review a Terraform plan before approving the pull request.',
    'A rule-based reviewer produced the findings below. Values were removed; you see only resource addresses, rule names and attribute paths.',
    `Verdict: ${verdict}. Changes: ${countsLine}.`,
    '',
    ...(lines.length ? lines : ['No findings.']),
    '',
    'Write a short review in plain English for the pull request, under 220 words:',
    '1. One sentence on the overall risk.',
    '2. For the findings that matter most, what could go wrong on apply and what to ask the author, citing tags as [T1], [T2].',
    '3. Anything the author should check that the rules cannot see (for example data migration or downtime), flagged as a question.',
    'Cite only tags that exist. Do not invent attribute values, resource names or provider behaviour you are not sure of. No headings, no bold.',
  ].join('\n')
}

/** Tag numbers the answer cites, split into ones that exist and ones that do not. */
export function citations(text: string, count: number): { known: number[]; unknown: number[] } {
  const seen = new Set<number>()
  for (const m of text.matchAll(/\bT(\d{1,4})\b/g)) seen.add(Number(m[1]))
  const all = [...seen].sort((a, b) => a - b)
  return { known: all.filter((n) => n >= 1 && n <= count), unknown: all.filter((n) => n < 1 || n > count) }
}
