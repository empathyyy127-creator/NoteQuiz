import { useRef, useState } from 'react'
import type { Bank } from '../types'
import { MAX_BYTES, parseBank } from '../markdown'
import sample from '../sample.md?raw'

export default function ImportPanel({ onImport, hasBank }: { onImport: (bank: Bank) => void; hasBank: boolean }) {
  const [source, setSource] = useState('')
  const [error, setError] = useState('')
  const [fileStatus, setFileStatus] = useState('')
  const [busy, setBusy] = useState(false)
  const upload = useRef<HTMLInputElement>(null)
  function importSource(input: string) {
    try { onImport(parseBank(input)); setError(''); setFileStatus(''); setSource('') }
    catch (e) { setError(e instanceof Error ? e.message : 'Could not import the question bank.') }
  }
  async function openFile(file: File | undefined) {
    if (!file) return
    setError(''); setFileStatus('')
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
    <p className="muted mt-2 text-sm">{hasBank ? 'Importing replaces the current bank but keeps your mistakes.' : 'Paste Markdown or choose an .md or .txt file.'}</p>
    <label className="sr-only" htmlFor="bank-source">Markdown question bank</label>
    <textarea className="input mt-4 font-mono text-sm" id="bank-source" rows={7} value={source} disabled={busy}
      placeholder={'## [Single] Your first question\nA. First option\nB. Second option\nAnswer: A'}
      onChange={e => { setSource(e.target.value); setError(''); setFileStatus('') }} />
    <input ref={upload} type="file" accept=".md,.markdown,.txt,text/markdown,text/plain" hidden onChange={e => {
      const f=e.target.files?.[0]; e.target.value=''; void openFile(f)
    }}/>
    {error && <p className="error mt-2" role="alert">{error}</p>}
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
