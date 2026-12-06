import type { DecideItem } from './decide'

export const MAX_NOTE_LENGTH = 2000

export interface AnswerInput {
  id: string
  /** Letter of an option, or null for a note-only answer. */
  choice: string | null
  note?: string
}

export type CheckedAnswer = Required<AnswerInput>

export interface SavedAnswer extends CheckedAnswer {
  at: string
}

export type Validation = { ok: true; answers: CheckedAnswer[] } | { ok: false; error: string }

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

/** Checks a parsed request body against the current items: known id, a letter of that item or a note instead, short note. */
export function validateAnswers(body: unknown, items: DecideItem[]): Validation {
  if (!isRecord(body) || !Array.isArray(body.answers)) {
    return { ok: false, error: 'body must be { answers: [...] }' }
  }
  const byId = new Map(items.map((item) => [item.id, item]))
  const answers: CheckedAnswer[] = []
  for (const entry of body.answers) {
    const choice = isRecord(entry) ? (entry.choice ?? null) : null
    if (!isRecord(entry) || typeof entry.id !== 'string' || (choice !== null && typeof choice !== 'string')) {
      return { ok: false, error: 'each answer needs a string id and a string or null choice' }
    }
    const item = byId.get(entry.id)
    if (!item) return { ok: false, error: `unknown id ${entry.id}` }
    if (choice !== null && item.kind === 'question') {
      return { ok: false, error: `${entry.id} is a question without options` }
    }
    if (choice !== null && !item.options.some((option) => option.letter === choice)) {
      return { ok: false, error: `${entry.id} has no option ${choice}` }
    }
    const note = entry.note === undefined ? '' : entry.note
    if (typeof note !== 'string' || note.length > MAX_NOTE_LENGTH) {
      return {
        ok: false,
        error: `note of ${entry.id} is not a string of at most ${MAX_NOTE_LENGTH} characters`,
      }
    }
    if (choice === null && note.trim() === '') {
      return { ok: false, error: `${entry.id} has neither a choice nor a note` }
    }
    answers.push({ id: entry.id, choice, note })
  }
  return { ok: true, answers }
}
