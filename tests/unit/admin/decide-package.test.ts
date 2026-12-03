import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { PassThrough } from 'node:stream'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { build } from 'esbuild'
import { afterEach, describe, expect, it } from 'vitest'
import { buildBoard, validateAnswers } from '@internal/decide-board/core'
import { createDecisionReader } from '@internal/decide-board/server'
import { handleAnswersRequest } from '@/lib/admin/answers-handler'

const roots: string[] = []
const plan = (option: string) => {
  const root = mkdtempSync(join(tmpdir(), 'decide-package-'))
  roots.push(root)
  writeFileSync(join(root, 'DECIDE.md'), `- [ ] 2026-01-01 · TEST-1: Example · options: ${option} synthetic\n`)
  return createDecisionReader(root)
}
afterEach(() => roots.splice(0).forEach((root) => rmSync(root, { recursive: true, force: true })))

describe('decision package boundaries', () => {
  it('bundles the core for a browser without Node built-ins', async () => {
    const result = await build({
      entryPoints: ['packages/decide-board/src/core/index.ts'],
      bundle: true,
      platform: 'browser',
      write: false,
    })
    expect(result.outputFiles[0].text).toContain('validateAnswers')
  })

  it('reads legacy minimal records and skips malformed history while POST remains strict', () => {
    const reader = plan('A')
    mkdirSync(join(reader.planDir, 'answers'))
    writeFileSync(join(reader.planDir, 'answers', '2026-01-01.jsonl'),
      '{"id":"TEST-1","at":"2026-01-01"}\n{bad\nnull\n')
    expect(reader.readAnswers()).toEqual([{ id: 'TEST-1', at: '2026-01-01' }])
    expect(buildBoard(reader.readDecisions().items, reader.readAnswers()).answeredCount).toBe(1)
    expect(validateAnswers({ answers: [{ id: 'TEST-1' }] }, reader.readDecisions().items).ok).toBe(false)
  })

  it('isolates identical IDs, validation, and appended answers by configured plan', () => {
    const first = plan('A')
    const second = plan('B')
    const body = { answers: [{ id: 'TEST-1', choice: 'A' }] }
    const valid = validateAnswers(body, first.readDecisions().items)
    expect(valid.ok).toBe(true)
    expect(validateAnswers(body, second.readDecisions().items).ok).toBe(false)
    if (!valid.ok) throw new Error('expected valid synthetic answer')
    first.appendAnswers(valid.answers, new Date('2026-01-01T12:00:00Z'))
    expect(first.readAnswers()).toMatchObject([{ id: 'TEST-1', choice: 'A' }])
    expect(second.readAnswers()).toEqual([])
  })

  it('validates and saves POST against the same configured project', async () => {
    const first = plan('A')
    const second = plan('B')
    const post = async (root: string) => {
      const req = new PassThrough() as unknown as IncomingMessage
      Object.assign(req, { method: 'POST', headers: { 'content-type': 'application/json' } })
      let status = 0
      const res = {
        setHeader() {},
        end() {},
        set statusCode(value: number) { status = value },
      } as unknown as ServerResponse
      const pending = handleAnswersRequest(req, res, root)
      ;(req as unknown as PassThrough).end(JSON.stringify({ answers: [{ id: 'TEST-1', choice: 'A' }] }))
      await pending
      return status
    }
    expect(await post(second.planDir)).toBe(400)
    expect(await post(first.planDir)).toBe(200)
    expect(first.readAnswers()).toMatchObject([{ id: 'TEST-1', choice: 'A' }])
    expect(second.readAnswers()).toEqual([])
  })

})
