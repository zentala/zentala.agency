// @vitest-environment jsdom
import fs, { link, mkdtemp, mkdir, readFile, rename, rm, symlink, writeFile } from 'node:fs/promises'
import { ServerResponse, type IncomingMessage } from 'node:http'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { Readable } from 'node:stream'
import type { Connect, ViteDevServer } from 'vite'
import { transform } from '@astrojs/compiler'
import * as runtime from 'astro/compiler-runtime'
import { renderToString } from 'astro/runtime/server/index.js'
import ts from 'typescript'
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { blogEditDevPlugin } from '@/lib/dev/blog-edit/vitePlugin'
import { actions, type Action } from '@/components/dev/blog-edit/actions'
import { BlogEditor } from '@/components/dev/blog-edit/client'
import { postVersion } from '@/components/dev/blog-edit/postVersion'

const slug = 'sample'
const initialUrl = location.href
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
let renderEditor: (version: unknown) => Promise<string>
let editorStyles: string

beforeAll(async () => {
  // Compile the editor markup and CSS, stubbing only child icons and shared styles.
  const filename = 'src/components/dev/blog-edit/BlogEdit.astro'
  const { code, css } = await transform(await readFile(filename, 'utf8'), {
    filename,
    internalURL: 'astro/compiler-runtime',
    resolvePath: (id) => id,
  })
  editorStyles = css.join('\n')
  const { outputText } = ts.transpileModule(code, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ESNext },
  })
  const resolve = (id: string) => {
    if (id === 'astro/compiler-runtime') return runtime
    if (id === './actions') return { actions }
    return { default: runtime.Fragment }
  }
  const component = new Function('require', 'exports', outputText + '\nreturn exports.default')(resolve, {})
  renderEditor = async (version) => {
    const props = { slug, version }
    const result = {
      createAstro: () => ({ props }),
      _metadata: { hasRenderedHead: true },
    } as unknown as Parameters<typeof renderToString>[0]
    return String(await renderToString(result, component, props, {}))
  }
})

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
  controls.scrollIntoView = vi.fn()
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
  // Keep one clock through every load(), including the editor mounted by recovery.
  vi.useFakeTimers({
    toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'performance', 'Date'],
  })
  await load()
})

