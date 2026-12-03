import type { IncomingMessage, ServerResponse } from 'node:http'
import { handleAnswersRequest as handlePackageRequest } from '@internal/decide-board/astro/handler'
import { getDecisionReader } from './reader'
import type { DecisionSource } from '@internal/decide-board/server'

export { ANSWERS_ROUTE, MAX_BODY_BYTES } from '@internal/decide-board/astro/handler'

export function handleAnswersRequest(req: IncomingMessage, res: ServerResponse, planDir: DecisionSource = getDecisionReader) {
  return handlePackageRequest(req, res, planDir)
}
