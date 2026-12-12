import { describe, expect, it } from 'vitest'
import { analyse, countsLine, ordersPlan, parsePlan } from '@radius/core'
import { buildPrompt, citations } from '../src/lib/explain.ts'
import { chunkText } from '../src/lib/gemini.ts'
import { sharedIdFromPath } from '../src/lib/share.ts'

const report = analyse(parsePlan(JSON.stringify(ordersPlan)))

describe('the Explain prompt', () => {
  const prompt = buildPrompt(report.verdict, countsLine(report.counts), report.findings)

  it('numbers every tag', () => {
    for (let i = 1; i <= report.findings.length; i++) expect(prompt).toContain(`T${i}. [`)
  })

  it('carries attribute names but never before or after values', () => {
    expect(prompt).toContain('storage_encrypted')
    for (const f of report.findings) {
      for (const e of f.evidence) {
        for (const v of [e.before, e.after]) {
          if (v && v.length > 6 && !f.title.includes(v)) expect(prompt).not.toContain(v)
        }
      }
    }
    expect(prompt).not.toMatch(/sk_example|example-not-a-real-password|0\.0\.0\.0\/0|ami-0a1b/)
  })
})

describe('citations', () => {
  it('splits known from unknown tags', () => {
    expect(citations('See [T1] and T3, also T9.', 7)).toEqual({ known: [1, 3], unknown: [9] })
    expect(citations('No tags here. TT1 is not one.', 7)).toEqual({ known: [], unknown: [] })
  })
})

describe('Gemini stream chunks', () => {
  it('keeps answer text and drops thoughts', () => {
    expect(chunkText(JSON.stringify({ candidates: [{ content: { parts: [{ text: 'a', thought: true }, { text: 'b' }] } }] }))).toBe('b')
    expect(chunkText('not json')).toBe('')
  })
})

describe('share links', () => {
  it('accepts only well-formed ids', () => {
    expect(sharedIdFromPath('/s/abcdefghijklmnopqrstuvwxyz')).toBe('abcdefghijklmnopqrstuvwxyz')
    expect(sharedIdFromPath('/s/ABC')).toBeNull()
    expect(sharedIdFromPath('/s/abcdefghijklmnopqrstuvwxy1')).toBeNull()
  })
})
