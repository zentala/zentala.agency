import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync, mkdirSync } from 'node:fs'
import { request, createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http'
import { PassThrough } from 'node:stream'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'
import {
  appendAnswers,
  localDate,
  MAX_NOTE_LENGTH,
  readAnswers,
  validateAnswers,
} from '@/lib/admin/answers'
import { handleAnswersRequest, MAX_BODY_BYTES } from '@/lib/admin/answers-handler'
import { parseDecide } from '@/lib/admin/decide'

const DECIDE = [
  '## G',
  '- [ ] 2026-11-23 · T-1: Pytanie · options: A (recommended) tak → dobrze / B nie',
  '- [ ] 2026-11-23 · T-2: Drugie · options: A raz / B dwa / C trzy',
  '- [ ] 2026-11-23 · Q-1: Otwarte — co myślisz o X? · blocks: nic',
].join('\n')
const items = parseDecide(DECIDE).items

const dirs: string[] = []
const freshPlan = (withDecide = true) => {
  const dir = mkdtempSync(join(tmpdir(), 'answers-'))
  dirs.push(dir)
  if (withDecide) writeFileSync(join(dir, 'DECIDE.md'), DECIDE, 'utf8')
  return dir
}
afterEach(() => dirs.splice(0).forEach((dir) => rmSync(dir, { recursive: true, force: true })))

describe('validateAnswers', () => {
  it('accepts a known id with one of its letters and defaults the note to empty', () => {
    expect(validateAnswers({ answers: [{ id: 'T-2', choice: 'C' }] }, items)).toEqual({
      ok: true,
      answers: [{ id: 'T-2', choice: 'C', note: '' }],
    })
  })

  it('accepts a note-only answer with null or omitted choice', () => {
    const expected = { ok: true, answers: [{ id: 'T-1', choice: null, note: 'najpierw pytanie' }] }
    expect(validateAnswers({ answers: [{ id: 'T-1', choice: null, note: 'najpierw pytanie' }] }, items)).toEqual(expected)
    expect(validateAnswers({ answers: [{ id: 'T-1', note: 'najpierw pytanie' }] }, items)).toEqual(expected)
  })

  it('rejects an empty answer, a blank note without choice, and a non-string choice', () => {
    expect(validateAnswers({ answers: [{ id: 'T-1', choice: null }] }, items)).toMatchObject({ ok: false })
    expect(validateAnswers({ answers: [{ id: 'T-1' }] }, items)).toMatchObject({ ok: false })
    expect(validateAnswers({ answers: [{ id: 'T-1', choice: null, note: '  ' }] }, items)).toMatchObject({ ok: false })
    expect(validateAnswers({ answers: [{ id: 'T-1', choice: 1, note: 'x' }] }, items)).toMatchObject({ ok: false })
    expect(validateAnswers({ answers: [{ id: 'NOPE', note: 'x' }] }, items)).toMatchObject({ ok: false })
  })

  it('rejects an unknown id, a letter the item does not have and a long note', () => {
    expect(validateAnswers({ answers: [{ id: 'NOPE', choice: 'A' }] }, items)).toMatchObject({ ok: false })
    expect(validateAnswers({ answers: [{ id: 'T-1', choice: 'C' }] }, items)).toMatchObject({ ok: false })
    const long = 'x'.repeat(MAX_NOTE_LENGTH + 1)
    expect(validateAnswers({ answers: [{ id: 'T-1', choice: 'A', note: long }] }, items)).toMatchObject({
      ok: false,
    })
    expect(
      validateAnswers({ answers: [{ id: 'T-1', choice: 'A', note: 'x'.repeat(MAX_NOTE_LENGTH) }] }, items),
    ).toMatchObject({ ok: true })
  })

  it('question item: a note is ok, an empty note and a letter are rejected', () => {
    expect(validateAnswers({ answers: [{ id: 'Q-1', choice: null, note: 'moja odpowiedź' }] }, items)).toEqual({
      ok: true,
      answers: [{ id: 'Q-1', choice: null, note: 'moja odpowiedź' }],
    })
    expect(validateAnswers({ answers: [{ id: 'Q-1', choice: null, note: '  ' }] }, items)).toMatchObject({ ok: false })
    expect(validateAnswers({ answers: [{ id: 'Q-1', choice: null }] }, items)).toMatchObject({ ok: false })
    expect(validateAnswers({ answers: [{ id: 'Q-1', choice: 'A', note: 'x' }] }, items)).toMatchObject({ ok: false })
  })

  it('rejects a body of the wrong shape and accepts an empty answers array', () => {
    expect(validateAnswers(null, items)).toMatchObject({ ok: false })
    expect(validateAnswers({ answers: 'A' }, items)).toMatchObject({ ok: false })
    expect(validateAnswers({ answers: [{ id: 1, choice: 'A' }] }, items)).toMatchObject({ ok: false })
    expect(validateAnswers({ answers: [] }, items)).toEqual({ ok: true, answers: [] })
  })
})

describe('answers store', () => {
  it('creates the answers folder and appends one JSON line per answer in today file', () => {
    const plan = freshPlan()
    const now = new Date(2026, 10, 23, 10, 42)
    expect(appendAnswers(plan, [{ id: 'T-1', choice: 'A', note: 'zażółć' }, { id: 'T-2', choice: 'B', note: '' }], now)).toBe(2)
    const file = join(plan, 'answers', `${localDate(now)}.jsonl`)
    expect(localDate(now)).toBe('2026-11-23')
    const lines = readFileSync(file, 'utf8').trimEnd().split('\n').map((l) => JSON.parse(l))
    expect(lines).toEqual([
      { at: now.toISOString(), id: 'T-1', choice: 'A', note: 'zażółć' },
      { at: now.toISOString(), id: 'T-2', choice: 'B', note: '' },
    ])
  })

  it('writes nothing for an empty list', () => {
    const plan = freshPlan()
    expect(appendAnswers(plan, [])).toBe(0)
    expect(readdirSync(plan)).toEqual(['DECIDE.md'])
  })

  it('stores and reads back a note-only answer with choice null', () => {
    const plan = freshPlan()
    appendAnswers(plan, [{ id: 'T-1', choice: null, note: 'hmm' }])
    expect(readAnswers(plan)).toMatchObject([{ id: 'T-1', choice: null, note: 'hmm' }])
  })

  it('reads none when the answers folder is missing', () => {
    expect(readAnswers(freshPlan())).toEqual([])
  })

  it('retains historical entries whose note is not a string', () => {
    const plan = freshPlan()
    mkdirSync(join(plan, 'answers'))
    const historic = { at: '2026-01-01T00:00:00.000Z', id: 'T-1', note: 123 }
    writeFileSync(join(plan, 'answers', '2026-01-01.jsonl'), JSON.stringify(historic) + '\n')
    expect(readAnswers(plan)).toEqual([historic])
  })

  it('keeps the latest answer per id across files and skips a damaged line', () => {
    const plan = freshPlan()
    mkdirSync(join(plan, 'answers'))
    const line = (at: string, id: string, choice: string) => JSON.stringify({ at, id, choice, note: '' })
    writeFileSync(
      join(plan, 'answers', '2026-11-22.jsonl'),
      [line('2026-11-22T09:00:00.000Z', 'T-1', 'A'), '{"half', line('2026-11-22T09:00:00.000Z', 'T-2', 'B')].join('\n'),
    )
    writeFileSync(join(plan, 'answers', '2026-11-23.jsonl'), line('2026-11-23T09:00:00.000Z', 'T-1', 'B') + '\n')
    const byId = Object.fromEntries(readAnswers(plan).map((a) => [a.id, a.choice]))
    expect(byId).toEqual({ 'T-1': 'B', 'T-2': 'B' })
  })
})

describe('POST handler on a real server', () => {
  let server: Server
  let port: number
  let plan: string

  beforeAll(async () => {
    plan = freshPlan()
    server = createServer((req, res) => void handleAnswersRequest(req, res, plan))
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
    port = (server.address() as AddressInfo).port
  })
  afterAll(() => new Promise<void>((resolve) => server.close(() => resolve())))

  const post = (body: string, headers: Record<string, string> = {}) =>
    new Promise<{ status: number; json: { ok: boolean; saved?: number; error?: string } }>((resolve, reject) => {
      const req = request(
        { host: '127.0.0.1', port, method: 'POST', path: '/__admin/answers', headers: { 'content-type': 'application/json', ...headers } },
        (res) => {
          let text = ''
          res.on('data', (c) => (text += c))
          res.on('end', () => resolve({ status: res.statusCode ?? 0, json: JSON.parse(text) }))
        },
      )
      req.on('error', reject)
      req.end(body)
    })
  const one = JSON.stringify({ answers: [{ id: 'T-1', choice: 'B', note: 'ok' }] })

  it('saves a valid answer and the store reads it back', async () => {
    const res = await post(one, { origin: 'http://agency.internal' })
    expect(res).toEqual({ status: 200, json: { ok: true, saved: 1 } })
    expect(readAnswers(plan).find((a) => a.id === 'T-1')).toMatchObject({ choice: 'B', note: 'ok' })
  })

  it('accepts a foreign Origin and a forwarded LAN address: saving is not restricted', async () => {
    mkdirSync(plan, { recursive: true }) // afterEach removed the shared plan folder
    writeFileSync(join(plan, 'DECIDE.md'), DECIDE, 'utf8')
    const res = await post(one, { origin: 'http://agency.matx.lan:4300', 'x-forwarded-for': '192.168.1.20' })
    expect(res).toEqual({ status: 200, json: { ok: true, saved: 1 } })
    expect((await post(one, { origin: 'http://evil.example' })).status).toBe(200)
  })

  it('rejects an unknown id and a bad choice with 400', async () => {
    mkdirSync(plan, { recursive: true })
    writeFileSync(join(plan, 'DECIDE.md'), DECIDE, 'utf8')
    expect(await post(JSON.stringify({ answers: [{ id: 'NOPE', choice: 'A' }] }))).toEqual({ status: 400, json: { ok: false, error: 'unknown id NOPE' } })
    expect(await post(JSON.stringify({ answers: [{ id: 'T-1', choice: 'Z' }] }))).toEqual({ status: 400, json: { ok: false, error: 'T-1 has no option Z' } })
  })

  it('rejects non-JSON content, invalid JSON and a body over 64 KB', async () => {
    expect((await post(one, { 'content-type': 'text/plain' })).status).toBe(415)
    expect((await post('{nope')).status).toBe(400)
    const big = JSON.stringify({ answers: [{ id: 'T-1', choice: 'A', note: 'x'.repeat(MAX_BODY_BYTES) }] })
    expect((await post(big)).status).toBe(413)
  })

  it('saves a note-only answer and rejects an empty one with 400', async () => {
    mkdirSync(plan, { recursive: true }) // afterEach removed the shared plan folder
    writeFileSync(join(plan, 'DECIDE.md'), DECIDE, 'utf8')
    expect((await post(JSON.stringify({ answers: [{ id: 'T-2', note: 'tylko notatka' }] }))).json).toEqual({ ok: true, saved: 1 })
    expect(readAnswers(plan).find((a) => a.id === 'T-2')).toMatchObject({ choice: null, note: 'tylko notatka' })
    expect((await post(JSON.stringify({ answers: [{ id: 'T-2', choice: null, note: '' }] }))).status).toBe(400)
  })

  it('accepts an empty answers array and saves nothing', async () => {
    expect(await post(JSON.stringify({ answers: [] }))).toEqual({ status: 200, json: { ok: true, saved: 0 } })
  })
})

describe('POST handler from a non-loopback socket', () => {
  it('appends the answer (200) when the remote address is a LAN host with a foreign Origin', async () => {
    const plan = freshPlan()
    const req = new PassThrough() as unknown as IncomingMessage
    Object.assign(req, {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: 'http://evil.example' },
      socket: { remoteAddress: '192.168.1.20' },
    })
    let status = 0
    let text = ''
    const res = {
      setHeader() {},
      end(chunk: string) {
        text = chunk
      },
      set statusCode(value: number) {
        status = value
      },
    } as unknown as ServerResponse
    const done = handleAnswersRequest(req, res, plan)
    ;(req as unknown as PassThrough).end(JSON.stringify({ answers: [{ id: 'T-1', choice: 'A' }] }))
    await done
    expect(status).toBe(200)
    expect(JSON.parse(text)).toEqual({ ok: true, saved: 1 })
    expect(readAnswers(plan)).toMatchObject([{ id: 'T-1', choice: 'A' }])
  })
})

