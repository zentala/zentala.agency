// @vitest-environment jsdom
import React from 'react'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import BlogVersionPanel from '@/components/react-stuff/dev/blog-version-panel/BlogVersionPanel'

const page = '/blog/example/?view=full&tag=a%20b'
const state = { blogEditRecovery: 'example', scroll: { top: 350 } }
const entries = ['aaaa', 'bbbb', 'cccc'].map((sha) => ({
  sha,
  shortSha: sha,
  message: sha,
  date: sha === 'bbbb' ? '2026-04-02' : '2026-04-01',
  percentChanged: 10,
  linesAdded: 1,
  linesRemoved: 0,
  isMajor: false,
}))

beforeEach(() => {
  vi.stubGlobal('React', React)
  // jsdom has no modal dialog methods. Keep the real dialog and diff renderer.
  Object.defineProperties(HTMLDialogElement.prototype, {
    showModal: { configurable: true, value() { this.open = true } },
    close: { configurable: true, value() { this.open = false } },
  })
  vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    const sha = url.split('/').pop()!.split('.')[0]
    const payload = url.includes('/history/')
      ? { entries, repoUrl: 'https://example.org/repo' }
      : { sha, body: `Revision ${sha}\n`, html: `<p>Revision ${sha}</p>`, frontmatter: {}, warnings: [] }
    return { ok: true, json: async () => payload }
  }))
})

afterEach(() => {
  cleanup()
  Reflect.deleteProperty(HTMLDialogElement.prototype, 'showModal')
  Reflect.deleteProperty(HTMLDialogElement.prototype, 'close')
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  localStorage.removeItem('blog-version-panel:collapsed')
  history.replaceState(null, '', '/')
})

async function openPanel(hash: string) {
  history.replaceState(state, '', page + hash)
  const replace = vi.spyOn(history, 'replaceState')
  render(React.createElement(BlogVersionPanel, { collection: 'blog', slug: 'example' }))
  fireEvent.click(screen.getByRole('button', { name: 'Expand blog version panel' }))
  const rows = await screen.findAllByRole('listitem')
  return { rows, replace }
}

function expectLocation(hash: string) {
  expect(location.pathname + location.search + location.hash).toBe(page + hash)
  expect(history.state).toEqual(state)
}

it.each(['#lower-section', '#other=value', '#v=notes', '#diff=abcd', ''])(
  'leaves the current history entry untouched without a selection (%s)',
  async (hash) => {
    const { replace } = await openPanel(hash)
    expectLocation(hash)
    fireEvent.click(screen.getByText('Compare…'))
    fireEvent.click(screen.getByText('Cancel diff'))
    expect(replace).not.toHaveBeenCalled()
  },
)

it('restores a snapshot, switches versions and clears only the panel fragment', async () => {
  const { rows, replace } = await openPanel('#v=bbbb')
  expect(rows[1].dataset.selected).toBe('true')
  expect(replace).not.toHaveBeenCalled()
  fireEvent.click(rows[2])
  expectLocation('#v=cccc')
  fireEvent.click(rows[0])
  expectLocation('')
})

it('keeps the current history state even when it changes after mount', async () => {
  const { rows } = await openPanel('')
  const updated = { scroll: { top: 800 } }
  history.replaceState(updated, '')
  fireEvent.click(rows[1])
  expect(history.state).toEqual(updated)
  history.replaceState(state, '')
  fireEvent.click(rows[0])
  expectLocation('')
})

it('restores a comparison, swaps the picks and returns to a single revision', async () => {
  const { rows, replace } = await openPanel('#diff=bbbb..cccc')
  expect(replace).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button', { name: /Swap/ }))
  expectLocation('#diff=cccc..bbbb')
  fireEvent.click(screen.getByLabelText('Close diff'))
  fireEvent.click(screen.getByText('Cancel diff'))
  expectLocation('#v=cccc')
  fireEvent.click(rows[0])
  expectLocation('')
})

it('selects both revisions and preserves a newer section link when clearing', async () => {
  const { rows } = await openPanel('#lower-section')
  fireEvent.click(screen.getByText('Compare…'))
  fireEvent.click(rows[1])
  expectLocation('#v=bbbb')
  fireEvent.click(rows[2])
  expectLocation('#diff=bbbb..cccc')
  fireEvent.click(screen.getByLabelText('Close diff'))
  fireEvent.click(screen.getByText('Cancel diff'))
  history.replaceState(state, '', page + '#another-section')
  fireEvent.click(rows[0])
  expectLocation('#another-section')
})

it('starts with a native control and keeps the shortcut and focus working both ways', async () => {
  render(React.createElement(BlogVersionPanel, { collection: 'blog', slug: 'example' }))
  const trigger = screen.getByLabelText('Expand blog version panel')
  expect(trigger).toBeInstanceOf(HTMLButtonElement)
  expect(trigger.getAttribute('type')).toBe('button')
  fireEvent.click(trigger)
  await screen.findAllByRole('listitem')
  expect(document.activeElement).toBe(screen.getByLabelText('Collapse blog version panel'))
  fireEvent.keyDown(window, { key: 'h', ctrlKey: true })
  expect(document.activeElement).toBe(screen.getByLabelText('Expand blog version panel'))
  fireEvent.keyDown(window, { key: 'h', ctrlKey: true })
  expect(screen.getByLabelText('Blog version history')).toBeTruthy()
})

async function expectComparison(a: string, b: string) {
  await waitFor(() => {
    const sides = document.querySelectorAll('dialog[open] .d2h-file-side-diff')
    expect(sides).toHaveLength(2)
    expect(sides[0].querySelector('.d2h-del .d2h-code-line-ctn')?.textContent).toBe(`Revision ${a}`)
    expect(sides[1].querySelector('.d2h-ins .d2h-code-line-ctn')?.textContent).toBe(`Revision ${b}`)
  })
  expect(document.querySelector('dialog .d2h-file-name')?.textContent).toBe('example')
  expect(Array.from(document.querySelectorAll('dialog header code'), (el) => el.textContent)).toEqual([a, b])
  expect(screen.getByRole('link', { name: /Open on GitHub/ }).getAttribute('href'))
    .toBe(`https://example.org/repo/compare/${a}..${b}`)
  expectLocation(`#diff=${a}..${b}`)
}

it('uses selection order for both sides, removes stale rows on swap and restores on reload', async () => {
  await openPanel('#diff=cccc..bbbb')
  await expectComparison('cccc', 'bbbb')
  fireEvent.click(screen.getByRole('button', { name: /Swap/ }))
  expect(document.querySelector('dialog .d2h-file-side-diff')).toBeNull()
  await expectComparison('bbbb', 'cccc')
  cleanup()
  render(React.createElement(BlogVersionPanel, { collection: 'blog', slug: 'example' }))
  await expectComparison('bbbb', 'cccc')
})

it('shows the newer revision on the left when picked first', async () => {
  const { rows } = await openPanel('#lower-section')
  fireEvent.click(screen.getByText('Compare…'))
  fireEvent.click(rows[1])
  fireEvent.click(rows[2])
  await expectComparison('bbbb', 'cccc')
})
