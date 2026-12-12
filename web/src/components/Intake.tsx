import { FileJson, FolderOpen } from 'lucide-react'
import { useRef, useState } from 'react'
import { EXAMPLES, MAX_PLAN_BYTES } from '@radius/core'
import { bytes } from '../lib/format.ts'
import { withCode } from '../lib/text.tsx'

interface Props {
  busy: boolean
  error: string
  onText: (text: string, source: string) => void
  onExample: (id: string) => void
}

const COMMAND = 'terraform plan -out plan.out\nterraform show -json plan.out > plan.json'

/** Where a plan comes in: a dropped or chosen file, a paste, or an example. */
export function Intake({ busy, error, onText, onExample }: Props) {
  const [over, setOver] = useState(false)
  const [paste, setPaste] = useState('')
  const [fileError, setFileError] = useState('')
  const input = useRef<HTMLInputElement>(null)

  const readFile = async (file: File | undefined) => {
    setFileError('')
    if (!file) return
    if (file.size > MAX_PLAN_BYTES) {
      setFileError(`${file.name} is ${bytes(file.size)}; Radius reads plans up to 50 MB. Use the CLI for larger plans.`)
      return
    }
    onText(await file.text(), file.name)
  }

  const shown = fileError || error
  return (
    <div className="intake">
      <div
        className={`drop${over ? ' is-over' : ''}`}
        onDragOver={(e) => {
          e.preventDefault()
          setOver(true)
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault()
          setOver(false)
          void readFile(e.dataTransfer.files[0])
        }}
      >
        <div className="drop-band" aria-hidden="true">
          <span className="grommet" />
          <span className="tag-signal">Plan</span>
          <span className="tag-rule">Waiting for a plan to tag</span>
        </div>
        <FileJson size={40} strokeWidth={1.6} aria-hidden="true" className="drop-icon" />
        <h2>Drop a plan to review it</h2>
        <p>Radius reads the JSON form of a saved plan. Make one with:</p>
        <pre className="command">
          <code>{COMMAND}</code>
        </pre>
        <button type="button" className="btn btn-primary btn-large" onClick={() => input.current?.click()} disabled={busy}>
          <FolderOpen size={20} aria-hidden="true" />
          Open plan.json
        </button>
        <input
          id="plan-file"
          ref={input}
          type="file"
          accept=".json,application/json"
          className="sr-only"
          tabIndex={-1}
          onChange={(e) => {
            void readFile(e.target.files?.[0])
            e.target.value = ''
          }}
        />
        <p className="drop-note">The plan is read in this tab and never uploaded.</p>
      </div>

      <div className="intake-side">
        <label className="field">
          <span>Or paste the JSON</span>
          <textarea
            className="input paste"
            value={paste}
            onChange={(e) => setPaste(e.target.value)}
            spellCheck={false}
            placeholder={'{"format_version":"1.2","resource_changes":[…]}'}
            rows={7}
          />
        </label>
        <button type="button" className="btn" onClick={() => onText(paste, 'Pasted plan')} disabled={busy || !paste.trim()}>
          Review pasted plan
        </button>
        {shown && (
          <p className="error" role="alert">
            {withCode(shown)}
          </p>
        )}

        <h2 className="examples-head">Examples</h2>
        <p className="hint">Hand-written plans for a made-up orders service, in the format Terraform writes.</p>
        <ul className="examples">
          {EXAMPLES.map((x) => (
            <li key={x.id}>
              <button type="button" className="example" onClick={() => onExample(x.id)} disabled={busy}>
                <span className="example-name">{x.name}</span>
                <span className="example-meta">{x.plan.resource_changes.length} resource changes</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
