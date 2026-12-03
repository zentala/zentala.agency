/**
 * Node request handler of POST /__admin/answers (dev only). Plain `http` types so it runs
 * the same behind the Astro dev middleware and in tests.
 */
import type { IncomingMessage, ServerResponse } from 'node:http'
import { validateAnswers } from '../core/answers'
import { resolveDecisionReader, type DecisionSource } from '../server/reader'

export const ANSWERS_ROUTE = '/__admin/answers'
export const MAX_BODY_BYTES = 64 * 1024

const header = (req: IncomingMessage, name: string): string | undefined => {
  const value = req.headers[name]
  return Array.isArray(value) ? value.join(',') : value
}

function send(res: ServerResponse, status: number, body: object): void {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json')
  res.end(JSON.stringify(body))
}

/** Reads the whole body, or null when it exceeds the limit (the rest is drained and dropped). */
function readBody(req: IncomingMessage): Promise<string | null> {
  return new Promise((resolve) => {
    const chunks: Buffer[] = []
    let size = 0
    req.on('data', (chunk: Buffer) => {
      size += chunk.length
      if (size > MAX_BODY_BYTES) chunks.length = 0
      else chunks.push(chunk)
    })
    req.on('end', () =>
      resolve(size > MAX_BODY_BYTES ? null : Buffer.concat(chunks).toString('utf8')),
    )
  })
}

/**
 * Answers a POST from any device that reaches the dev server (owner decision INF-5, no origin
 * check): 405 for another method, 415 for non-JSON,
 * 413 for a body over 64 KB, 400 for invalid answers, otherwise `{ ok, saved }`.
 * @param source shared reader, reader provider, or project plan folder
 */
export async function handleAnswersRequest(
  req: IncomingMessage,
  res: ServerResponse,
  source: DecisionSource,
): Promise<void> {
  if (req.method !== 'POST') return send(res, 405, { ok: false, error: 'POST only' })
  if (!header(req, 'content-type')?.toLowerCase().startsWith('application/json')) {
    return send(res, 415, { ok: false, error: 'Content-Type must be application/json' })
  }
  const text = await readBody(req)
  if (text === null) return send(res, 413, { ok: false, error: 'body over 64 KB' })
  let body: unknown
  try {
    body = JSON.parse(text)
  } catch {
    return send(res, 400, { ok: false, error: 'invalid JSON' })
  }
  const reader = resolveDecisionReader(source)
  const validation = validateAnswers(body, reader.readDecisions().items)
  if (!validation.ok) return send(res, 400, { ok: false, error: validation.error })
  const saved = reader.appendAnswers(validation.answers)
  if (saved === validation.answers.length) return send(res, 200, { ok: true, saved })

  // A count cannot identify the written rows. Read the same projection used on reload.
  const submittedIds = new Set(validation.answers.map(({ id }) => id))
  const persisted = reader.readAnswers().filter(({ id }) => submittedIds.has(id))
    .map(({ id, choice, note }) => ({ id, choice: typeof choice === 'string' ? choice : null, note: typeof note === 'string' ? note : '' }))
  send(res, 200, { ok: true, saved, persisted })
}
