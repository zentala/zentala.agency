import { readAnswers, appendAnswers } from './answers'
import { readDecideFile } from './decide-file'
import type { CheckedAnswer, SavedAnswer } from '../core/answers'
import type { DecideFile } from './decide-file'

export interface DecisionReader {
  readDecisions(): DecideFile
  readAnswers(): SavedAnswer[]
  appendAnswers(answers: CheckedAnswer[], now?: Date): number
}

export type DecisionSource = string | DecisionReader | (() => string | DecisionReader)

export function resolveDecisionReader(source: DecisionSource): DecisionReader {
  const resolved = typeof source === 'function' ? source() : source
  return typeof resolved === 'string' ? createDecisionReader(resolved) : resolved
}

/** A project-scoped source shared by the board and its write endpoint. */
export function createDecisionReader(planDir: string) {
  return {
    planDir,
    readDecisions: () => readDecideFile(planDir),
    readAnswers: () => readAnswers(planDir),
    appendAnswers: (answers: CheckedAnswer[], now?: Date) => appendAnswers(planDir, answers, now),
  }
}
