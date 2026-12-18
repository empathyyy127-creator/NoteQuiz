import type { Bank, Miss, Question } from './types'

import type { Round } from './session'

export type Theme = 'light' | 'dark'
export type Data = { bank: Bank | null; misses: Miss[]; theme: Theme; round: Round | null }
export const KEY = 'notequiz:v1'
type ReadStorage = Pick<Storage, 'getItem'>
type WriteStorage = Pick<Storage, 'setItem'>
const object = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const str = (v: unknown): v is string => typeof v === 'string'
function isQuestion(q: unknown): q is Question {
  return object(q) && str(q.id) && (q.kind === 'single' || q.kind === 'multiple' || q.kind === 'card') &&
    str(q.prompt) && str(q.reference) && str(q.explanation) && Array.isArray(q.options) &&
    q.options.every(o => object(o) && str(o.label) && str(o.text)) && Array.isArray(q.keys) && q.keys.every(str)
}
function isRound(v: unknown): v is Round {
  return object(v) && (v.mode === 'bank' || v.mode === 'misses') && str(v.title) && typeof v.done === 'boolean' &&
    Array.isArray(v.questions) && v.questions.every(isQuestion) && typeof v.index === 'number' && Number.isInteger(v.index) &&
    v.index >= 0 && v.index < v.questions.length && Array.isArray(v.grades) && v.grades.every(g => typeof g === 'boolean') &&
    (v.done ? v.index + 1 === v.questions.length && v.grades.length === v.questions.length : [v.index,v.index + 1].includes(v.grades.length))
}
function isData(v: unknown): v is Data {
  return object(v) && (v.theme === 'light' || v.theme === 'dark') &&
    (v.bank === null || (object(v.bank) && str(v.bank.title) && Array.isArray(v.bank.questions) && v.bank.questions.length > 0 && v.bank.questions.every(isQuestion))) &&
    (v.round === null || isRound(v.round)) && Array.isArray(v.misses) && v.misses.every(m => object(m) && isQuestion(m.question) && typeof m.times === 'number' && Number.isSafeInteger(m.times) && m.times > 0)
}

export function loadData(theme: Theme, provided?: ReadStorage): { data: Data; warning: string } {
  const empty: Data = { bank: null, misses: [], theme, round: null }
  try {
    const raw = (provided ?? globalThis.localStorage).getItem(KEY)
    if (raw === null) return { data: empty, warning: '' }
    const saved: unknown = JSON.parse(raw)
    if (!object(saved) || saved.version !== 1 || !isData(saved.data)) throw Error('Invalid storage')
    return { data: saved.data, warning: '' }
  } catch {
    return { data: empty, warning: 'Could not read the local save. Opening the app did not overwrite it.' }
  }
}

export function saveData(data: Data, provided?: WriteStorage): string {
  try {
    (provided ?? globalThis.localStorage).setItem(KEY, JSON.stringify({ version: 1, data }))
    return ''
  } catch {
    return 'Could not save to this browser. Export your mistakes before reloading to avoid losing new progress.'
  }
}

export function recordMiss(misses: Miss[], question: Question): Miss[] {
  const old = misses.find(m => m.question.id === question.id)
  return [{ question, times: (old?.times ?? 0) + 1 }, ...misses.filter(m => m.question.id !== question.id)]
}
export function removeMiss(misses: Miss[], id: string): Miss[] {
  return misses.filter(m => m.question.id !== id)
}
