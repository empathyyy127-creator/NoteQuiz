import { useEffect, useRef, useState } from 'react'
import { checkSelection } from '../markdown'
import { score } from '../session'
import type { Round } from '../session'
import type { Question } from '../types'
import { labels } from '../types'

function QuestionCard({ q, grade, onGrade, next, last, canMaster, master }: {
  q: Question; grade: boolean | undefined; onGrade: (good: boolean) => void; next: () => void; last: boolean; canMaster: boolean; master: () => void
}) {
  const [picked, setPicked] = useState<string[]>([])
  const [draft, setDraft] = useState('')
  const [revealed, setRevealed] = useState(false)
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => { heading.current?.focus() }, [])
  const locked = grade !== undefined
  function pick(label: string) {
    if (locked) return
    if (q.kind === 'single') { setPicked([label]); onGrade(checkSelection(q,[label])); return }
    setPicked(prev => prev.includes(label) ? prev.filter(x => x !== label) : [...prev,label])
  }
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const target=e.target instanceof Element ? e.target : null
      const interactive=target?.closest('button,a,summary,[role=button]')
      if (e.defaultPrevented || e.repeat || e.isComposing || e.ctrlKey || e.metaKey || e.altKey ||
          target?.closest('input,textarea,select,[contenteditable]:not([contenteditable=false]),[role=textbox]')) return
      const key=e.key.toLowerCase()
      if (key==='m' && canMaster) { e.preventDefault(); master(); return }
      if (key==='enter' && !interactive) {
        if (locked) { e.preventDefault(); next() }
        else if (q.kind==='multiple' && picked.length) { e.preventDefault(); onGrade(checkSelection(q,picked)) }
        else if (q.kind==='card' && !revealed) { e.preventDefault(); setRevealed(true) }
        return
      }
      if (!locked && q.kind!=='card' && /^[1-9]$/.test(key)) {
        const option=q.options[Number(key)-1]
        if (option) { e.preventDefault(); pick(option.label) }
      }
    }
    window.addEventListener('keydown',onKey)
    return ()=>window.removeEventListener('keydown',onKey)
  })
  return <section aria-labelledby="question-title" className="panel p-5 sm:p-8">
    <p className="eyebrow">{labels[q.kind]}</p>
    <h1 ref={heading} tabIndex={-1} id="question-title" className="mt-2 outline-none break-words">{q.prompt}</h1>
    <p className="muted mt-2 text-xs">
      {locked ? (canMaster ? 'Enter: next · M: mark mastered' : 'Enter: next') :
        q.kind==='card' ? 'Enter: reveal answer when not typing' :
        q.kind==='multiple' ? '1–9: toggle choices · Enter: check' : '1–9: choose an answer'}
    </p>
    {q.kind === 'card' ? <>
      {!locked && !revealed && <>
        <label htmlFor="own-answer" className="muted mt-5 block text-sm">Try recalling the answer first. You can write it here if you like.</label>
        <textarea className="input mt-2" id="own-answer" rows={3} value={draft} onChange={e => setDraft(e.target.value)} />
        <button className="button primary mt-4" onClick={() => setRevealed(true)}>Reveal answer</button>
      </>}
      {(revealed || locked) && <div className="feedback mt-5">
        <p className="font-semibold">Reference answer</p><p className="readable mt-1">{q.reference}</p>
        {!!draft.trim() && <p className="readable muted mt-3 text-sm">Your answer: {draft}</p>}
        {!locked && q.explanation && <p className="readable mt-3 text-sm">{q.explanation}</p>}
      </div>}
      {revealed && !locked && <div className="mt-4 flex flex-wrap gap-2">
        <button className="button secondary" onClick={() => onGrade(false)}>I got it wrong</button>
        <button className="button primary" onClick={() => onGrade(true)}>I got it right</button>
      </div>}
    </> : <>
      <div className="mt-5 grid gap-2" role="group" aria-label="Options">
        {q.options.map(option => {
          const chosen = picked.includes(option.label)
          const right = locked && q.keys.includes(option.label)
          const wrong = locked && chosen && !right
          return <button key={option.label} type="button" className={'option ' + (right ? 'good' : wrong ? 'bad' : chosen ? 'chosen' : '')}
            disabled={locked} aria-pressed={chosen} onClick={() => pick(option.label)}>
            <span className="option-key">{option.label}</span><span className="min-w-0 flex-1 break-words">{option.text}</span>
            {right && <span className="option-tag">Correct option</span>}{wrong && <span className="option-tag">Your choice</span>}
          </button>
        })}
      </div>
      {q.kind === 'multiple' && !locked && <><p className="muted mt-3 text-sm">Select all correct options, then check your answer.</p>
        <button className="button primary mt-3" disabled={!picked.length} onClick={() => onGrade(checkSelection(q,picked))}>Check answer</button></>}
    </>}
    {locked && <>
      <div role="status" className={'feedback mt-5 ' + (grade ? 'good' : 'bad')}>
        <p className="font-semibold">{grade ? 'Correct' : 'Incorrect · Saved to Mistakes'}</p>
        {q.kind !== 'card' && <p className="mt-1">Correct answer: {q.keys.join(', ')}</p>}
        {q.explanation && <p className="readable mt-2 text-sm">{q.explanation}</p>}
      </div>
      <div className="mt-5 flex flex-wrap justify-end gap-2">
        {canMaster && <button className="button secondary" onClick={master}>Mark mastered</button>}
        <button className="button primary" onClick={next}>{last ? 'View summary' : 'Next question'}</button>
      </div>
    </>}
  </section>
}

export default function Practice({ round, grade, next, finishAction, pause, canMaster, master }: {
  round: Round; grade:(correct:boolean)=>void; next:()=>void; finishAction:()=>void; pause:()=>void;
  canMaster:boolean; master:()=>void
}) {
  const { answered, correct, percent } = score(round)
  if (round.done) return <section className="panel p-6 sm:p-9">
    <p className="eyebrow">ROUND COMPLETE</p><h1 className="mt-2">Round complete</h1>
    <p className="muted mt-3">{correct} / {answered} correct · Accuracy {percent ?? 0}%</p>
    <button onClick={finishAction} className="button primary mt-6">{round.mode === 'misses' ? 'Back to mistakes' : 'Back to bank'}</button>
  </section>
  const q = round.questions[round.index]
  return <div className="grid gap-4">
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <button className="button secondary compact" onClick={pause}>Pause practice</button>
        <p className="muted" aria-live="polite">Question {round.index + 1} / {round.questions.length} · Accuracy {percent === null ? '—' : percent + '%'}</p>
      </div>
      <progress className="mt-3 block w-full" aria-label="Graded questions" value={answered} max={round.questions.length} />
    </div>
    <QuestionCard key={round.index + ':' + q.id} q={q} grade={round.grades[round.index]} onGrade={grade} next={next}
      last={round.index === round.questions.length - 1} canMaster={round.mode === 'misses' && round.grades[round.index] === true && canMaster} master={master}/>
  </div>
}
