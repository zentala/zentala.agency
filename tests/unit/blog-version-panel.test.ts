// @vitest-environment jsdom
import React from 'react'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import BlogVersionPanel from '@/components/react-stuff/dev/blog-version-panel/BlogVersionPanel'

// Exercise the panel and timeline without replacing the post or opening a native dialog.
vi.mock('@/components/react-stuff/dev/blog-version-panel/SnapshotView', () => ({
  SnapshotView: () => null,
}))
vi.mock('@/components/react-stuff/dev/blog-version-panel/DiffDialog', () => ({
  DiffDialog: ({ open, onSwap }: { open: boolean; onSwap: () => void }) =>
    open ? React.createElement('button', { onClick: onSwap }, 'Swap') : null,
}))

const page = '/blog/example/?view=full&tag=a%20b'
const state = { blogEditRecovery: 'example', scroll: { top: 350 } }
const entries = ['aaaa', 'bbbb', 'cccc'].map((sha) => ({
  sha,
  shortSha: sha,
  message: sha,
  date: '2026-01-01',
  percentChanged: 10,
  linesAdded: 1,
  linesRemoved: 0,
  isMajor: false,
}))

beforeEach(() => {
  vi.stubGlobal('React', React)
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ entries }) }))
})

afterEach(() => {
  cleanup()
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
  fireEvent.click(screen.getByText('Swap'))
  expectLocation('#diff=cccc..bbbb')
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
  fireEvent.click(screen.getByText('Cancel diff'))
  history.replaceState(state, '', page + '#another-section')
  fireEvent.click(rows[0])
  expectLocation('#another-section')
})
