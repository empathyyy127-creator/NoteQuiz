export type Kind = 'single' | 'multiple' | 'card'
export type Option = { label: string; text: string }
export type Question = { id: string; kind: Kind; prompt: string; options: Option[]; keys: string[]; reference: string; explanation: string }
export type Bank = { title: string; questions: Question[] }
export type Miss = { question: Question; times: number }
export const labels: Record<Kind, string> = { single: 'Single choice', multiple: 'Multiple choice', card: 'Flashcard' }
