import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import type { CheckedAnswer, SavedAnswer } from '../core/answers'

export const ANSWERS_DIR = 'answers'

const pad = (value: number) => String(value).padStart(2, '0')

/** Local calendar date, the name of the day's file. */
export const localDate = (date: Date) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`

/** Appends one JSON line per answer to today's file, creating the folder. Returns how many were written. */
export function appendAnswers(planDir: string, answers: CheckedAnswer[], now = new Date()): number {
  if (answers.length === 0) return 0
  const dir = join(planDir, ANSWERS_DIR)
  mkdirSync(dir, { recursive: true })
  const at = now.toISOString()
  const lines = answers.map((answer) => JSON.stringify({ at, ...answer }) + '\n').join('')
  appendFileSync(join(dir, `${localDate(now)}.jsonl`), lines, 'utf8')
  return answers.length
}

function parseLine(line: string): SavedAnswer | null {
  try {
    const answer = JSON.parse(line) as SavedAnswer
    return typeof answer.id === 'string' && typeof answer.at === 'string' ? answer : null
  } catch {
    return null
  }
}

/** Every saved answer, the latest per id; a missing folder gives none, a damaged line is skipped. */
export function readAnswers(planDir: string): SavedAnswer[] {
  const dir = join(planDir, ANSWERS_DIR)
  if (!existsSync(dir)) return []
  const latest = new Map<string, SavedAnswer>()
  for (const file of readdirSync(dir).filter((name) => name.endsWith('.jsonl')).sort()) {
    for (const line of readFileSync(join(dir, file), 'utf8').split(/\r?\n/)) {
      const answer = line.trim() ? parseLine(line) : null
      const previous = answer ? latest.get(answer.id) : undefined
      if (answer && (!previous || previous.at <= answer.at)) latest.set(answer.id, answer)
    }
  }
  return [...latest.values()]
}
