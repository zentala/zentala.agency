import { expect, test, type Page } from '@playwright/test'
import { build } from 'esbuild'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { actions } from '../../src/components/dev/blog-edit/actions'
import { createBlogEditor, EditError } from '../../src/lib/dev/blog-edit/writeFile'
import { fileVersion } from '../../src/lib/dev/blog-edit/sourceFile'

const slug = 'synthetic-blog-edit'
const original = 'My first draft is ready.'
const edited = 'My second draft is ready.'
const url = `/blog/${slug}/`

test('the production post has no editor', async ({ page }) => {
  await page.goto('/blog/devex-purpose/')
  await expect(page.locator('#post-content')).toBeVisible()
  await expect(page.locator('[data-blog-edit], script[src*="dev/blog-edit"]')).toHaveCount(0)
})

// The critical suite runs against production preview. Intercept a synthetic post
// and its requests in this browser only. No dev service or repository post is written.
async function fixture(page: Page, root: string) {
  const path = join(root, 'src/content/blog', slug + '.md')
  await mkdir(dirname(path), { recursive: true })
  await writeFile(path, original)
  const editor = createBlogEditor(root)
  const bundle = await build({
    entryPoints: ['src/components/dev/blog-edit/index.ts', 'src/components/dev/blog-edit/recover.ts'],
    outdir: 'blog-edit',
    define: { 'import.meta.hot': 'window.hot' },
    write: false,
    bundle: true,
    format: 'esm',
  })
  const script = (name: string) => bundle.outputFiles.find((file) => file.path.endsWith(name + '.js'))!.text
  let staleBody: string | undefined
  const styles = await Promise.all(
    [
      'review-mockup/ReviewControlStyles',
      'review-mockup/ReviewTextStyles',
      'review-mockup/ReviewThreadStyles',
      'dev/blog-edit/BlogEdit',
    ].map(async (name) => {
      const source = await readFile(`src/components/${name}.astro`, 'utf8')
      return source.split('<style is:global>')[1].split('</style>')[0]
    }),
  )
  const buttons = Object.entries(actions)
    .map(
      ([key, [label]]) =>
        `<button hidden class="${key === 'edit' ? 'rv-popover__btn' : 'rv-link'}" data-action="${key}">${label}</button>`,
    )
    .join('')
  await page.route(url, async (route) => {
    // The first Vite navigation beats Astro's store. No second HMR message arrives.
    if (staleBody !== undefined) {
      const body = staleBody
      staleBody = undefined
      return route.fulfill({
        contentType: 'text/html',
        body: `<article id="post-content"><p>${body}</p></article>
          <script type="module" data-blog-edit-recover="${slug}">${script('recover')}</script>`,
      })
    }
    const bytes = await readFile(path)
    await route.fulfill({
      contentType: 'text/html',
      body: `<!doctype html>
      <meta name="viewport" content="width=device-width">
      <style>${styles.join('\n')} [data-controls]{display:flex; flex-wrap:wrap}</style>
      <article id="post-content"><p>${bytes.toString().split('\n')[0]}</p></article>
      <div hidden data-blog-edit="${slug}" data-version="${fileVersion(bytes)}">
        <div role="status"></div><div class="rv-diff" data-rv-diff></div>
        <div data-controls>${buttons}</div>
      </div><script type="module">
        window.hot = { on(name, listener) {
          window.addEventListener(name, async () => { await listener(); location.reload() })
        } }
        ${script('index')}
      </script>`,
    })
  })
  await page.route('/api/dev/blog-edit/', async (route) => {
    const { action, ...fields } = route.request().postDataJSON()
    try {
      const before = await readFile(path, 'utf8')
      const result =
        action === 'prepare' ? { prepared: await editor.prepare(fields) } : await editor.apply(fields)
      if ('changed' in result && result.changed) {
        staleBody = before
        await page.evaluate(() => window.dispatchEvent(new Event('vite:beforeFullReload')))
      }
      await route.fulfill({ json: { ok: true, ...result } })
    } catch (error) {
      if (!(error instanceof EditError)) throw error
      await route.fulfill({ status: 409, json: { ok: false, error: error.code } })
    }
  })
  await page.goto(url)
  return path
}

