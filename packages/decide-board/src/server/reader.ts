import { readAnswers, appendAnswers } from './answers'
import { readDecideFile } from './decide-file'
import type { CheckedAnswer } from '../core/answers'

/** A project-scoped source shared by the board and its write endpoint. */
export function createDecisionReader(planDir: string) {
  return {
    planDir,
    readDecisions: () => readDecideFile(planDir),
    readAnswers: () => readAnswers(planDir),
    appendAnswers: (answers: CheckedAnswer[], now?: Date) => appendAnswers(planDir, answers, now),
  }
}
