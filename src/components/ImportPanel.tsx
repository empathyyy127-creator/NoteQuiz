import { useRef, useState } from 'react'
import type { Bank } from '../types'
import { BankParseError, MAX_BYTES, parseBank } from '../markdown'
import sample from '../sample.md?raw'

export default function ImportPanel({ onImport }: { onImport: (bank: Bank) => void }) {
  const [source, setSource] = useState('')
  const [error, setError] = useState('')
  const [issue, setIssue] = useState<BankParseError | null>(null)
  const editor = useRef<HTMLTextAreaElement>(null)
  const [fileStatus, setFileStatus] = useState('')
  const [busy, setBusy] = useState(false)
  const upload = useRef<HTMLInputElement>(null)
  function importSource(input: string) {
    try { onImport(parseBank(input)); setError(''); setFileStatus(''); setIssue(null); setSource(''); setIssue(null) }
    catch (e) { setError(e instanceof Error ? e.message : 'Could not import the question bank.'); setIssue(e instanceof BankParseError ? e : null) }
  }
  async function openFile(file: File | undefined) {
    if (!file) return
    setError(''); setFileStatus(''); setIssue(null)
    if (!/\.(md|txt|markdown)$/i.test(file.name)) { setError('Choose an .md or .txt file.'); return }
    if (file.size > MAX_BYTES) { setError('The file must be no larger than 512 KiB.'); return }
    setBusy(true)
    try {
      setSource(new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer()))
      setFileStatus('Loaded ' + file.name + '. Review it, then select Import bank.')
    }
    catch { setError('Could not read the file. Save it as UTF-8 and try again.') }
    finally { setBusy(false) }
  }

  return <section className="panel p-5 sm:p-7" aria-labelledby="import-title">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><p className="eyebrow">IMPORT</p><h2 id="import-title">Import bank</h2></div>
      <button className="button secondary" disabled={busy} onClick={() => importSource(sample)}>Load sample bank</button>
    </div>
    <p className="muted mt-2 text-sm">Paste Markdown or choose an .md or .txt file. Imports add a bank without replacing the others.</p>
    <label className="sr-only" htmlFor="bank-source">Markdown question bank</label>
    <textarea ref={editor} aria-invalid={!!error} aria-describedby={error ? "import-error" : undefined} className="input mt-4 font-mono text-sm" id="bank-source" rows={7} value={source} disabled={busy}
      placeholder={'## [Single] Your first question\nA. First option\nB. Second option\nAnswer: A'}
      onChange={e => { setSource(e.target.value); setError(''); setFileStatus(''); setIssue(null) }} />
    <input ref={upload} type="file" accept=".md,.markdown,.txt,text/markdown,text/plain" hidden onChange={e => {
      const f=e.target.files?.[0]; e.target.value=''; void openFile(f)
    }}/>
    {error && <div className="error mt-2" id="import-error"><p role="alert">{error}</p>
      {issue && <button className="button secondary compact mt-2" onClick={() => {
        const field=editor.current
        if(!field) return
        const lines=field.value.split('\n')
        const start=lines.slice(0,issue.line-1).reduce((n,line)=>n+line.length+1,0)
        field.focus(); field.setSelectionRange(start,start+(lines[issue.line-1]?.length??0))
      }}>Select line {issue.line}</button>}
    </div>}
    {fileStatus && <p className="muted mt-2 text-sm" role="status">{fileStatus}</p>}
    <div className="mt-4 flex flex-wrap items-center gap-2">
      <button className="button primary" disabled={busy || !source.trim()} onClick={() => importSource(source)}>Import bank</button>
      <button className="button secondary" disabled={busy} onClick={() => upload.current?.click()}>{busy ? 'Reading…' : 'Choose file'}</button>
    </div>
    <details className="mt-5">
      <summary className="cursor-pointer text-sm font-semibold">View Markdown example</summary>
      <pre className="sample mt-3">{sample}</pre>
      <p className="muted mt-2 text-sm">Use UTF-8. Up to 1,000 questions and 512 KiB. Keep each question prompt on one line.</p>
    </details>
  </section>
}
