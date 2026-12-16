import fs from 'node:fs/promises'
import { ServerResponse, type IncomingMessage } from 'node:http'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { Readable } from 'node:stream'
import type { Connect, Plugin, ViteDevServer } from 'vite'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { Correction, Prepared } from '@/lib/dev/blog-edit/writeFile'

const route = '/api/dev/blog-edit/'
const selection = { action: 'prepare', slug: 'post', oldText: 'Original phrase' }
const replacement = 'Revised phrase 🌙'
const source = '---\ntitle: Private metadata\n---\n\nOriginal phrase here.\n\nTwice. Twice.\n'
const edited = source.replace(selection.oldText, replacement)
let root: string
let path: string
let handler: Connect.NextHandleFunction

async function configuredPlugin() {
  const { default: config } = await import('../../../../astro.config.mjs')
  const plugins = config.vite?.plugins as Plugin[] | undefined
  const plugin = plugins?.find((candidate) => candidate.name === 'blog-edit-dev')
  if (!plugin) throw new Error('Blog edit plugin missing from Astro config')
  return plugin
}

async function register() {
  const plugin = await configuredPlugin()
  const use = vi.fn()
  const server = { config: { root, isProduction: false }, middlewares: { use } }
  if (typeof plugin.configureServer !== 'function') throw new Error('Missing dev hook')
  const install = await plugin.configureServer(server as unknown as ViteDevServer)
  expect(use).not.toHaveBeenCalled()
  if (install) install()
  expect(use).toHaveBeenCalledOnce()
  return use.mock.calls[0][0] as Connect.NextHandleFunction
}

beforeEach(async () => {
  root = await fs.mkdtemp(join(tmpdir(), 'agency-edit-route-'))
  path = join(root, 'src/content/blog/post.md')
  await fs.mkdir(dirname(path), { recursive: true })
  await fs.writeFile(path, source)
  handler = await register()
})

afterEach(async () => {
  vi.restoreAllMocks()
  await fs.rm(root, { recursive: true, force: true })
})

interface RequestOptions {
  url?: string
  method?: string
  type?: string | null
  chunks?: Buffer[]
  length?: number
}

async function request(payload: unknown, options: RequestOptions = {}) {
  const { url = route, method = 'POST', type = 'application/json', chunks } = options
  const stream = Readable.from(chunks ?? [Buffer.from(JSON.stringify(payload))])
  const headers = { 'content-type': type ?? undefined, 'content-length': options.length?.toString() }
  const req = Object.assign(stream, { url, method, headers }) as unknown as IncomingMessage
  const res = new ServerResponse(req)
  const end = vi.spyOn(res, 'end').mockReturnValue(res)
  const next = vi.fn()
  await handler(req, res, next)
  expect(next).not.toHaveBeenCalled()
  expect(end).toHaveBeenCalledOnce()
  expect(res.getHeader('Content-Type')).toBe('application/json')
  expect(res.getHeader('Cache-Control')).toBe('no-store')
  const json = String(end.mock.calls[0][0])
  expect(json).not.toContain(root)
  expect(json).not.toContain('Private metadata')
  return { status: res.statusCode, body: JSON.parse(json) }
}

function failure(status: number, error: string) {
  return { status, body: { ok: false, error } }
}

async function prepare(): Promise<Prepared> {
  const result = await request(selection, { type: 'Application/JSON; charset=utf-8' })
  expect(result).toEqual({
    status: 200,
    body: {
      ok: true,
      prepared: {
        slug: selection.slug,
        oldText: selection.oldText,
        start: source.indexOf(selection.oldText),
        version: expect.stringMatching(/^[a-f0-9]{64}$/),
        proof: expect.stringMatching(/^[a-f0-9]{64}$/),
      },
    },
  })
  return result.body.prepared
}

function apply(edit: Correction) {
  return request({ action: 'apply', ...edit })
}

it('enables only development serve and leaves preview and production without a handler', async () => {
  const plugin = await configuredPlugin()
  expect(plugin.configurePreviewServer).toBeUndefined()
  expect(plugin.enforce).toBe('pre')
  if (typeof plugin.apply !== 'function') throw new Error('Missing dev filter')
  const dev = { command: 'serve', mode: 'development' } as const
  expect(plugin.apply({}, dev)).toBe(true)
  expect(plugin.apply({}, { ...dev, isPreview: true })).toBe(false)
  expect(plugin.apply({}, { ...dev, mode: 'production' })).toBe(false)
  expect(plugin.apply({}, { ...dev, command: 'build' })).toBe(false)
  const use = vi.fn()
  const server = { config: { root, isProduction: true }, middlewares: { use } }
  if (typeof plugin.configureServer !== 'function') throw new Error('Missing dev hook')
  expect(await plugin.configureServer(server as unknown as ViteDevServer)).toBeUndefined()
  expect(use).not.toHaveBeenCalled()
})

it.each(['/api/dev/blog-edit', route + 'post', route + '?path=post', '/api/dev/history/'])(
  'passes other URLs to the next handler: %s', async (url) => {
    const next = vi.fn()
    await handler({ url } as IncomingMessage, {} as ServerResponse, next)
    expect(next).toHaveBeenCalledWith()
  },
)

