// @vitest-environment jsdom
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
