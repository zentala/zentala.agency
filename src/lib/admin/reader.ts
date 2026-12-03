import { createDecisionReader } from '../../../packages/decide-board/src/server/reader'
import { resolvePlanDir } from './plan-dir'

export const getDecisionReader = (planDir = resolvePlanDir()) => createDecisionReader(planDir)
