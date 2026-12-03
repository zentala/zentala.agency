// @vitest-environment jsdom
import { PassThrough } from 'node:stream'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { buildBoard, parseDecide, type SavedAnswer, type CheckedAnswer } from '@internal/decide-board/core'
import { handleAnswersRequest } from '@/lib/admin/answers-handler'
import { afterEach, expect, it, vi } from 'vitest'

afterEach(() => {
  vi.unstubAllGlobals()
  document.body.innerHTML = ''
})

it('saves only edited cards and ignores controls outside the board', async () => {
  document.body.innerHTML = `
    <div data-action="save"><button>Outside save</button></div>
    <div data-decision-id="OUT"><textarea>outside</textarea></div>
    <div data-decide-board>
      <div data-board-endpoint="/__admin/answers">
        <div data-decision-id="T-1" data-saved-choice="A" data-saved-note="old note">
          <input type="radio" checked value="A"><textarea>  old note  </textarea>
        </div>
        <div data-decision-id="T-2" data-saved-choice="" data-saved-note="former choice note">
          <input type="radio" value="A"><textarea>former choice note</textarea>
        </div>
        <div data-decision-id="T-3" data-saved-choice="" data-saved-note="">
          <textarea>new note</textarea>
        </div>
        <span data-board-status></span><div data-action="save"><button>Save</button></div>
      </div>
    </div>`
  const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ ok: true, saved: 1 }) })
  vi.stubGlobal('fetch', fetchMock)
  vi.resetModules()
  await import('../../../packages/decide-board/src/client/actions')
  expect(document.querySelector('[data-decision-id="T-1"]')?.hasAttribute('data-changed')).toBe(false)
  expect(document.querySelector('[data-decision-id="T-2"]')?.hasAttribute('data-changed')).toBe(false)
  ;(document.querySelector('[data-action="save"] button') as HTMLButtonElement).click()
  expect(fetchMock).not.toHaveBeenCalled()
  ;(document.querySelector('[data-decide-board] [data-action="save"] button') as HTMLButtonElement).click()
  await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledOnce())
  expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ answers: [{ id: 'T-3', choice: null, note: 'new note' }] })
  expect(document.querySelector('[data-decision-id="OUT"]')?.hasAttribute('data-changed')).toBe(false)
})

it('uses only the board fallback when clipboard access fails', async () => {
  document.body.innerHTML = `
    <textarea data-copy-text id="decoy">host text</textarea>
    <div data-decide-board>
      <div data-decision-id="T-1" data-saved-choice="" data-saved-note="">
        <textarea>my answer</textarea>
      </div>
      <span data-board-status></span>
      <div data-copy-fallback hidden><textarea data-copy-text></textarea></div>
      <div data-action="copy"><button>Copy</button></div>
    </div>`
  vi.stubGlobal('isSecureContext', true)
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: vi.fn().mockRejectedValue(new Error('blocked')) } })
  const execCommand = vi.fn().mockReturnValue(false)
  Object.defineProperty(document, 'execCommand', { configurable: true, value: execCommand })
  vi.resetModules()
  await import('../../../packages/decide-board/src/client/actions')
  const decoy = document.querySelector<HTMLTextAreaElement>('#decoy')!
  const fallback = document.querySelector<HTMLTextAreaElement>('[data-decide-board] [data-copy-text]')!
  ;(document.querySelector('[data-action="copy"] button') as HTMLButtonElement).click()
  await vi.waitFor(() => expect(fallback.value).toContain('my answer'))
  expect(decoy.value).toBe('host text')
  expect(document.activeElement).toBe(fallback)
  expect(document.activeElement).not.toBe(decoy)
  Reflect.deleteProperty(navigator, 'clipboard')
  Reflect.deleteProperty(document, 'execCommand')
})

