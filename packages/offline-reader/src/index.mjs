/** Public API of @internal/offline-reader. */
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { createMarkdownProcessor } from '@astrojs/markdown-remark'
import { loadSource } from './load.mjs'
import { renderPage } from './page.mjs'

export { isDraft } from './load.mjs'
export { mdxToMarkdown } from './mdx.mjs'
export { renderPage } from './page.mjs'

/**
 * Renders every article of the given content folders into one HTML string.
 * @param {{sources: {label: string, dir: string, unpublishedByDefault?: boolean}[], title?: string}} options
 */
export async function renderReader({ sources, title = 'Czytnik artykułów' }) {
  if (!sources?.length) throw new Error('offline-reader: give at least one source')
  const processor = await createMarkdownProcessor({ syntaxHighlight: false })
  const render = async (markdown) => (await processor.render(markdown)).code
  const groups = []
  for (const source of sources) groups.push({ label: source.label, articles: await loadSource(source, render) })
  const builtAt = new Date().toISOString().slice(0, 16).replace('T', ' ')
  return {
    html: renderPage({ title, builtAt, groups }),
    groups: groups.map((g) => ({ label: g.label, total: g.articles.length, drafts: g.articles.filter((a) => a.draft).length })),
  }
}

/** Same as renderReader, written to `out`. */
export async function buildReader({ out, ...options }) {
  const { html, groups } = await renderReader(options)
  mkdirSync(dirname(out), { recursive: true })
  writeFileSync(out, html)
  return { out, bytes: Buffer.byteLength(html), groups }
}
