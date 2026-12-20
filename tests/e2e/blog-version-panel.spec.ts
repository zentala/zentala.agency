import { test, expect, type Page } from '@playwright/test'

const POST_URL = '/blog/autonomous-agents-on-backstage'

async function openPanel(page: Page) {
  await page.goto(POST_URL)
  await page.getByRole('button', { name: 'Expand blog version panel' }).click()
}

test.describe('Blog Version Panel', () => {
  test('panel mounts on blog post in dev', async ({ page }) => {
    await page.goto(POST_URL)
    const panel = page.locator(
      '[aria-label="Blog version history"], [aria-label="Expand blog version panel"]',
    )
    await expect(panel.first()).toBeVisible({ timeout: 15_000 })
  })

  test('timeline shows at least one entry', async ({ page }) => {
    await openPanel(page)
    const rows = page.locator('[role="listitem"][data-sha]')
    await expect(rows.first()).toBeVisible({ timeout: 20_000 })
    expect(await rows.count()).toBeGreaterThan(0)
  })

  for (const width of [390, 1280]) {
    test(`keyboard access above other dev controls at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 })
      await page.goto(POST_URL)
      const trigger = page.getByRole('button', { name: 'Expand blog version panel' })
      const panel = page.getByLabel('Blog version history')
      const collapse = page.getByRole('button', { name: 'Collapse blog version panel' })
      await expect(trigger).toBeVisible({ timeout: 15_000 })
      await trigger.focus()
      await expect(trigger).toHaveCSS('outline-style', 'solid')
      for (const control of [trigger, panel]) {
        const box = (await control.boundingBox())!
        expect(box.x).toBeLessThan(width / 2)
        expect(box.x + box.width).toBeLessThanOrEqual(width)
        expect(box.y).toBeGreaterThan(0)
        expect(box.y + box.height).toBeLessThan(844 - 100)
        for (const selector of ['[data-vsw]', '#zentala-chat-iframe', '[data-agentation-toolbar]', '#dev-toolbar-root']) {
          const tool = page.locator(selector).first()
          if (await tool.isVisible()) {
            const other = (await tool.boundingBox())!
            expect(box.y + box.height <= other.y || box.x + box.width <= other.x, selector).toBe(true)
          }
        }
        if (control === trigger) {
          await trigger.press('Enter')
          await expect(collapse).toBeFocused()
        }
      }
      await page.keyboard.press('Control+h')
      await expect(trigger).toBeFocused()
      await page.keyboard.press('Space')
      await expect(collapse).toBeFocused()
      await collapse.click()
      await page.keyboard.press('Control+h')
      await expect(panel).toBeVisible()
    })
  }

  test('clicking a non-HEAD SHA enters snapshot mode and writes URL hash', async ({ page }) => {
    await openPanel(page)
    const rows = page.locator('[role="listitem"][data-sha]')
    await expect(rows.first()).toBeVisible({ timeout: 20_000 })
    // Skip first row (HEAD = live restore); click second
    const secondRow = rows.nth(1)
    const sha = await secondRow.getAttribute('data-sha')
    expect(sha).toBeTruthy()
    await secondRow.click()
    const article = page.locator('#post-content')
    await expect(article).toHaveAttribute('data-snapshot-sha', sha!, { timeout: 15_000 })
    expect(page.url()).toContain(`#v=${sha}`)
  })

  test('snapshot mode replaces article body, restores when clicking HEAD row', async ({ page }) => {
    await openPanel(page)
    const rows = page.locator('[role="listitem"][data-sha]')
    await expect(rows.first()).toBeVisible({ timeout: 20_000 })
    const originalText = await page.locator('#post-content').innerText()
    // Click a non-HEAD row (second one) to enter snapshot mode
    await rows.nth(1).click()
    await expect(page.locator('#post-content')).toHaveAttribute('data-snapshot-sha', /.+/, {
      timeout: 15_000,
    })
    // Click HEAD row to restore
    await rows.first().click()
    await expect(page.locator('#post-content')).not.toHaveAttribute('data-snapshot-sha', /.+/)
    const restored = await page.locator('#post-content').innerText()
    expect(restored).toBe(originalText)
  })

  test('diff dialog opens with two-pick selection', async ({ page }) => {
    await openPanel(page)
    const rows = page.locator('[role="listitem"][data-sha]')
    await expect(rows.first()).toBeVisible({ timeout: 20_000 })
    await page.getByRole('button', { name: /Compare/ }).click()
    await rows.nth(0).click()
    await rows.nth(1).click()
    const dialog = page.locator('dialog[open]')
    await expect(dialog).toBeVisible({ timeout: 15_000 })
    await expect(dialog.getByText('Open on GitHub')).toBeVisible()
    await dialog.getByRole('button', { name: /Close/ }).click()
    await expect(page.locator('dialog[open]')).toHaveCount(0)
  })

  test('history endpoint returns valid JSON in dev', async ({ request }) => {
    const res = await request.get(`/api/dev/history/blog/autonomous-agents-on-backstage.json`)
    expect(res.status()).toBe(200)
    const body = await res.json()
    expect(body.collection).toBe('blog')
    expect(Array.isArray(body.entries)).toBe(true)
    expect(body.entries.length).toBeGreaterThan(0)
    expect(body.entries[0]).toHaveProperty('sha')
    expect(body.entries[0]).toHaveProperty('shortSha')
    expect(body.entries[0]).toHaveProperty('isMajor')
  })

  test('version endpoint returns body + html for a real SHA', async ({ request }) => {
    const histRes = await request.get(`/api/dev/history/blog/autonomous-agents-on-backstage.json`)
    const hist = await histRes.json()
    const sha = hist.entries[0].sha as string
    const verRes = await request.get(
      `/api/dev/version/blog/autonomous-agents-on-backstage/${sha}.json`,
    )
    expect(verRes.status()).toBe(200)
    const body = await verRes.json()
    expect(body.sha).toBe(sha)
    expect(typeof body.body).toBe('string')
    expect(typeof body.html).toBe('string')
    expect(body.html.length).toBeGreaterThan(0)
  })

  test('invalid collection returns 400', async ({ request }) => {
    const res = await request.get('/api/dev/history/secrets/foo.json')
    expect(res.status()).toBe(400)
  })

  test('invalid slug returns 400', async ({ request }) => {
    const res = await request.get('/api/dev/history/blog/Bad Slug.json')
    expect([400, 404]).toContain(res.status())
  })
})
