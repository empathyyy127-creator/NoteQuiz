import { useEffect, useState } from 'react'
import ImportPanel from './components/ImportPanel'
import Practice from './components/Practice'
import ReviewList from './components/ReviewList'
import { toMarkdown } from './markdown'
import { advanceRound, gradeRound, startRound } from './session'
import { loadData, recordMiss, removeMiss, saveData } from './storage'
import type { Data } from './storage'
import type { Bank } from './types'

type Screen = 'home' | 'review' | 'practice'
export default function App() {
  const [initial] = useState(() => loadData(window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'))
  const [data, setData] = useState(initial.data)
  const [warning, setWarning] = useState(initial.warning)
  const [notice, setNotice] = useState('')
  const [screen, setScreen] = useState<Screen>(() => initial.data.round ? 'practice' : 'home')
  useEffect(() => { document.documentElement.dataset.theme = data.theme }, [data.theme])

  function commit(next: Data) {
    setData(next)
    setWarning(saveData(next))
  }
  function visit(to: Screen) { setNotice(''); setScreen(to) }
  function importBank(bank: Bank) {
    commit({ ...data, bank, round: data.round?.mode === 'bank' ? null : data.round })
    setNotice('Imported ' + bank.title + ' (' + bank.questions.length + (bank.questions.length === 1 ? ' question).' : ' questions).'))
  }
  function start(mode: 'bank' | 'misses') {
    const qs = mode === 'bank' ? data.bank?.questions ?? [] : data.misses.map(m => m.question)
    if (!qs.length) return
    const matchingRound = data.round && !data.round.done && data.round.mode === mode
    if (!matchingRound) commit({ ...data, round: startRound(mode, mode === 'bank' ? data.bank?.title ?? '' : 'Mistake review', qs) })
    visit('practice')
  }
  function grade(correct: boolean) {
    const round = data.round
    if (!round) return
    const next = gradeRound(round, correct)
    if (next === round) return
    commit({ ...data, round: next, misses: correct ? data.misses : recordMiss(data.misses,round.questions[round.index]) })
  }
  function advance() {
    if (data.round) commit({ ...data, round: advanceRound(data.round) })
  }
  function master(id: string) {
    commit({ ...data, misses:removeMiss(data.misses,id) })
    setNotice('Marked as mastered and removed from Mistakes.')
  }
  function exportMd() {
    if (!data.misses.length) return
    const exportText = toMarkdown({ title: 'NoteQuiz Mistakes', questions: data.misses.map(m => m.question) })
    const url = URL.createObjectURL(new Blob([exportText], { type:'text/markdown;charset=utf-8' }))
    const a = document.createElement('a')
    a.href = url; a.download = 'notequiz-mistakes.md'
    document.body.appendChild(a); a.click(); a.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 1500)
    setNotice('Markdown download started.')
  }
  const round = data.round
  const canResume = round && !round.done
  return <div className="mx-auto flex min-h-screen w-full max-w-5xl flex-col px-4 sm:px-8">
    <header className="topbar flex flex-wrap items-center justify-between gap-3 py-4 sm:py-5">
      <button className="brand flex items-center gap-3 text-left" onClick={() => visit('home')} aria-label="NoteQuiz home">
        <span className="brand-mark" aria-hidden="true">N</span>
        <span><span className="block text-xl font-bold tracking-tight">NoteQuiz</span><span className="muted block text-xs">Your local quiz notebook</span></span>
      </button>
      <div className="flex items-center gap-2">
        <button className="button secondary compact" aria-current={screen === 'review' ? 'page' : undefined} onClick={() => visit('review')}>Mistakes <span className="pill">{data.misses.length}</span></button>
        <button className="button secondary compact" aria-label={data.theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          onClick={() => commit({ ...data,theme:data.theme === 'dark' ? 'light' : 'dark' })}>{data.theme === 'dark' ? '☀ Light' : '☾ Dark'}</button>
      </div>
    </header>
    <main className="mx-auto w-full max-w-3xl flex-1 pb-10 pt-6 sm:pt-10">
      {warning && <p className="error mb-4" role="alert">{warning}</p>}
      {notice && <p className="notice mb-4" role="status">{notice}</p>}
      {screen === 'home' && <div className="grid gap-4 sm:gap-5">
        <section className="hero panel p-6 sm:p-9">
          <p className="eyebrow flex items-center gap-2"><span className="local-dot" aria-hidden="true" /> LOCAL-FIRST STUDY</p>
          <h1 className="mt-3 text-3xl sm:text-4xl">Practice your own questions.</h1>
          <p className="muted mt-3 text-sm sm:text-base">Import a Markdown bank, answer at your own pace, and come back to the questions you missed.</p>
          {data.bank && <div className="bank-row mt-6 flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0"><p className="font-semibold break-words">{data.bank.title}</p>
              <p className="muted text-xs">{data.bank.questions.length} {data.bank.questions.length === 1 ? 'question' : 'questions'} in this bank</p></div>
            <button className="button primary" onClick={() => start('bank')}>{canResume && round.mode === 'bank' ? 'Resume practice' : 'Start practice'}</button>
          </div>}
          {canResume && round.mode === 'misses' && <button className="button secondary mt-4" onClick={() => visit('practice')}>Resume mistake review</button>}
        </section>
        <ImportPanel hasBank={!!data.bank} onImport={importBank}/>
      </div>}
      {screen === 'review' && <ReviewList misses={data.misses} start={() => start('misses')} exportMd={exportMd} master={master} />}
      {screen === 'practice' && round && <Practice round={round} grade={grade} next={advance}
        pause={() => visit(round.mode === 'misses' ? 'review' : 'home')}
        finishAction={() => visit(round.mode === 'misses' ? 'review' : 'home')}
        canMaster={data.misses.some(m => m.question.id === round.questions[round.index]?.id)}
        master={() => { const q=round.questions[round.index]; if (q) master(q.id) }}/>}
    </main>
    <footer className="muted topbar py-4 text-xs">NoteQuiz · No account or server · Data stays in this browser</footer>
  </div>
}