describe('lazy plan resolution', () => {
  it('rejects invalid HTTP requests before resolving and resolves once for valid JSON', async () => {
    const plan = freshPlan()
    let calls = 0
    let shouldThrow = true
    const resolvePlan = () => {
      calls++
      if (shouldThrow) throw new Error('resolver must not run for rejected requests')
      return plan
    }
    const send = async (method: string, contentType: string, body: string) => {
      const stream = new PassThrough()
      const req = Object.assign(stream, { method, headers: { 'content-type': contentType } }) as unknown as IncomingMessage
      let status = 0
      let text = ''
      const res = {
        setHeader() {},
        end(chunk: string) { text = chunk },
        set statusCode(value: number) { status = value },
      } as unknown as ServerResponse
      const result = handleAnswersRequest(req, res, resolvePlan)
      stream.end(body)
      await result
      return { status, body: JSON.parse(text) }
    }
    expect(await send('GET', 'application/json', '')).toEqual({ status: 405, body: { ok: false, error: 'POST only' } })
    expect(await send('POST', 'text/plain', '')).toEqual({ status: 415, body: { ok: false, error: 'Content-Type must be application/json' } })
    expect(await send('POST', 'application/json', 'x'.repeat(MAX_BODY_BYTES + 1))).toEqual({ status: 413, body: { ok: false, error: 'body over 64 KB' } })
    expect(await send('POST', 'application/json', '{')).toEqual({ status: 400, body: { ok: false, error: 'invalid JSON' } })
    expect(calls).toBe(0)
    shouldThrow = false
    expect(await send('POST', 'application/json', '{"answers":[]}')).toEqual({ status: 200, body: { ok: true, saved: 0 } })
    expect(calls).toBe(1)
  })
})

