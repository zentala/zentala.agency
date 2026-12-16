import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Plugin } from 'vite'
import { validateInput } from './sourceFile'
import { createBlogEditor, EditError, type Correction, type Selection } from './writeFile'

const route = '/api/dev/blog-edit/'
const maxBodyBytes = 16 * 1024
const statusByError = {
  invalid: 400,
  'not-found': 404,
  stale: 409,
  unsupported: 422,
  ambiguous: 422,
  io: 500,
} satisfies Record<EditError['code'], number>

type Editor = ReturnType<typeof createBlogEditor>

/**
 * POST /api/dev/blog-edit/ with UTF-8 JSON (at most 16 KiB).
 *   { action: 'prepare', slug, oldText } -> 200 { ok: true, prepared: Prepared }
 *   { action: 'apply', ...prepared, newText } -> 200 { ok: true, ...SaveResult }
 * Undo sends { action: 'apply', ...inverse } through the same checks.
 *
 * Failures return { ok: false, error } with the codes above, 405 method,
 * 415 content-type, 413 too-large, or 409 invalid-proof with a recovery hint.
 * Keep the draft on failure. On stale or invalid-proof, prepare the selection
 * again against the current post and ask for confirmation before reapplying.
 */
export function blogEditDevPlugin(): Plugin {
  return {
    name: 'blog-edit-dev',
    apply: (_, env) => env.command === 'serve' && env.mode === 'development' && !env.isPreview,
    // Install after Vite's host checks, before Astro's catch-all post-hook.
    enforce: 'pre',
    configureServer(server) {
      if (server.config.isProduction) return
      const editor = createBlogEditor(server.config.root)
      return () => {
        server.middlewares.use((req, res, next) => {
          if (req.url !== route) return next()
          return handleEdit(req, res, editor)
        })
      }
    },
  }
}

function send(res: ServerResponse, status: number, body: object) {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json')
  res.setHeader('Cache-Control', 'no-store')
  res.end(JSON.stringify(body))
}

async function readBody(req: IncomingMessage): Promise<Buffer | null> {
  if (Number(req.headers['content-length']) > maxBodyBytes) return null
  const chunks: Buffer[] = []
  let size = 0
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    const bytes = typeof chunk === 'string' ? Buffer.from(chunk) : chunk
    size += bytes.length
    if (size > maxBodyBytes) return null
    chunks.push(bytes)
  }
  return Buffer.concat(chunks)
}

async function handleEdit(req: IncomingMessage, res: ServerResponse, editor: Editor) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST')
    return send(res, 405, { ok: false, error: 'method' })
  }
  const mediaType = req.headers['content-type']?.split(';', 1)[0].trim().toLowerCase()
  if (mediaType !== 'application/json') return send(res, 415, { ok: false, error: 'content-type' })

  let body: unknown
  try {
    const bytes = await readBody(req)
    if (!bytes) {
      req.resume()
      return send(res, 413, { ok: false, error: 'too-large' })
    }
    body = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes))
  } catch {
    return send(res, 400, { ok: false, error: 'invalid' })
  }

  try {
    if (!body || typeof body !== 'object' || !('action' in body)) throw new EditError('invalid')
    const { action, ...fields } = body
    if (action === 'prepare') {
      const prepared = await editor.prepare(fields as Selection)
      return send(res, 200, { ok: true, prepared })
    }
    if (action !== 'apply') throw new EditError('invalid')
    // Isolate malformed fields from a well-formed receipt whose signature expired.
    const correction = validateInput(fields as Correction, true)
    return await applyCorrection(res, editor, correction)
  } catch (error) {
    const code = error instanceof EditError ? error.code : 'io'
    return send(res, statusByError[code], { ok: false, error: code })
  }
}

async function applyCorrection(res: ServerResponse, editor: Editor, correction: Correction) {
  try {
    const result = await editor.apply(correction)
    send(res, 200, { ok: true, ...result })
  } catch (error) {
    if (!(error instanceof EditError) || error.code !== 'invalid') throw error
    send(res, 409, {
      ok: false,
      error: 'invalid-proof',
      hint: 'The edit is invalid or expired. Keep your draft and prepare the selection again.',
    })
  }
}
