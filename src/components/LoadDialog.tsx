import { useRef, useState } from 'react'
import { Upload, LockKeyhole, RotateCcw, ArrowRight } from 'lucide-react'
import { Modal } from './Details'
import { longHistory } from '../domain/presets'
import { limit, parseText } from '../domain/schema'
import { review, type Report } from '../domain/engine'

export function LoadDialog({
  close,
  apply,
  sample,
}: {
  close: () => void
  apply: (r: Report, source: string) => void
  sample: string
}) {
  const [text, setText] = useState(''),
    [problem, error] = useState(''),
    [pending, setPending] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  function load(value: string, source = 'Custom data') {
    try {
      apply(review(parseText(value)), source)
    } catch (e) {
      error((e as Error).message)
    }
  }
  async function fromFile(file?: File) {
    if (!file) return
    if (file.size > limit) {
      error('File too large. Choose up to 5 MB.')
      return
    }
    setPending(true)
    try {
      const data = await file.text()
      setText(data)
      load(data)
    } catch {
      error('This file could not be read. Try a different file.')
    } finally {
      setPending(false)
    }
  }
  const presets: [string, () => string][] = [
    ['Empty input', () => ''],
    ['No filings', () => '{"company":"Example Private Limited","filings":[]}'],
    ['Malformed JSON', () => '{"company": "Example", "filings": [}'],
    ['Wrong structure', () => '{"company":"Example","filings":{}}'],
    ['600 filings', longHistory],
  ]
  return (
    <Modal title="Load company data" close={close}>
      <p className="muted text-sm mb-5 flex gap-2 items-center">
        <LockKeyhole size={15} />
        Files are processed in this browser only.
      </p>
      <input
        type="file"
        accept=".json,application/json"
        aria-label="Choose JSON file"
        hidden
        ref={input}
        onChange={(e) => {
          void fromFile(e.target.files?.[0])
          e.target.value = ''
        }}
      />
      <button
        className="upload"
        disabled={pending}
        onClick={() => input.current?.click()}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault()
          void fromFile(e.dataTransfer.files?.[0])
        }}
      >
        <Upload size={22} />
        <b>{pending ? 'Reading…' : 'Choose or drop a JSON file'}</b>
        <small>Up to 5 MB</small>
      </button>
      <label htmlFor="json">Or paste JSON</label>
      <textarea
        spellCheck="false"
        id="json"
        rows={5}
        placeholder={'{"company":"Example Pvt Ltd","filings":[]}'}
        value={text}
        onChange={(e) => {
          setText(e.target.value)
          error('')
        }}
      />
      {problem && (
        <p role="alert" className="error">
          {problem} Your current report is unchanged.
        </p>
      )}
      <label>Quick tests</label>
      <div className="flex flex-wrap gap-2">
        {presets.map(([name, get]) => (
          <button
            key={name}
            className="chip"
            onClick={() => {
              const raw = get()
              setText(raw)
              load(raw, 'Test data')
            }}
          >
            {name}
          </button>
        ))}
      </div>
      <div className="modal-actions flex flex-wrap gap-4 justify-between items-center">
        <button
          className="link flex gap-2 items-center"
          disabled={!sample}
          onClick={() => load(sample, 'Sample data')}
        >
          <RotateCcw size={15} />
          Restore sample
        </button>
        <button className="primary" disabled={pending} onClick={() => load(text)}>
          Load JSON <ArrowRight size={16} />
        </button>
      </div>
    </Modal>
  )
}
