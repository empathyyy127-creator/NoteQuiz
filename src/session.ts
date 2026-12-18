import type { Question } from './types'

export type Round = { mode: 'bank' | 'misses'; title: string; questions: Question[]; index: number; grades: boolean[]; done: boolean }
export function startRound(mode: Round['mode'], title: string, questions: Question[]): Round {
  return { mode, title, questions: [...questions], index: 0, grades: [], done: false }
}
export function gradeRound(round: Round, correct: boolean): Round {
  if (round.done || !round.questions[round.index] || round.grades.length !== round.index) return round
  return { ...round, grades: [...round.grades, correct] }
}
export function advanceRound(round: Round): Round {
  if (round.done || round.grades.length !== round.index + 1) return round
  return round.index + 1 === round.questions.length ? { ...round, done: true } : { ...round, index: round.index + 1 }
}
export function score(round: Round) {
  const answered = round.grades.length
  const correct = round.grades.filter(Boolean).length
  return { answered, correct, percent: answered ? Math.round(correct * 100 / answered) : null }
}
