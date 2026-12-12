import { Check, Copy, Link2, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { Finding, SharedReview, Verdict } from '@radius/core'
import { buildPrompt, citations } from '../lib/explain.ts'
import { expiry } from '../lib/format.ts'
import { generate, GeminiError, loadKey, saveKey } from '../lib/gemini.ts'
import { canDelete, linkFor, remove, share } from '../lib/share.ts'

function useCopied(): [boolean, (text: string) => Promise<void>] {
  const [copied, setCopied] = useState(false)
  const timer = useRef<number>(0)
  useEffect(() => () => clearTimeout(timer.current), [])
  return [
    copied,
    async (text) => {
      try {
        await navigator.clipboard.writeText(text)
      } catch {
        return // Clipboard refused; the text stays on screen to select by hand.
      }
      setCopied(true)
      clearTimeout(timer.current)
      timer.current = window.setTimeout(() => setCopied(false), 1600)
    },
  ]
}

export function CommentPanel({ markdown }: { markdown: string }) {
  const [copied, copy] = useCopied()
  return (
    <div className="panel">
      <div className="panel-head">
        <p>Markdown for the pull request: the verdict, a table of findings and any moved blocks. Values marked sensitive are masked.</p>
        <button type="button" className="btn btn-primary" onClick={() => copy(markdown)}>
          {copied ? <Check size={18} aria-hidden="true" /> : <Copy size={18} aria-hidden="true" />}
          {copied ? 'Copied' : 'Copy comment'}
        </button>
      </div>
      <pre className="comment">
        <code>{markdown}</code>
      </pre>
    </div>
  )
}

interface ShareProps {
  makeDoc: (title: string, withValues: boolean) => SharedReview
  defaultTitle: string
  sharedId: string | null
  onShared: (id: string) => void
  onRemoved: () => void
}

export function SharePanel({ makeDoc, defaultTitle, sharedId, onShared, onRemoved }: ShareProps) {
  const [title, setTitle] = useState(defaultTitle)
  const [withValues, setWithValues] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [made, setMade] = useState<{ id: string; expiresAt: string } | null>(null)
  const [copied, copy] = useCopied()
  useEffect(() => setTitle(defaultTitle), [defaultTitle])

  const id = made?.id ?? sharedId
  const run = async () => {
    setBusy(true)
    setError('')
    try {
      const r = await share(makeDoc(title, withValues))
      setMade(r)
      onShared(r.id)
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }
  const del = async () => {
    if (!id) return
    setBusy(true)
    setError('')
    try {
      await remove(id)
      setMade(null)
      onRemoved()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="panel">
      {id ? (
        <>
          <p>
            Anyone with this link can read the review{made ? ` until ${expiry(made.expiresAt)}` : ''}. The plan itself stayed in this tab.
          </p>
          <div className="link-row">
            <input className="input" readOnly value={linkFor(id)} aria-label="Shared link" onFocus={(e) => e.currentTarget.select()} />
            <button type="button" className="btn btn-primary" onClick={() => copy(linkFor(id))}>
              {copied ? <Check size={18} aria-hidden="true" /> : <Copy size={18} aria-hidden="true" />}
              {copied ? 'Copied' : 'Copy link'}
            </button>
          </div>
          {canDelete(id) && (
            <button type="button" className="btn btn-danger" onClick={del} disabled={busy}>
              <Trash2 size={18} aria-hidden="true" />
              Delete link
            </button>
          )}
        </>
      ) : (
        <>
          <p>A link holds the verdict, the counts and every tag, not the plan. Links last 30 days and you can delete yours sooner.</p>
          <label className="field">
            <span>Title</span>
            <input className="input" value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} />
          </label>
          <label className="check">
            <input type="checkbox" checked={withValues} onChange={(e) => setWithValues(e.target.checked)} />
            Include before and after values
          </label>
          <p className="hint">{withValues ? 'Values in tags (ports, ranges, image IDs) go in the link. Sensitive ones are already masked.' : 'Tags keep attribute names only; no values go in the link.'}</p>
          <button type="button" className="btn btn-primary" onClick={run} disabled={busy || !title.trim()}>
            <Link2 size={18} aria-hidden="true" />
            {busy ? 'Making the link…' : 'Make a link'}
          </button>
        </>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}

interface ExplainProps {
  verdict: Verdict
  countsLine: string
  findings: Finding[]
  onTag: (n: number) => void
}

export function ExplainPanel({ verdict, countsLine, findings, onTag }: ExplainProps) {
  const initial = loadKey()
  const [key, setKey] = useState(initial.key)
  const [remember, setRemember] = useState(initial.remembered)
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const abort = useRef<AbortController | null>(null)
  useEffect(() => () => abort.current?.abort(), [])
  useEffect(() => {
    abort.current?.abort()
    setText('')
    setError('')
  }, [findings])

  const run = async () => {
    saveKey(key.trim(), remember)
    abort.current?.abort()
    const ctl = new AbortController()
    abort.current = ctl
    setBusy(true)
    setError('')
    setText('')
    try {
      await generate(key.trim(), buildPrompt(verdict, countsLine, findings), setText, ctl.signal)
    } catch (e) {
      if ((e as Error).name === 'AbortError') return
      setError(e instanceof GeminiError ? e.message : 'Gemini could not answer. Try again.')
    } finally {
      if (abort.current === ctl) setBusy(false)
    }
  }

  const cited = citations(text, findings.length)
  return (
    <div className="panel">
      <p>
        Gemini writes a short review from the tags, with your own key. It sees rule names, addresses and attribute names, never the before and after values.
      </p>
      <label className="field">
        <span>Gemini API key</span>
        <input className="input" type="password" autoComplete="off" spellCheck={false} value={key} onChange={(e) => setKey(e.target.value)} placeholder="Paste a key from Google AI Studio" />
      </label>
      <label className="check">
        <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
        Remember the key on this device
      </label>
      <button type="button" className="btn btn-primary" onClick={run} disabled={busy || !key.trim()}>
        {busy ? 'Explaining…' : 'Explain the review'}
      </button>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {text && (
        <div className="answer" aria-live="polite">
          {text.split(/\n{2,}/).map((para, i) => (
            <p key={i}>{linkTags(para, findings.length, onTag)}</p>
          ))}
          {!busy && (
            <p className="cites">
              {cited.known.length ? `Cites ${cited.known.map((n) => `T${n}`).join(', ')}.` : 'Cites no tags.'}
              {cited.unknown.length > 0 && <strong className="bad-cite"> Also cites {cited.unknown.map((n) => `T${n}`).join(', ')}, which do not exist: treat those lines with care.</strong>}
            </p>
          )}
        </div>
      )}
    </div>
  )
}

function linkTags(text: string, count: number, onTag: (n: number) => void) {
  const parts = text.split(/(\[?T\d{1,4}\]?)/g)
  return parts.map((p, i) => {
    const m = /^\[?T(\d{1,4})\]?$/.exec(p)
    if (!m) return p
    const n = Number(m[1])
    return n >= 1 && n <= count ? (
      <button key={i} type="button" className="cite" onClick={() => onTag(n)}>
        T{n}
      </button>
    ) : (
      <span key={i} className="cite cite-bad">
        T{n}
      </span>
    )
  })
}
