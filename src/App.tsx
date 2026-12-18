import { useEffect, useState } from 'react'
import ImportPanel from './components/ImportPanel'
import Practice from './components/Practice'
import ReviewList from './components/ReviewList'
import { toMarkdown } from './markdown'
import { advanceRound, gradeRound, startRound } from './session'
import { addBank, currentBank, loadData, recordMiss, removeBank, removeMiss, saveData, selectBank, updateRound } from './storage'
import type { Data } from './storage'
import type { Bank } from './types'

type Screen = 'home' | 'review' | 'practice'
export default function App() {
  const [initial] = useState(() => loadData(window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'))
  const [data, setData] = useState(initial.data)
  const [warning, setWarning] = useState(initial.warning)
  const [notice, setNotice] = useState(initial.migrated ? 'Your existing bank, mistakes, and practice progress are ready to use.' : '')
  const [screen, setScreen] = useState<Screen>('home')
  const [mode, setMode] = useState<'bank' | 'misses'>('bank')
  const [confirmRemove, setConfirmRemove] = useState<string | null>(null)
  const entry = currentBank(data)
  const round = mode === 'bank' ? entry?.round : data.reviewRound
  useEffect(() => { document.documentElement.dataset.theme = data.theme }, [data.theme])
  function commit(next: Data) { setData(next); setWarning(saveData(next)) }
  function visit(to: Screen) { setNotice(''); setConfirmRemove(null); setScreen(to) }
  function importBank(bank: Bank) {
    const result=addBank(data,bank)
    commit(result.data); setConfirmRemove(null)
    setNotice(result.reused ? 'Opened the existing bank: '+bank.title+'.' :
      'Added '+bank.title+' ('+bank.questions.length+(bank.questions.length===1?' question).':' questions).'))
  }
  function start(which: 'bank' | 'misses') {
    const old = which === 'bank' ? entry?.round : data.reviewRound
    const qs = which === 'bank' ? entry?.bank.questions ?? [] : data.misses.map(m => m.question)
    if (!old || old.done) {
      if (!qs.length) return
      commit(updateRound(data,startRound(which,which === 'bank' ? entry?.bank.title ?? '' : 'Mistake review',qs)))
    }
    setMode(which); visit('practice')
  }
  function grade(correct: boolean) {
    if (!round) return
    const updated = gradeRound(round,correct)
    if (updated === round) return
    commit(updateRound({...data,misses:correct ? data.misses : recordMiss(data.misses,round.questions[round.index])},updated))
  }
  function advance() { if (round) commit(updateRound(data,advanceRound(round))) }
  function master(id: string) { commit({...data,misses:removeMiss(data.misses,id)});setNotice('Marked as mastered and removed from Mistakes.') }
  function exportMd() {
    if (!data.misses.length) return
    const text=toMarkdown({title:'NoteQuiz Mistakes',questions:data.misses.map(m=>m.question)})
    const url=URL.createObjectURL(new Blob([text],{type:'text/markdown;charset=utf-8'}))
    const a=document.createElement('a');a.href=url;a.download='notequiz-mistakes.md'
    document.body.appendChild(a);a.click();a.remove();window.setTimeout(()=>URL.revokeObjectURL(url),1500)
    setNotice('Markdown download started.')
  }
  const resumable = !!data.reviewRound && !data.reviewRound.done
  return <div className="mx-auto flex min-h-screen w-full max-w-5xl flex-col px-4 sm:px-8">
    <header className="topbar flex flex-wrap items-center justify-between gap-3 py-4 sm:py-5">
      <button className="brand flex items-center gap-3 text-left" onClick={()=>visit('home')} aria-label="NoteQuiz home">
        <span className="brand-mark" aria-hidden="true">N</span><span><span className="block text-xl font-bold tracking-tight">NoteQuiz</span>
        <span className="muted block text-xs">Your local quiz notebook</span></span>
      </button>
      <div className="flex items-center gap-2">
        <button className="button secondary compact" aria-current={screen==='review'?'page':undefined} onClick={()=>visit('review')}>Mistakes <span className="pill">{data.misses.length}</span></button>
        <button className="button secondary compact" aria-label={data.theme==='dark'?'Switch to light mode':'Switch to dark mode'}
          onClick={()=>commit({...data,theme:data.theme==='dark'?'light':'dark'})}>{data.theme==='dark'?'☀ Light':'☾ Dark'}</button>
      </div>
    </header>
    <main className="mx-auto w-full max-w-3xl flex-1 pb-10 pt-6 sm:pt-10">
      {warning && <p className="error mb-4" role="alert">{warning}</p>}
      {notice && <p className="notice mb-4" role="status">{notice}</p>}
      {screen==='home' && <div className="grid gap-4 sm:gap-5">
        <section className="hero panel p-6 sm:p-9">
          <p className="eyebrow flex items-center gap-2"><span className="local-dot" aria-hidden="true"/> LOCAL-FIRST STUDY</p>
          <h1 className="mt-3">Practice your own questions.</h1>
          <p className="muted mt-3 text-sm sm:text-base">Keep your question banks together and pick up where you left off in each one.</p>
        </section>
        {entry && <section className="panel p-5 sm:p-7" aria-labelledby="banks-title">
          <p className="eyebrow">LIBRARY</p><h2 id="banks-title">Your question banks <span className="pill align-middle">{data.banks.length}</span></h2>
          <label className="mt-4 block text-sm font-semibold" htmlFor="bank-select">Active bank</label>
          <select className="input bank-select mt-2" id="bank-select" value={entry.id} onChange={e=>{commit(selectBank(data,e.target.value));setConfirmRemove(null);setNotice('')}}>
            {data.banks.map(b=><option key={b.id} value={b.id}>{b.bank.title} · {b.bank.questions.length} {b.bank.questions.length===1?'question':'questions'}{b.round&&!b.round.done?' · In progress':''}</option>)}
          </select>
          <div className="mt-4 flex flex-wrap gap-2">
            <button className="button primary" onClick={()=>start('bank')}>{entry.round&&!entry.round.done?'Resume practice':'Start practice'}</button>
            <button className="button secondary" onClick={()=>setConfirmRemove(entry.id)}>Remove bank</button>
          </div>
          {confirmRemove===entry.id && <div className="feedback mt-4" role="group" aria-label="Confirm bank removal">
            <p>Remove “{entry.bank.title}” and its saved round? Questions already in Mistakes will stay there.</p>
            <div className="mt-3 flex flex-wrap gap-2"><button className="button secondary" onClick={()=>setConfirmRemove(null)}>Cancel</button>
              <button className="button secondary bad" onClick={()=>{commit(removeBank(data,entry.id));setConfirmRemove(null);setNotice('Bank removed. Your mistakes were kept.')}}>Yes, remove bank</button></div>
          </div>}
        </section>}
        <ImportPanel onImport={importBank}/>
      </div>}
      {screen==='review' && <ReviewList misses={data.misses} resumable={resumable} start={()=>start('misses')} exportMd={exportMd} master={master}/>}
      {screen==='practice' && round && <Practice key={mode+':'+(entry?.id??'')} round={round} grade={grade} next={advance}
        pause={()=>visit(mode==='misses'?'review':'home')} finishAction={()=>visit(mode==='misses'?'review':'home')}
        canMaster={data.misses.some(m=>m.question.id===round.questions[round.index]?.id)}
        master={()=>{const q=round.questions[round.index];if(q)master(q.id)}}/>}
    </main>
    <footer className="muted topbar py-4 text-xs">NoteQuiz · No account or server · Data stays in this browser</footer>
  </div>
}
