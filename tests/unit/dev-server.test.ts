import { afterEach, expect, it, vi } from 'vitest'

async function loadConfig(platform: NodeJS.Platform, env: NodeJS.ProcessEnv = {}) {
  vi.resetModules()
  vi.stubGlobal('process', Object.create(process, {
    platform: { value: platform },
    env: { value: env },
  }))
  return (await import('../../astro.config.mjs')).default
}

afterEach(() => vi.unstubAllGlobals())

const direct = { DEV_LAN_HOST: 'workstation', PORT: '4321' }

it('lets Vite use the page origin on Linux even with direct connection settings', async () => {
  const config = await loadConfig('linux', direct)
  expect(config.vite.server.hmr).toEqual({ overlay: false })
})

it('keeps direct WebSocket connections on Windows with or without LAN settings', async () => {
  const config = await loadConfig('win32', direct)
  expect(config.vite.server.hmr).toEqual({ overlay: false, host: 'workstation', clientPort: 4321 })
  const local = await loadConfig('win32')
  expect(local.vite.server.hmr).toEqual({ overlay: false, host: 'localhost', clientPort: 4300 })
})

it.each([false, true])('matches the injected toolbar to the sync proxy (sync = %s)', async (sync) => {
  const config = await loadConfig('linux', {
    PUBLIC_AGENTATION_REVIEW: '1',
    AGENTATION_MCP_AUTH_TOKEN: sync ? 'test-only' : undefined,
  })
  const review = config.integrations.find((integration) => integration.name === 'agentation-review')
  const injectScript = vi.fn()
  review.hooks['astro:config:setup']({ command: 'dev', injectScript })
  expect(injectScript).toHaveBeenCalledWith('page', expect.stringContaining(`mount(${sync})`))
  expect(Boolean(config.vite.server.proxy?.['/__agentation'])).toBe(sync)
})

it('keeps the widget and proxy off unless review is enabled', async () => {
  const config = await loadConfig('linux', { AGENTATION_MCP_AUTH_TOKEN: 'test-only' })
  const review = config.integrations.find((integration) => integration.name === 'agentation-review')
  const injectScript = vi.fn()
  review.hooks['astro:config:setup']({ command: 'dev', injectScript })
  expect(injectScript).not.toHaveBeenCalled()
  expect(config.vite.server.proxy).toBeUndefined()
})