describe('configured reader', () => {
  it('uses the same visible decisions for validation, append, and reload', async () => {
    const parsed = parseDecide(DECIDE)
    let saved: import('@internal/decide-board/core').SavedAnswer[] = []
    const reader = {
      readDecisions: () => ({ ...parsed, missing: false, path: 'synthetic-provider' }),
      readAnswers: () => saved,
      appendAnswers: (answers: import('@internal/decide-board/core').CheckedAnswer[]) => {
        saved = answers.map((answer) => ({ ...answer, at: '2026-01-01T00:00:00Z' }))
        return answers.length
      },
    }
    let calls = 0
    const provider = () => { calls++; return reader }
    expect(reader.readDecisions().items.map((item) => item.id)).toContain('T-1')
    const stream = new PassThrough()
    const req = Object.assign(stream, { method: 'POST', headers: { 'content-type': 'application/json' } }) as unknown as IncomingMessage
    let status = 0
    let body = ''
    const res = { setHeader() {}, end(chunk: string) { body = chunk }, set statusCode(value: number) { status = value } } as unknown as ServerResponse
    const done = handleAnswersRequest(req, res, provider)
    stream.end(JSON.stringify({ answers: [{ id: 'T-1', choice: 'A', note: 'provider note' }] }))
    await done
    expect({ status, body: JSON.parse(body), calls }).toEqual({ status: 200, body: { ok: true, saved: 1 }, calls: 1 })
    expect(reader.readAnswers()).toMatchObject([{ id: 'T-1', choice: 'A', note: 'provider note' }])
  })
})