it('counts saved asked IDs once across retries, edits and deferred answers', async () => {
  const label = '2 do podjęcia, z odpowiedzią: '
  document.body.innerHTML = `
    <div data-decide-board>
      <p data-answered-total>1</p>
      <header><h2>New answers</h2><p id="first">${label}0</p></header>
      <div data-group-count-label="${label}">
        <div data-decision-id="A"><textarea>note only</textarea></div>
        <div data-decision-id="B"><input type="radio" checked value="B"></div>
      </div>
      <header><p id="second">${label}1</p></header>
      <div data-group-count-label="${label}">
        <div data-decision-id="C" data-initially-answered><textarea></textarea></div>
        <div data-decision-id="D"><textarea></textarea></div>
      </div>
      <details><div data-decision-id="E"><textarea>deferred</textarea></div></details>
      <span data-board-status></span><button data-action="save">Save</button>
    </div>`
  const success = (saved: number) => ({ ok: true, json: async () => ({ ok: true, saved }) })
  const fetchMock = vi.fn()
    .mockResolvedValueOnce({ ok: false, json: async () => ({ ok: false, error: 'failed' }) })
    .mockResolvedValueOnce(success(3))
    .mockResolvedValueOnce(success(2))
  vi.stubGlobal('fetch', fetchMock)
  vi.resetModules()
  await import('../../../packages/decide-board/src/client/actions')

  const counts = () => ['[data-answered-total]', '#first', '#second'].map(
    (selector) => document.querySelector(selector)?.textContent,
  )
  const save = () => document.querySelector<HTMLButtonElement>('[data-action="save"]')!.click()
  const status = document.querySelector('[data-board-status]')!
  window.dispatchEvent(new Event('pageshow'))
  expect(counts()).toEqual(['1', label + '0', label + '1'])
  save()
  await vi.waitFor(() => expect(status.textContent).toContain('Nie zapisano'))
  expect(counts()).toEqual(['1', label + '0', label + '1'])

  save()
  await vi.waitFor(() => expect(status.textContent).toContain('Zapisano 3'))
  expect(counts()).toEqual(['3', label + '2', label + '1'])
  document.querySelector<HTMLTextAreaElement>('[data-decision-id="A"] textarea')!.value = 'edited'
  document.querySelector<HTMLTextAreaElement>('[data-decision-id="C"] textarea')!.value = 'legacy edit'
  save()
  await vi.waitFor(() => expect(status.textContent).toContain('Zapisano 2'))
  expect(counts()).toEqual(['3', label + '2', label + '1'])
})

it('keeps both drafts on a short receipt and advances all counters on a confirmed retry', async () => {
  const label = '2 do podjęcia, z odpowiedzią: '
  document.body.innerHTML = `
    <div data-decide-board>
      <h2><span data-answered-total>0</span></h2><p data-answered-total>0</p>
      <header><p>${label}0</p></header>
      <div data-group-count-label="${label}">
        <div data-decision-id="A"><textarea>first</textarea><span data-status></span></div>
        <div data-decision-id="B"><textarea>second</textarea><span data-status></span></div>
      </div>
      <span data-board-status></span><button data-action="save">Save</button>
    </div>`
  const fetchMock = vi.fn().mockImplementationOnce(async () => Response.json({ ok: true, saved: 1 }))
    .mockImplementationOnce(async () => Response.json({ ok: true, saved: 2 }))
  vi.stubGlobal('fetch', fetchMock)
  vi.resetModules()
  await import('../../../packages/decide-board/src/client/actions')
  const save = () => document.querySelector<HTMLButtonElement>('button')!.click()
  const counts = () => [...document.querySelectorAll('[data-answered-total], header p')].map((el) => el.textContent)
  const status = document.querySelector('[data-board-status]')!
  save()
  await vi.waitFor(() => expect(status.textContent).toContain('1 z 2'))
  expect(counts()).toEqual(['0', '0', label + '0'])
  expect(document.querySelectorAll('[data-changed]')).toHaveLength(2)
  expect([...document.querySelectorAll('[data-status]')].map(el => el.textContent)).toEqual(['', ''])

  save()
  const first = document.querySelector<HTMLTextAreaElement>('textarea')!
  first.value = 'edited during retry'
  first.dispatchEvent(new Event('input', { bubbles: true }))
  await vi.waitFor(() => expect(status.textContent).toContain('Zapisano 2'))
  expect(fetchMock.mock.calls[1][1].body).toBe(fetchMock.mock.calls[0][1].body)
  expect(counts()).toEqual(['2', '2', label + '2'])
  expect(first.value).toBe('edited during retry')
  expect(first.parentElement?.dataset.savedNote).toBe('first')
  expect([...document.querySelectorAll<HTMLElement>('[data-changed]')].map(el => el.dataset.decisionId)).toEqual(['A'])
})

