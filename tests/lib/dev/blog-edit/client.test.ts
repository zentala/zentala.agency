// @vitest-environment jsdom
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { ServerResponse, type IncomingMessage } from 'node:http'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { Readable } from 'node:stream'
import type { Connect, ViteDevServer } from 'vite'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { blogEditDevPlugin } from '@/lib/dev/blog-edit/vitePlugin'
import { actions, type Action } from '@/components/dev/blog-edit/actions'
import { BlogEditor } from '@/components/dev/blog-edit/client'
import { postVersion } from '@/components/dev/blog-edit/postVersion'

const slug = 'sample'
const original = 'early draft'
const replacement = 'later draft'
const header = '---\ntitle: Example\npublished: false\n---\n\n'
const source = header + 'A later draft.\n\nAn early draft here.\n'
let root: string
let path: string
let editor: BlogEditor
let requests: string[]
let controls: HTMLElement
let handler: Connect.NextHandleFunction

async function transport(url: string, init: RequestInit) {
  expect(url).toBe('/api/dev/blog-edit/')
  expect(init.method).toBe('POST')
  const body = String(init.body)
  requests.push(JSON.parse(body).action)
  const req = Object.assign(Readable.from([Buffer.from(body)]), {
    url, headers: { 'content-type': new Headers(init.headers).get('content-type') }, method: init.method,
  }) as unknown as IncomingMessage
  const res = new ServerResponse(req)
  const end = vi.spyOn(res, 'end').mockReturnValue(res)
  await handler(req, res, () => { throw new Error('Unmatched request') })
  return new Response(String(end.mock.calls[0][0]), { status: res.statusCode })
}

async function load() {
  const body = (await readFile(path, 'utf8')).slice(header.length).trim()
  const version = await postVersion({ id: 'sample.md', slug, body }, root)
  expect(version).toMatch(/^[a-f0-9]{64}$/)
  document.body.innerHTML = `<article id="post-content"></article>
    <div hidden data-blog-edit="${slug}" data-version="${version}">
      <div role="status"></div><div data-rv-diff></div>
      ${Object.keys(actions).map((key) => `<button hidden data-action="${key}"></button>`).join('')}
    </div>`
  const article = document.querySelector('article')!
  for (const text of body.split('\n\n')) article.append(Object.assign(document.createElement('p'), { textContent: text }))
  controls = document.querySelector('[data-blog-edit]')!
  editor = new BlogEditor(article, controls)
}

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'agency-edit-client-'))
  path = join(root, 'src/content/blog/sample.md')
  await mkdir(dirname(path), { recursive: true })
  await writeFile(path, source)
  const plugin = blogEditDevPlugin()
  const use = vi.fn()
  const server = { config: { root }, middlewares: { use } }
  if (typeof plugin.configureServer !== 'function') throw new Error('Missing plugin')
  const register = await plugin.configureServer(server as unknown as ViteDevServer)
  if (register) register()
  handler = use.mock.calls[0][0]
  requests = []
  vi.stubGlobal('fetch', vi.fn(transport))
  Range.prototype.getBoundingClientRect = () => new DOMRect(20, 120, 30, 18)
  await load()
})

afterEach(async () => {
  sessionStorage.clear()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  await rm(root, { recursive: true, force: true })
})

function button(name: Action) {
  return controls.querySelector<HTMLButtonElement>(`[data-action="${name}"]`)!
}

async function click(name: Action) {
  expect(button(name).hidden, name).toBe(false)
  expect(button(name).disabled, name).toBe(false)
  button(name).click()
  await editor.pending
}

function select(node = document.querySelectorAll('p')[1].firstChild!, text = original) {
  const start = node.textContent!.indexOf(text)
  const range = document.createRange()
  range.setStart(node, start)
  range.setEnd(node, start + text.length)
  document.getSelection()!.removeAllRanges()
  document.getSelection()!.addRange(range)
  document.dispatchEvent(new Event('selectionchange'))
}

async function draft(text = replacement) {
  select()
  await click('edit')
  const input = document.querySelector('[role=textbox]')!
  input.textContent = text
  input.dispatchEvent(new Event('input'))
}

it('only mounts for a matching Markdown source and current body', async () => {
  const body = source.slice(header.length)
  for (const id of ['sample.mdx', 'other.md', 'nested/sample.md']) {
    expect(await postVersion({ id, slug, body }, root)).toBeUndefined()
  }
  expect(await postVersion({ id: 'sample.md', slug, body: 'stale' }, root)).toBeUndefined()
})

it('ignores absent, formatted and out-of-article selections', () => {
  expect(controls.hidden).toBe(true)
  document.querySelector('p')!.innerHTML = '<em>early draft</em>'
  select(document.querySelector('em')!.firstChild!)
  expect(controls.hidden).toBe(true)
  document.body.append('early draft')
  select(document.body.lastChild!)
  expect(controls.hidden).toBe(true)
  expect(requests).toEqual([])
})

