import type { IncomingMessage, ServerResponse } from 'node:http'
import { handleAnswersRequest as handlePackageRequest } from '@internal/decide-board/astro/handler'
import { resolvePlanDir } from './plan-dir'

export { ANSWERS_ROUTE, MAX_BODY_BYTES } from '@internal/decide-board/astro/handler'

export function handleAnswersRequest(req: IncomingMessage, res: ServerResponse, planDir: string | (() => string) = resolvePlanDir) {
  return handlePackageRequest(req, res, planDir)
}