it('saves, reopens and applies the exact inverse after a client reload', async () => {
  const prepared = await prepare()
  const saved = await apply({ ...prepared, newText: replacement })
  expect(saved).toEqual({
    status: 200,
    body: {
      ok: true,
      changed: true,
      version: expect.any(String),
      inverse: {
        slug: selection.slug,
        start: prepared.start,
        oldText: replacement,
        newText: selection.oldText,
        version: saved.body.version,
        proof: expect.stringMatching(/^[a-f0-9]{64}$/),
      },
    },
  })
  expect(await fs.readFile(path, 'utf8')).toBe(edited)
  handler = await register()
  const reopened = await request({ ...selection, oldText: replacement })
  expect(reopened.body.prepared.version).toBe(saved.body.version)
  expect(await apply({ ...saved.body.inverse, newText: 'Other' })).toMatchObject({ status: 409 })
  expect((await apply(saved.body.inverse)).body.version).toBe(prepared.version)
  expect(await fs.readFile(path, 'utf8')).toBe(source)
})

it('returns no inverse for an unchanged phrase', async () => {
  const prepared = await prepare()
  expect(await apply({ ...prepared, newText: prepared.oldText })).toEqual({
    status: 200,
    body: { ok: true, changed: false, version: prepared.version, inverse: null },
  })
})

it('rejects a stale save and stale undo without changing newer bytes', async () => {
  const correction = { ...(await prepare()), newText: replacement }
  const saved = await apply(correction)
  expect(await apply(correction)).toEqual(failure(409, 'stale'))
  await fs.writeFile(path, edited + 'Another edit')
  expect(await apply(saved.body.inverse)).toEqual(failure(409, 'stale'))
  expect(await fs.readFile(path, 'utf8')).toBe(edited + 'Another edit')
})

it('rejects an expired proof after a server module restart and accepts a fresh preparation', async () => {
  const edit = { ...(await prepare()), newText: replacement }
  vi.resetModules()
  handler = await register()
  expect(await apply(edit)).toEqual({
    status: 409,
    body: { ok: false, error: 'invalid-proof', hint: expect.stringMatching(/keep your draft.*prepare/i) },
  })
  expect(await fs.readFile(path, 'utf8')).toBe(source)
  const saved = await apply({ ...(await prepare()), newText: replacement })
  expect(saved.status).toBe(200)
  vi.resetModules()
  handler = await register()
  expect(await apply(saved.body.inverse)).toMatchObject(failure(409, 'invalid-proof'))
  expect(await fs.readFile(path, 'utf8')).toBe(edited)
})

it.each(['GET', 'PUT', 'DELETE'])('rejects %s', async (method) => {
  expect(await request(selection, { method })).toEqual(failure(405, 'method'))
})

it.each([null, 'text/plain', 'application/jsonp'])('rejects media type %s', async (type) => {
  expect(await request(selection, { type })).toEqual(failure(415, 'content-type'))
})

it.each([
  null, [], {}, '', { action: 'prepare' }, { ...selection, action: 'list' },
  { ...selection, slug: '' }, { ...selection, slug: '../post' }, { ...selection, slug: 'post.md' },
  { ...selection, oldText: null }, { ...selection, oldText: ' ' }, { ...selection, path: 'post.md' },
  { ...selection, root: '/' }, { ...selection, action: 'apply', newText: replacement },
])('rejects invalid JSON values or fields %#', async (payload) => {
  expect(await request(payload)).toEqual(failure(400, 'invalid'))
})

it.each([{ newText: '' }, { newText: undefined }, { proof: '' }, { root: '/' }, { body: 'overwrite' }])(
  'rejects missing, empty or extra fields even with a prepared selection %#', async (fields) => {
    const payload = { action: 'apply', ...(await prepare()), newText: replacement, ...fields }
    expect(await request(payload)).toEqual(failure(400, 'invalid'))
    expect(await fs.readFile(path, 'utf8')).toBe(source)
  },
)

it('limits streamed bytes, including multibyte text, and rejects empty, malformed or invalid UTF-8 JSON', async () => {
  const json = Buffer.from(JSON.stringify(selection))
  const padding = Buffer.alloc(16 * 1024 - json.length, ' ')
  expect((await request(null, { chunks: [json, padding] })).status).toBe(200)
  expect(await request(selection, { length: 16385 })).toEqual(failure(413, 'too-large'))
  expect(await request(null, { chunks: [json, padding, Buffer.from(' ')] })).toEqual(failure(413, 'too-large'))
  expect(await request('🌙'.repeat(4096))).toEqual(failure(413, 'too-large'))
  const invalidUtf8 = Buffer.from(JSON.stringify({ ...selection, oldText: 'x' }))
  invalidUtf8[invalidUtf8.indexOf('"x"') + 1] = 255
  for (const chunks of [[], [Buffer.from('{')], [invalidUtf8]]) {
    expect(await request(null, { chunks })).toEqual(failure(400, 'invalid'))
  }
})

it('keeps metadata, ambiguous text and missing files private', async () => {
  expect(await request({ ...selection, oldText: 'Private metadata' })).toEqual(failure(422, 'unsupported'))
  expect(await request({ ...selection, oldText: 'Twice' })).toEqual(failure(422, 'ambiguous'))
  expect(await request({ ...selection, slug: 'missing' })).toEqual(failure(404, 'not-found'))
})

it('sanitizes a failed disk write and preserves the original file', async () => {
  const edit = { ...(await prepare()), newText: replacement }
  vi.spyOn(fs, 'rename').mockRejectedValueOnce(new Error('Private I/O failure at ' + path))
  expect(await apply(edit)).toEqual(failure(500, 'io'))
  expect(await fs.readFile(path, 'utf8')).toBe(source)
  expect(await fs.readdir(dirname(path))).toEqual(['post.md'])
})