it('rejects ambiguous words before editing', () => {
  select(document.querySelector('p')!.firstChild!, 'draft')
  button('edit').click()
  expect(controls.textContent).toContain('more than once')
  expect(requests).toEqual([])
})

it('disables empty input and restores the paragraph on cancel', async () => {
  await draft('  ')
  expect(button('preview').disabled).toBe(true)
  await click('cancel')
  expect(document.querySelectorAll('p')[1].textContent).toBe('An early draft here.')
  expect(sessionStorage.length).toBe(0)
  expect(requests).toEqual([])
})

it('previews, commits once and undoes the exact duplicate replacement after reload', async () => {
  await draft()
  await click('preview')
  expect(document.querySelector('p .rv-mark--del')?.textContent).toBe(original)
  expect(document.querySelector('p .rv-ins')?.textContent?.trim()).toBe(replacement)
  expect(controls.querySelector('del')!.textContent).toBe('early')
  expect(controls.querySelector('ins')!.textContent).toBe('later')
  expect(await readFile(path, 'utf8')).toBe(source)
  button('save').click()
  button('save').click()
  await editor.pending
  expect(requests).toEqual(['prepare', 'apply'])
  expect(await readFile(path, 'utf8')).toBe(source.replace(original, replacement))
  await load()
  expect(document.querySelectorAll('p')[1].querySelector('.rv-mark')?.textContent).toBe(replacement)
  await click('undo')
  expect(requests).toEqual(['prepare', 'apply', 'apply'])
  expect(await readFile(path, 'utf8')).toBe(source)
  expect(sessionStorage.length).toBe(0)
})

it('accepts without a second write and never stores a no-op inverse', async () => {
  await draft(original)
  await click('preview')
  await click('save')
  expect(sessionStorage.length).toBe(0)
  await draft()
  await click('preview')
  await click('save')
  await click('accept')
  expect(sessionStorage.length).toBe(0)
  expect(requests).toEqual(['prepare', 'apply', 'prepare', 'apply'])
})

it('retains the draft on conflict and requires the refreshed page and a new preview', async () => {
  await draft()
  await click('preview')
  const changed = source + '\nOther edit.\n'
  await writeFile(path, changed)
  await click('save')
  expect(button('copy').hidden).toBe(false)
  expect(controls.textContent).toContain('post changed')
  await click('copy')
  expect(controls.querySelector('textarea')?.value).toBe(replacement)
  await click('retry')
  expect(button('save').hidden).toBe(true)
  await load()
  expect(document.querySelector('[role=textbox]')?.textContent).toBe(replacement)
  await click('preview')
  expect(await readFile(path, 'utf8')).toBe(changed)
  await click('save')
  expect(await readFile(path, 'utf8')).toBe(changed.replace(original, replacement))
})

it('explains an expired inverse and requires a new explicit save', async () => {
  await draft('final draft')
  await click('preview')
  await click('save')
  const key = sessionStorage.key(0)!
  const receipt = JSON.parse(sessionStorage.getItem(key)!)
  receipt.inverse.proof = '0'.repeat(64)
  sessionStorage.setItem(key, JSON.stringify(receipt))
  await load()
  await click('undo')
  expect(controls.textContent).toContain('server restart')
  expect(button('copy').hidden).toBe(false)
  await click('retry')
  expect(requests.at(-1)).toBe('prepare')
  expect(controls.querySelector('ins')!.textContent).toBe('early')
  await click('save')
  expect(await readFile(path, 'utf8')).toBe(source)
})

it.each(['offline', 'invalid-proof'])('requires another preview and explicit save after %s', async (code) => {
  await draft()
  await click('preview')
  if (code === 'offline') vi.mocked(fetch).mockRejectedValueOnce(new Error(code))
  else vi.mocked(fetch).mockResolvedValueOnce(Response.json({ ok: false, error: code }, { status: 409 }))
  await click('save')
  expect(button('copy').hidden).toBe(false)
  await click('retry')
  expect(requests).toEqual(['prepare', 'prepare'])
  await click('cancel')
  expect(await readFile(path, 'utf8')).toBe(source)
})

it('keeps a refused markup change available for revision and copy', async () => {
  await draft('**unsafe**')
  await click('preview')
  await click('save')
  expect(button('copy').hidden).toBe(false)
  await click('revise')
  expect(document.querySelector('[role=textbox]')?.textContent).toBe('**unsafe**')
  expect(await readFile(path, 'utf8')).toBe(source)
})

it('never offers a stale inverse after another writer changes the post', async () => {
  await draft()
  await click('preview')
  await click('save')
  await writeFile(path, source + '\nNew text.\n')
  await load()
  expect(button('undo').hidden).toBe(true)
  expect(button('copy').hidden).toBe(false)
  expect(requests).toEqual(['prepare', 'apply'])
})