afterEach(async () => {
  try {
    window.dispatchEvent(new Event('pagehide'))
    // Run pending pointer guards and request timeouts before jsdom disappears.
    await vi.runOnlyPendingTimersAsync()
    expect(vi.getTimerCount()).toBe(0)
  } finally {
    vi.useRealTimers()
    history.replaceState(null, '', initialUrl)
    sessionStorage.clear()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
    await rm(root, { recursive: true, force: true })
  }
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

function pointerClick(name: Action, detail = 1) {
  const target = button(name)
  expect(target.hidden, name).toBe(false)
  expect(target.disabled, name).toBe(false)
  target.dispatchEvent(new MouseEvent('click', { bubbles: true, detail }))
  return editor.pending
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

async function draft(text = replacement, phrase = original) {
  select(undefined, phrase)
  await click('edit')
  const input = document.querySelector('[role=textbox]')!
  input.textContent = text
  input.dispatchEvent(new Event('input'))
}

async function pageMarkup(body: string, id = 'sample.md', postSlug = slug) {
  const version = await postVersion({ id, slug: postSlug, body }, root)
  return version ? renderEditor(version) : ''
}

it('ships only the editor for a matching Markdown source', async () => {
  const body = source.slice(header.length)
  const markup = await pageMarkup(body)
  expect(markup).toContain('/blog-edit/index.ts')
  expect(markup).not.toContain('/blog-edit/recover.ts')
})

it.each(['mdx', 'wrong id', 'nested', 'invalid slug', 'symlink', 'hard link', 'missing', 'unreadable', 'invalid UTF-8'])(
  'ships neither controls nor recovery for %s',
  async (reason) => {
    const other = path + '.other'
    if (reason === 'symlink') {
      await rename(path, other)
      await symlink(other, path)
    }
    if (reason === 'hard link') await link(path, other)
    if (reason === 'missing') await rm(path)
    if (reason === 'unreadable') vi.spyOn(fs, 'open').mockRejectedValueOnce(new Error('EACCES'))
    if (reason === 'invalid UTF-8') await writeFile(path, Buffer.from([0xff]))
    const postSlug = reason === 'invalid slug' ? 'Bad' : slug
    const ids: Record<string, string> = { mdx: 'sample.mdx', 'wrong id': 'other.md', nested: 'nested/sample.md' }
    const id = ids[reason] ?? postSlug + '.md'
    if (id !== 'sample.md') {
      const otherPath = join(dirname(path), id)
      await mkdir(dirname(otherPath), { recursive: true })
      await writeFile(otherPath, source)
    }
    const markup = await pageMarkup('old body', id, postSlug)
    if (reason === 'unreadable') expect(fs.open).toHaveBeenCalledWith(path, expect.any(Number))
    expect(markup).toBe('')
  },
)

async function stalePage(body: string) {
  const markup = await pageMarkup(body)
  const page = new DOMParser().parseFromString(markup, 'text/html')
  expect(page.querySelector('[data-blog-edit], button, [data-version]')).toBeNull()
  const script = page.querySelector('script')
  expect(script?.getAttribute('src')).toBe('/src/components/dev/blog-edit/recover.ts')
  expect(script?.getAttribute('data-blog-edit-recover')).toBe(slug)
  expect(page.scripts).toHaveLength(1)
  const { recover } = await import(/* @vite-ignore */ script!.getAttribute('src')!)
  document.body.innerHTML = '<article id="post-content"></article>'
  document.querySelector('article')!.textContent = body
  const reload = vi.fn()
  const get = vi.fn<typeof fetch>()
  vi.stubGlobal('fetch', get)
  return { get, reload, start: () => recover(slug, reload) }
}

it.each(['save', 'undo'])('recovers a stale page once after %s and restores the correct state', async (action) => {
  await draft()
  await click('preview')
  await click('save')
  const edited = source.replace(original, replacement)
  if (action === 'undo') await click('undo')
  const key = 'blog-edit:pending:' + slug
  const receipt = sessionStorage.getItem(key)
  if (action === 'save') expect(JSON.parse(receipt!).kind).toBe('saved')
  else expect(receipt).toBeNull()
  const current = (action === 'save' ? edited : source).slice(header.length)
  const stale = (action === 'save' ? source : edited).slice(header.length)
  const ready = await pageMarkup(current)
  const { get, reload, start } = await stalePage(stale)
  get.mockResolvedValueOnce(new Response('<article>Old</article>'))
    .mockImplementation(async () => new Response(ready))
  start()
  await vi.advanceTimersByTimeAsync(250)
  expect(reload).not.toHaveBeenCalled()
  await vi.advanceTimersByTimeAsync(6000)
  expect(reload).toHaveBeenCalledOnce()
  expect(get).toHaveBeenCalledTimes(2)
  for (const [url, init] of get.mock.calls) {
    expect(url).toBe(location.href)
    expect(init).toMatchObject({ method: 'GET', cache: 'no-store' })
  }
  expect(sessionStorage.getItem(key)).toBe(receipt)
  start()
  await vi.advanceTimersByTimeAsync(6000)
  expect(reload).toHaveBeenCalledOnce()
  document.body.innerHTML = '<article id="post-content"></article>' + ready
  const article = document.querySelector('article')!
  for (const text of current.trim().split('\n\n')) {
    article.append(Object.assign(document.createElement('p'), { textContent: text }))
  }
  controls = document.querySelector('[data-blog-edit]')!
  vi.resetModules()
  await import('@/components/dev/blog-edit/index')
  expect(history.state?.blogEditRecovery).toBeUndefined()
  expect(article.querySelectorAll('p')[1].textContent).toBe(current.trim().split('\n\n')[1])
  expect(button('undo').hidden).toBe(action === 'undo')
  if (action === 'save') expect(controls.querySelector('[role=status]')!.textContent).toBe('Saved')
  expect(sessionStorage.getItem(key)).toBe(receipt)
})

const pagePath = '/blog/sample/?view=full'

it('requests the page with its query and without its fragment', async () => {
  history.replaceState(null, '', pagePath + '#heading')
  const { get, start } = await stalePage('stale')
  get.mockResolvedValueOnce(new Response('<article>Old</article>'))
  start()
  await vi.advanceTimersByTimeAsync(250)
  expect(get).toHaveBeenCalledWith(location.origin + pagePath, expect.objectContaining({ method: 'GET' }))
})

for (const timing of ['between checks', 'during GET']) {
  it.each([
    ['removed hash', pagePath, true],
    ['changed hash', pagePath + '#next', true],
    ['changed pathname', '/blog/other/?view=full#heading', false],
    ['changed query', '/blog/sample/?view=short#heading', false],
  ] as const)(`handles a %s ${timing}`, async (_, destination, samePage) => {
    history.replaceState(null, '', pagePath + '#heading')
    const ready = await pageMarkup(source.slice(header.length))
    const { get, reload, start } = await stalePage('stale')
    let finish!: (response: Response) => void
    get.mockImplementationOnce(() => new Promise<Response>((resolve) => { finish = resolve }))
      .mockImplementation(async () => new Response(ready))
    start()
    await vi.advanceTimersByTimeAsync(250)
    expect(get).toHaveBeenCalledOnce()
    if (timing === 'between checks') {
      finish(new Response('<article>Old</article>'))
      await vi.advanceTimersByTimeAsync(1)
    }
    history.replaceState(null, '', destination)
    if (timing === 'during GET') finish(new Response(ready))
    await vi.advanceTimersByTimeAsync(6000)
    expect(reload).toHaveBeenCalledTimes(samePage ? 1 : 0)
    expect(get).toHaveBeenCalledTimes(samePage && timing === 'between checks' ? 2 : 1)
  })
}

it.each(['stale', 'wrong slug', 'no version', 'bad version', 'failed', 'hanging', 'pagehide'])(
  'bounds recovery without reloading for %s',
  async (reason) => {
    const { get, reload, start } = await stalePage('stale')
    const version = '1'.repeat(64)
    const responses: Record<string, string> = {
      'wrong slug': `<div data-blog-edit="other" data-version="${version}"></div>`,
      'no version': '<div data-blog-edit="sample"></div>',
      'bad version': '<div data-blog-edit="sample" data-version="stale"></div>',
    }
    get.mockImplementation(async (_, init) => {
      if (reason === 'failed') throw new Error('offline')
      if (reason === 'hanging' || reason === 'pagehide') {
        return new Promise<Response>((_, reject) => {
          init!.signal!.addEventListener('abort', () => reject(new Error('aborted')))
        })
      }
      return new Response(responses[reason] ?? '<article>Old</article>')
    })
    start()
    await vi.advanceTimersByTimeAsync(300)
    if (reason === 'pagehide') window.dispatchEvent(new Event('pagehide'))
    await vi.advanceTimersByTimeAsync(5000)
    const count = get.mock.calls.length
    expect(count).toBeGreaterThan(0)
    expect(count).toBeLessThanOrEqual(20)
    if (reason === 'pagehide') expect(count).toBe(1)
    if (reason === 'hanging') expect(count).toBeGreaterThan(1)
    for (const [, init] of get.mock.calls) {
      expect(init?.method).toBe('GET')
      if (reason === 'hanging' || reason === 'pagehide') expect(init?.signal?.aborted).toBe(true)
    }
    await vi.advanceTimersByTimeAsync(10000)
    expect(get).toHaveBeenCalledTimes(count)
    expect(reload).not.toHaveBeenCalled()
    expect(document.querySelector('article')!.textContent).toBe('stale')
  }
)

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

it.each(['empty', 'placeholder break'])('reserves inline space for an empty replacement (%s)', async (kind) => {
  document.body.append(Object.assign(document.createElement('style'), { textContent: editorStyles }))
  await draft('')
  const input = document.querySelector<HTMLElement>('[role=textbox]')!
  if (kind === 'placeholder break') input.append(document.createElement('br'))
  const empty = getComputedStyle(input)
  expect(empty.display).toBe('inline-block')
  expect(empty.minInlineSize).toContain('var(--text-body')
  expect(input.textContent).toBe('')
  input.textContent = replacement
  expect(getComputedStyle(input).display).not.toBe('inline-block')
})

it('disables empty input and restores the paragraph on cancel', async () => {
  await draft('  ')
  expect(button('preview').disabled).toBe(true)
  await click('cancel')
  expect(document.querySelectorAll('p')[1].textContent).toBe('An early draft here.')
  expect(sessionStorage.length).toBe(0)
  expect(requests).toEqual([])
})

it.each(['preview', 'save', 'failure', 'retry'])('leaves focus on the status after %s', async (step) => {
  await draft()
  if (step === 'failure' || step === 'retry') await writeFile(path, source + '\nNew text.\n')
  await click('preview')
  if (step === 'retry') {
    await writeFile(path, source)
    await click('retry')
  }
  if (step === 'save') await click('save')

  const status = controls.querySelector<HTMLElement>('[role=status]')!
  const first = step === 'save' ? 'accept' : step === 'failure' ? 'revise' : 'save'
  expect(document.activeElement).toBe(status)
  expect(status.tabIndex).toBe(-1)
  expect(status.textContent).toBeTruthy()
  expect(controls.querySelector('button:not([hidden]):enabled')).toBe(button(first))
  expect(status.compareDocumentPosition(button(first)) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()

  const key = sessionStorage.key(0)!
  const stored = sessionStorage.getItem(key)!
  expect(JSON.parse(stored).kind).toBe(step === 'save' ? 'saved' : 'draft')
  const bytes = await readFile(path)
  const count = requests.length
  for (const keyName of ['Enter', ' ']) {
    const event = new KeyboardEvent('keydown', { key: keyName, bubbles: true, cancelable: true })
    document.activeElement!.dispatchEvent(event)
    await editor.pending
    expect(event.defaultPrevented).toBe(true)
    expect(document.activeElement).toBe(status)
    expect(requests).toHaveLength(count)
    expect(await readFile(path)).toEqual(bytes)
    expect(sessionStorage.getItem(key)).toBe(stored)
  }
})

it.each([
  ["doesn't", 'doesn’t'],
  ['"draft"', '“draft”'],
  ['first--last', 'first—last'],
  ['first---last', 'first–last'],
  ['wait...', 'wait…'],
  ['**early draft**', original],
])('keeps the draft and explains a refused selection rendered as %s → %s', async (raw, rendered) => {
  const bytes = Buffer.from(source.replace(original, raw))
  await writeFile(path, bytes)
  await load()
  document.querySelectorAll('p')[1].textContent = 'An ' + rendered + ' here.'
  await draft('my revision', rendered)
  await click('preview')
  expect(requests).toEqual(['prepare'])
  expect((await vi.mocked(fetch).mock.results[0].value).status).toBe(422)
  expect(button('save').hidden).toBe(true)
  expect(controls.querySelector('[data-rv-diff]')!.textContent).toContain('my revision')
  expect(JSON.parse(sessionStorage.getItem(sessionStorage.key(0)!)!)).toMatchObject({
    kind: 'draft', oldText: rendered, newText: 'my revision',
  })
  const message = controls.querySelector('[role=status]')!.textContent
  await click('copy')
  expect(controls.querySelector('textarea')?.value).toBe('my revision')
  expect(await readFile(path)).toEqual(bytes)
  if (rendered === original) {
    expect(message).toBe('Choose plain text in one paragraph and use plain text for the replacement.')
  } else {
    expect(message).toContain('typographic punctuation that may differ from the source file')
    expect(message).toContain('Choose Copy draft, then Cancel, and select a phrase without it.')
  }
})

it('does not suggest Cancel when a saved reversal has no draft controls', async () => {
  await draft('isn’t ready')
  await click('preview')
  await click('save')
  await writeFile(path, source)
  await click('undo')
  await click('retry')
  expect(requests).toEqual(['prepare', 'apply', 'apply', 'prepare'])
  expect(button('cancel').hidden).toBe(true)
  expect(controls.querySelector('[role=status]')!.textContent).not.toContain('Cancel')
})

async function completeSwap(from: 'preview' | 'save' | 'undo' | 'retry') {
  await draft('final draft')
  if (from !== 'preview') await click('preview')
  if (from === 'undo' || from === 'retry') {
    await click('save')
    const key = sessionStorage.key(0)!
    const receipt = JSON.parse(sessionStorage.getItem(key)!)
    receipt.inverse.proof = '0'.repeat(64)
    sessionStorage.setItem(key, JSON.stringify(receipt))
    await load()
    if (from === 'retry') await click('undo')
  }
  vi.advanceTimersByTime(1000)
  const pending = pointerClick(from)
  expect(pending).toBeDefined()
  // Let the request outlast any guard measured from the first click.
  if (from === 'save') vi.advanceTimersByTime(5000)
  await pending
  expect(editor.pending).toBeUndefined()
}

const swaps = [
  ['preview', 'save'],
  ['save', 'accept'],
  ['undo', 'retry'],
  ['undo', 'accept'],
  ['retry', 'save'],
  ['retry', 'accept'],
] as const

for (const detail of [2, 1]) {
  for (const next of ['pointer', 'keyboard']) {
    it.each(swaps)(`guards %s → %s (detail ${detail}), allows ${next}`, async (from, to) => {
      await completeSwap(from)
      const bytes = await readFile(path)
      const key = sessionStorage.key(0)!
      const stored = sessionStorage.getItem(key)!
      expect(JSON.parse(stored).kind).toBe(from === 'preview' ? 'draft' : 'saved')
      const count = requests.length
      const panel = controls.outerHTML
      vi.advanceTimersByTime(120)
      await pointerClick(to, detail)
      expect(requests).toHaveLength(count)
      expect(await readFile(path)).toEqual(bytes)
      expect(sessionStorage.getItem(key)).toBe(stored)
      expect(controls.outerHTML).toBe(panel)
      expect(button(to).style.pointerEvents).toBe('none')
      expect(button(to).hasAttribute('aria-disabled')).toBe(false)

      if (next === 'pointer') {
        vi.advanceTimersByTime(1000)
        expect(button(to).style.pointerEvents).not.toBe('none')
        await pointerClick(to)
      } else {
        button(to).focus()
        expect(document.activeElement).toBe(button(to))
        await click(to)
      }
      expect(requests).toHaveLength(count + (to === 'accept' ? 0 : 1))
      if (to === 'retry') {
        expect(button('save').hidden).toBe(false)
        expect(controls.textContent).toContain('Review the reversal.')
      } else if (from === 'preview') {
        expect(await readFile(path, 'utf8')).toBe(source.replace(original, 'final draft'))
        expect(button('undo').hidden).toBe(false)
      } else {
        expect(controls.hidden).toBe(true)
        expect(sessionStorage.length).toBe(0)
        expect(await readFile(path)).toEqual(to === 'save' ? Buffer.from(source) : bytes)
      }
    })
  }
}

it('ignores a press begun before the response and released after the guard expires', async () => {
  await draft()
  vi.advanceTimersByTime(1000)
  const pending = pointerClick('preview')
  button('preview').dispatchEvent(new Event('pointerdown', { bubbles: true }))
  await pending
  vi.advanceTimersByTime(1000)
  await pointerClick('save')
  expect(requests).toEqual(['prepare'])
  expect(await readFile(path)).toEqual(Buffer.from(source))
  button('save').dispatchEvent(new Event('pointerdown', { bubbles: true }))
  await pointerClick('save')
  expect(requests).toEqual(['prepare', 'apply'])
})

it.each(['edit', 'revise'] as const)('guards Preview and Cancel after %s', async (action) => {
  if (action === 'edit') select()
  else {
    await draft()
    await click('preview')
  }
  vi.advanceTimersByTime(1000)
  await pointerClick(action)
  const input = document.querySelector('[role=textbox]')!
  const count = requests.length
  await pointerClick('preview')
  expect(requests).toHaveLength(count)
  await pointerClick('cancel')
  expect(input.isConnected).toBe(true)
  vi.advanceTimersByTime(1000)
  await pointerClick('cancel')
  expect(controls.hidden).toBe(true)
})

it('tracks the 500 ms pointer guards of both the detached and reloaded editors', async () => {
  await draft()
  const previous = button('preview')
  await load()
  const current = button('preview')
  expect(previous.isConnected).toBe(false)
  vi.advanceTimersByTime(499)
  expect(vi.getTimerCount()).toBe(2)
  expect(previous.style.pointerEvents).toBe('none')
  expect(current.style.pointerEvents).toBe('none')
  vi.advanceTimersByTime(1)
  expect(previous.style.pointerEvents).toBe('')
  expect(current.style.pointerEvents).toBe('')
  expect(vi.getTimerCount()).toBe(0)
})

it('clears the pointer timer when Cancel closes the editor before any requests', async () => {
  await draft()
  vi.advanceTimersByTime(1)
  expect(vi.getTimerCount()).toBe(1)
  await click('cancel')
  vi.advanceTimersByTime(1)
  expect(vi.getTimerCount()).toBe(0)
})

it.each(['reload', 'Edit again'])('selects a fresh phrase and puts the caret at the end after %s', async (step) => {
  select()
  await click('edit')
  expect(document.getSelection()!.toString()).toBe(original)
  const input = document.querySelector('[role=textbox]')!
  input.textContent = replacement
  input.dispatchEvent(new Event('input'))
  if (step === 'reload') await load()
  else {
    await click('preview')
    await click('revise')
  }
  const current = document.querySelector('[role=textbox]')!
  const caret = document.getSelection()!.getRangeAt(0)
  expect(caret.collapsed).toBe(true)
  expect(current.contains(caret.startContainer)).toBe(true)
  const prefix = caret.cloneRange()
  prefix.setStart(current, 0)
  expect(prefix.toString()).toBe(replacement)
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

it.each(['stale receipt', 'moved phrase'])('reveals the conflict and focuses Copy for a %s', async (reason) => {
  await draft()
  if (reason === 'stale receipt') {
    await click('preview')
    await click('save')
    await writeFile(path, source + '\nNew text.\n')
  } else {
    await writeFile(path, source.replace(original, 'moved ' + original))
  }
  await load()
  expect(button('undo').hidden).toBe(true)
  expect(button('copy').hidden).toBe(false)
  expect(requests).toEqual(reason === 'stale receipt' ? ['prepare', 'apply'] : [])
  expect(document.activeElement).toBe(button('copy'))
  expect(controls.scrollIntoView).toHaveBeenCalledWith(expect.objectContaining({ block: 'start' }))
  expect(controls.style.scrollMarginTop).toContain('--header-spacer-height')
})