it('retries only unresolved drafts after a partial writer returns the stored values', async () => {
  document.body.innerHTML = `
    <section><h2><span id="host-total" data-answered-total>0</span></h2></section>
    <div data-decide-board data-external-total-id="host-total">
      <p data-answered-total>0</p>
      <header>Group: 0</header><div data-group-count-label="Group: ">
        <div data-decision-id="A"><textarea>first</textarea></div>
        <div data-decision-id="B"><textarea>second</textarea></div>
      </div>
      <span data-board-status></span><button data-action="save">Save</button>
    </div>`
  document.body.insertAdjacentHTML('beforeend', `
    <aside><span id="other-host-total" data-answered-total>7</span>
      <div data-decide-board data-external-total-id="other-host-total"><p data-answered-total>7</p></div>
      <p data-answered-total>99</p>
    </aside>`)
  const parsed = parseDecide('- [ ] 2026-01-01 · A: First\n- [ ] 2026-01-01 · B: Second')
  const history: SavedAnswer[] = []
  const reader = {
    readDecisions: () => ({ ...parsed, missing: false, path: 'fixture' }),
    readAnswers: () => history,
    appendAnswers: (answers: CheckedAnswer[]) => {
      history.push({ ...answers[answers.length - 1], at: '2026-01-01T12:00:00Z' })
      return 1
    },
  }
  const fetchMock = vi.fn(async (_url: string, init: RequestInit) => {
    const stream = new PassThrough()
    const req = Object.assign(stream, { method: init.method, headers: { 'content-type': 'application/json' } })
    let body = ''
    const res = { setHeader() {}, end(text: string) { body = text } }
    const handling = handleAnswersRequest(req as unknown as IncomingMessage, res as unknown as ServerResponse, reader)
    stream.end(init.body)
    await handling
    return new Response(body)
  })
  vi.stubGlobal('fetch', fetchMock)
  vi.resetModules()
  await import('../../../packages/decide-board/src/client/actions')
  const save = () => document.querySelector<HTMLButtonElement>('button')!.click()
  const counts = () => [...document.querySelectorAll('[data-answered-total], header')].map(el => el.textContent)
  const status = document.querySelector('[data-board-status]')!
  save()
  await vi.waitFor(() => expect(status.textContent).toContain('1 z 2'))
  expect(counts()).toEqual(['1', '1', 'Group: 1', '7', '7', '99'])
  expect([...document.querySelectorAll<HTMLElement>('[data-changed]')].map(el => el.dataset.decisionId)).toEqual(['A'])
  save()
  await vi.waitFor(() => expect(status.textContent).toContain('Zapisano 1: A'))
  expect(JSON.parse(String(fetchMock.mock.calls[1][1].body)).answers).toEqual([{ id: 'A', choice: null, note: 'first' }])
  expect(history.map(({ id }) => id)).toEqual(['B', 'A'])
  expect(buildBoard(parsed.items, reader.readAnswers()).answeredCount).toBe(2)
  expect(counts()).toEqual(['2', '2', 'Group: 2', '7', '7', '99'])
})
