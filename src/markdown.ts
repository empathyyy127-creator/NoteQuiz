import type { Bank, Kind, Option, Question } from './types'

export class BankParseError extends Error {
  constructor(public readonly line: number, message: string) {
    super('Line ' + line + ': ' + message)
    this.name = 'BankParseError'
  }
}
export const MAX_BYTES = 512 * 1024
const exportLabel: Record<Kind,string> = { single:'Single', multiple:'Multiple', card:'Card' }
const header = /^##\s+\[(Single|Multiple|Card|单选|多选|简答|记忆卡片)\]\s+(.+)$/i
const kindFor = { single: 'single', multiple: 'multiple', card: 'card', 单选: 'single', 多选: 'multiple', 简答: 'card', 记忆卡片: 'card' } as const

export function parseBank(input: string): Bank {
  if (new TextEncoder().encode(input).length > MAX_BYTES) throw new Error('The question bank must be no larger than 512 KiB.')
  let title = 'Untitled bank'
  let hasTitle = false
  let current: { kind: Kind; prompt: string; line: number; options: Option[]; answer: string[]; notes: string[]; field: 'options' | 'answer' | 'notes' } | undefined
  const questions: Question[] = []
  const ids = new Set<string>()
  const fail = (n: number, message: string): never => { throw new BankParseError(n, message) }
  function finish() {
    if (!current) return
    const { line, kind, prompt, options, answer, notes } = current
    const ref = answer.join('\n').trim()
    if (!ref) fail(line, 'Add a non-empty Answer: field (for example, Answer: A for single choice).')
    let keys: string[] = []
    if (kind !== 'card') {
      if (options.length < 2) fail(line, 'Choice questions need at least two options.')
      keys = ref.toUpperCase().split(/[,，、\s]+/).filter(Boolean).sort()
      if (!keys.length || new Set(keys).size !== keys.length || keys.some(k => !options.some(o => o.label === k))) fail(line, 'Use distinct letters from the options above, such as A or A,C.')
      if (kind === 'single' && keys.length !== 1) fail(line, 'A single-choice question needs exactly one correct option.')
      if (kind === 'multiple' && keys.length < 2) fail(line, 'List at least two correct options (for example, Answer: A,C), or use [Single] for one.')
    }
    const reference = kind === 'card' ? ref : ''
    const id = JSON.stringify([kind, prompt, [...options].sort((a,b) => a.label.localeCompare(b.label)), keys, reference])
    if (ids.has(id)) fail(line, 'Duplicate question. Keep only one copy.')
    ids.add(id)
    questions.push({ id, kind, prompt, options, keys, reference, explanation: notes.join('\n').trim() })
    if (questions.length > 1000) fail(line,'You can import up to 1,000 questions.')
  }
  input.replace(/^\uFEFF/, '').split(/\r\n?|\n/).forEach((raw, i) => {
    const n = i + 1, line = raw.trim()
    const match = header.exec(line)
    if (match) {
      finish()
      current = { kind:kindFor[match[1].toLowerCase() as keyof typeof kindFor], prompt:match[2].trim(), line:n, options:[], answer:[], notes:[], field:'options' }
      return
    }
    if (/^##(?:\s|$)/.test(line)) fail(n, 'Use ## [Single] Question, ## [Multiple] Question, or ## [Card] Question.')
    if (!current) {
      if (!line) return
      const h = /^#\s+(.+)$/.exec(line)
      if (h && !hasTitle) { title = h[1]; hasTitle = true; return }
      fail(n, 'Only an optional # Bank title can appear before the first question.')
      return
    }
    const c = current
    const answer = /^(?:Answer|答案)\s*[:：]\s*(.*)$/i.exec(line)
    if (answer) {
      if (c.field !== 'options') fail(n, 'Use one Answer: field per question, before Explanation:.')
      c.answer.push(answer[1]); c.field = 'answer'; return
    }
    const note = /^(?:Explanation|解析)\s*[:：]\s*(.*)$/i.exec(line)
    if (note) {
      if (c.field !== 'answer') fail(n, 'Use one Explanation: field after the answer.')
      c.notes.push(note[1]); c.field = 'notes'; return
    }
    if (c.field === 'notes') { c.notes.push(raw.trimEnd()); return }
    if (c.field === 'answer') {
      if (c.kind === 'card') c.answer.push(raw.trimEnd())
      else if (line) fail(n,'Put choice answers on a single line.')
      return
    }
    if (!line) return
    const opt = /^([A-Z])[.、]\s*(.+)$/.exec(line)
    if (!opt || c.kind === 'card') return fail(n, c.kind === 'card' ? 'Cards do not have options. Put Answer: under the question.' : 'Write options like A. Option text.')
    if (c.options.some(o => o.label === opt[1])) fail(n,'Give every option a different letter, such as A. Text and B. Text.')
    c.options.push({ label:opt[1], text:opt[2].trim() })
  })
  finish()
  if (!questions.length) throw new Error('No questions found. Start with the sample format.')
  return { title, questions }
}

export function toMarkdown(bank: Bank): string {
  return ['# ' + bank.title, ...bank.questions.map(q => [
    '## [' + exportLabel[q.kind] + '] ' + q.prompt,
    ...q.options.map(o => o.label + '. ' + o.text),
    'Answer: ' + (q.kind === 'card' ? q.reference : q.keys.join(',')),
    ...(q.explanation ? ['Explanation: ' + q.explanation] : []),
  ].join('\n'))].join('\n\n') + '\n'
}

export function checkSelection(q: Question, pick: string[]): boolean {
  return q.kind !== 'card' && new Set(pick).size === pick.length && pick.length === q.keys.length && q.keys.every(k => pick.includes(k))
}
