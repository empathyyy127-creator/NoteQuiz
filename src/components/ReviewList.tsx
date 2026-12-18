import type { Miss } from '../types'
import { labels } from '../types'

export default function ReviewList({ misses, resumable, start, exportMd, master }: {
  misses: Miss[]; resumable:boolean; start: () => void; exportMd: () => void; master: (id: string) => void
}) {
  return <section className="panel p-5 sm:p-7" aria-labelledby="review-title">
    <p className="eyebrow">REVIEW</p>
    <h1 id="review-title">Mistakes <span className="pill align-middle">{misses.length}</span></h1>
    <p className="muted mt-2">Wrong answers are saved here. Once you know a question, mark it as mastered to remove it.</p>
    {(misses.length || resumable) ? <>
      <div className="mt-5 flex flex-wrap gap-2">
        <button className="button primary" onClick={start}>{resumable ? 'Resume mistake review' : 'Practice mistakes'}</button>
        {!!misses.length && <button className="button secondary" onClick={exportMd}>Export Markdown</button>}
      </div>
      <ul className="mt-5 grid gap-2">
        {misses.map(({question:q,times}) => <li key={q.id} className="list-row flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0 flex-1">
            <p className="muted text-xs">{labels[q.kind]} · Missed {times} {times === 1 ? 'time' : 'times'}</p>
            <p className="mt-1 font-medium break-words">{q.prompt}</p>
          </div>
          <button className="button secondary compact" aria-label={'Mark mastered: ' + q.prompt} onClick={() => master(q.id)}>Mark mastered</button>
        </li>)}
      </ul>
    </> : <p className="empty mt-5">No mistakes yet. Questions you get wrong will appear here.</p>}
  </section>
}
