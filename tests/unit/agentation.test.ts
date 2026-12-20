// @vitest-environment jsdom
import React from 'react'
import { createRoot } from 'react-dom/client'
import { act } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { mount } from '@/components/react-stuff/dev/agentation/mount'

vi.mock('react-dom/client', { spy: true })

beforeEach(() => {
  // Vitest compiles JSX without Astro's React plugin.
  vi.stubGlobal('React', React)
  // Observe requests without establishing a session or starting its event stream.
  vi.stubGlobal('fetch', vi.fn(() => new Promise(() => {})))
})

afterEach(() => {
  const root = vi.mocked(createRoot).mock.results[0]?.value
  act(() => root?.unmount())
  document.body.replaceChildren()
  vi.clearAllMocks()
  vi.unstubAllGlobals()
})

it('mounts the local review toolbar once without probing the sync backend', async () => {
  await act(async () => {
    mount(false)
    mount(false)
  })
  const toolbars = document.querySelectorAll('agentation-toolbar')
  expect(toolbars).toHaveLength(1)
  expect(toolbars[0].shadowRoot?.querySelector('[data-agentation-toolbar]')).toBeTruthy()
  expect(fetch).not.toHaveBeenCalled()
})

it('uses the same-origin proxy for synchronized review', async () => {
  await act(async () => mount(true))
  expect(fetch).toHaveBeenCalledWith('/__agentation/health')
  expect(fetch).toHaveBeenCalledWith('/__agentation/sessions', expect.objectContaining({ method: 'POST' }))
})