async function selectPhrase(page: Page) {
  await page.locator('#post-content p').evaluate((paragraph) => {
    const range = document.createRange()
    const text = paragraph.firstChild!
    range.setStart(text, 3)
    range.setEnd(text, 14)
    window.getSelection()!.removeAllRanges()
    window.getSelection()!.addRange(range)
  })
  await expect(page.getByRole('button', { name: 'Edit', exact: true })).toBeVisible()
}

test.describe('one correction per tab', () => {
  test.use({ hasTouch: true, baseURL: 'https://blog-edit.invalid' })

  test('keyboard preview, automatic recovery after save and undo, and conflict', async ({ page }) => {
    const root = await mkdtemp(join(tmpdir(), 'blog-edit-browser-'))
    try {
      const path = await fixture(page, root)
      const button = (name: string) => page.getByRole('button', { name, exact: true })
      const input = page.getByRole('textbox')
      await expect(button('Edit')).toBeHidden()
      await selectPhrase(page)
      await page.keyboard.press('Tab')
      await expect(button('Edit')).toBeFocused()
      await page.keyboard.press('Enter')
      await input.fill('')
      await expect(button('Preview')).toBeDisabled()
      await input.blur()
      await expect(input).toBeVisible()
      await input.click()
      await expect(input).toBeFocused()
      await input.fill('second draft')
      await page.keyboard.press('Enter')
      await expect(page.locator('[data-rv-diff] del')).toHaveText('first')
      await expect(page.locator('[data-rv-diff] ins')).toHaveText('second')
      for (const width of [1920, 1450, 1280, 1024, 768, 390]) {
        await page.setViewportSize({ width, height: 844 })
        const boxes = await page
          .locator('button:visible')
          .evaluateAll((items) => items.map((item) => item.getBoundingClientRect().toJSON()))
        expect(boxes).toHaveLength(3)
        for (const box of boxes) {
          expect(box.left).toBeGreaterThanOrEqual(0)
          expect(box.right).toBeLessThanOrEqual(width)
          expect(Math.abs(box.height - boxes[0].height)).toBeLessThanOrEqual(1)
          expect(Math.abs(box.top - boxes[0].top)).toBeLessThanOrEqual(1)
        }
      }
      await button('Save').tap()
      const editor = page.locator('[data-blog-edit]')
      await expect(editor).toHaveAttribute('data-version', fileVersion(Buffer.from(edited)))
      await expect(editor.getByRole('status')).toHaveText('Saved')
      await expect(button('Undo')).toBeVisible()
      expect(await readFile(path, 'utf8')).toBe(edited)
      await expect(page.locator('#post-content .rv-mark')).toHaveText('second draft')
      await button('Undo').tap()
      await expect(editor).toHaveAttribute('data-version', fileVersion(Buffer.from(original)))
      await expect(button('Undo')).toBeHidden()
      expect(await readFile(path, 'utf8')).toBe(original)
      await expect(page.locator('#post-content p')).toHaveText(original)
      expect(await page.evaluate((key) => sessionStorage.getItem(key), 'blog-edit:pending:' + slug)).toBeNull()
      await selectPhrase(page)
      await button('Edit').tap()
      await input.fill('other draft')
      await button('Preview').tap()
      await expect(button('Save')).toBeVisible()
      const concurrent = original + '\n\nAnother change.'
      await writeFile(path, concurrent)
      await button('Save').tap()
      await expect(button('Copy draft')).toBeVisible()
      await page.reload()
      await expect(input).toHaveText('other draft')
      await button('Preview').tap()
      await expect(button('Save')).toBeVisible()
      await button('Cancel').tap()
      await expect(input).toHaveCount(0)
      expect(await readFile(path, 'utf8')).toBe(concurrent)
    } finally {
      await rm(root, { recursive: true, force: true })
    }
  })
})
