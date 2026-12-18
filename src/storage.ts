import type { Bank, Miss, Question } from './types'
import type { Round } from './session'

export type Theme = 'light' | 'dark'
export type SavedBank = { id: string; bank: Bank; round: Round | null }
export type Data = { banks: SavedBank[]; activeBankId: string | null; misses: Miss[]; reviewRound: Round | null; theme: Theme }
export const KEY = 'notequiz:v2'
export const LEGACY_KEY = 'notequiz:v1'
type ReadStorage = Pick<Storage, 'getItem'>
type WriteStorage = Pick<Storage, 'setItem'>
const object = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const str = (v: unknown): v is string => typeof v === 'string'
const isTheme = (v: unknown): v is Theme => v === 'light' || v === 'dark'
function isQuestion(q: unknown): q is Question {
  return object(q) && str(q.id) && (q.kind === 'single' || q.kind === 'multiple' || q.kind === 'card') &&
    str(q.prompt) && str(q.reference) && str(q.explanation) && Array.isArray(q.options) &&
    q.options.every(o => object(o) && str(o.label) && str(o.text)) && Array.isArray(q.keys) && q.keys.every(str)
}
function isBank(v: unknown): v is Bank {
  return object(v) && str(v.title) && Array.isArray(v.questions) && v.questions.length > 0 && v.questions.every(isQuestion)
}
function isMisses(v: unknown): v is Miss[] {
  return Array.isArray(v) && v.every(m => object(m) && isQuestion(m.question) && typeof m.times === 'number' && Number.isSafeInteger(m.times) && m.times > 0)
}
function isRound(v: unknown): v is Round {
  return object(v) && (v.mode === 'bank' || v.mode === 'misses') && str(v.title) && typeof v.done === 'boolean' &&
    Array.isArray(v.questions) && v.questions.every(isQuestion) && typeof v.index === 'number' && Number.isInteger(v.index) &&
    v.index >= 0 && v.index < v.questions.length && Array.isArray(v.grades) && v.grades.every(g => typeof g === 'boolean') &&
    (v.done ? v.index + 1 === v.questions.length && v.grades.length === v.questions.length : [v.index,v.index + 1].includes(v.grades.length))
}
function isEntry(v: unknown): v is SavedBank {
  return object(v) && str(v.id) && isBank(v.bank) && (v.round === null || (isRound(v.round) && v.round.mode === 'bank'))
}
function isData(v: unknown): v is Data {
  return object(v) && isTheme(v.theme) && isMisses(v.misses) && Array.isArray(v.banks) && v.banks.every(isEntry) &&
    new Set(v.banks.map(b => b.id)).size === v.banks.length &&
    (v.activeBankId === null ? !v.banks.length : str(v.activeBankId) && v.banks.some(b => b.id === v.activeBankId)) &&
    (v.reviewRound === null || (isRound(v.reviewRound) && v.reviewRound.mode === 'misses'))
}
function migrate(value: unknown): Data {
  if (!object(value) || !isTheme(value.theme) || !isMisses(value.misses) ||
      !(value.bank === null || isBank(value.bank)) || !(value.round === null || isRound(value.round))) throw Error('Invalid legacy storage')
  return {
    banks: value.bank ? [{ id: 'bank-1', bank: value.bank, round: value.round?.mode === 'bank' ? value.round : null }] : [],
    activeBankId: value.bank ? 'bank-1' : null,
    reviewRound: value.round?.mode === 'misses' ? value.round : null, misses: value.misses, theme: value.theme,
  }
}
export function loadData(theme: Theme, provided?: ReadStorage): { data: Data; warning: string; migrated: boolean } {
  const empty: Data = { banks: [], activeBankId: null, reviewRound: null, misses: [], theme }
  try {
    const storage = provided ?? globalThis.localStorage
    const raw = storage.getItem(KEY)
    if (raw !== null) {
      const saved: unknown = JSON.parse(raw)
      if (!object(saved) || saved.version !== 2 || !isData(saved.data)) throw Error('Invalid storage')
      return { data: saved.data, warning: '', migrated: false }
    }
    const old = storage.getItem(LEGACY_KEY)
    if (old === null) return { data: empty, warning: '', migrated:false }
    const prior: unknown = JSON.parse(old)
    if (!object(prior) || prior.version !== 1) throw Error('Invalid legacy storage version')
    return { data: migrate(prior.data), warning: '', migrated: true }
  } catch {
    return { data: empty, warning: 'Could not read the local save. Opening the app did not overwrite it.', migrated:false }
  }
}
export function saveData(data: Data, provided?: WriteStorage): string {
  try {
    (provided ?? globalThis.localStorage).setItem(KEY, JSON.stringify({ version: 2, data }))
    return ''
  } catch {
    return 'Could not save to this browser. Export your mistakes before reloading to avoid losing new progress.'
  }
}
export function currentBank(data: Data) {
  return data.banks.find(b => b.id === data.activeBankId)
}
export function addBank(data: Data, bank: Bank): { data: Data; reused: boolean } {
  const existing = data.banks.find(b => b.bank.title === bank.title && b.bank.questions.length === bank.questions.length &&
    b.bank.questions.every((q,i) => q.id === bank.questions[i].id && q.explanation === bank.questions[i].explanation &&
      q.options.every((o,j) => o.label === bank.questions[i].options[j]?.label)))
  if (existing) return { data: selectBank(data,existing.id), reused:true }
  let idx=1
  while (data.banks.some(b=>b.id==='bank-'+idx)) idx++
  const id='bank-'+idx
  return { data: {...data, activeBankId:id, banks:[...data.banks,{id,bank,round:null}]}, reused:false }
}
export function selectBank(data: Data, id: string): Data {
  return data.banks.some(b => b.id === id) ? {...data,activeBankId:id} : data
}
export function removeBank(data: Data, id: string): Data {
  const banks=data.banks.filter(b=>b.id!==id)
  return {...data,banks,activeBankId:data.activeBankId===id ? banks[0]?.id ?? null : data.activeBankId}
}
export function updateRound(data: Data, round: Round): Data {
  if (round.mode === 'misses') return {...data,reviewRound:round}
  return {...data,banks:data.banks.map(b=>b.id===data.activeBankId ? {...b,round} : b)}
}
export function recordMiss(misses: Miss[], question: Question): Miss[] {
  const old = misses.find(m => m.question.id === question.id)
  return [{ question, times: (old?.times ?? 0) + 1 }, ...misses.filter(m => m.question.id !== question.id)]
}
export function removeMiss(misses: Miss[], id: string): Miss[] {
  return misses.filter(m => m.question.id !== id)
}
