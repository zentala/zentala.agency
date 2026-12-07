import { describe, expect, it } from 'vitest'
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { buildReader, isDraft, mdxToMarkdown, renderReader } from '@internal/offline-reader'

function contentDir(files: Record<string, string>) {
  const dir = mkdtempSync(join(tmpdir(), 'offline-reader-'))
  for (const [name, body] of Object.entries(files)) writeFileSync(join(dir, name), body)
  return dir
}

const post = (fm: string, body = 'Body text.') => `---\n${fm}\n---\n\n${body}\n`

describe('isDraft', () => {
  it('treats draft: true and published: false as drafts', () => {
    expect(isDraft({ draft: true })).toBe(true)
    expect(isDraft({ published: false })).toBe(true)
    expect(isDraft({})).toBe(false)
  })
  it('with unpublished-by-default, only published: true is not a draft', () => {
    expect(isDraft({}, true)).toBe(true)
    expect(isDraft({ published: true }, true)).toBe(false)
    expect(isDraft({ published: true, draft: true }, true)).toBe(true)
  })
})

describe('mdxToMarkdown', () => {
  it('drops imports and components, keeps a text prop as a quote', () => {
    const out = mdxToMarkdown("import Quote from './Q.astro'\n\n<Quote text=\"Keep me\" />\n<Box>inside</Box>\n<Chart data={x} />")
    expect(out).not.toContain('import')
    expect(out).toContain('> Keep me')
    expect(out).toContain('inside')
    expect(out).not.toContain('<Box')
    expect(out).not.toContain('<Chart')
  })

  it('keeps prose from multi-line props and drops MDX comments', () => {
    const mdx = [
      '<BoxGrid',
      "  boxes={[",
      "    { title: '1 · Machine', sub: 'a Linux box that only runs agents', icon: 'server' },",
      "    { title: '2 · Names', sub: 'every service gets a stable name' },",
      '  ]}',
      '/>',
      '{/* CAVEAT: internal note for the editor */}',
      '<Term definition="a reserved write slot on main">lease</Term>',
    ].join('\n')
    const out = mdxToMarkdown(mdx)
    expect(out).toContain('- a Linux box that only runs agents')
    expect(out).toContain('- 1 · Machine')
    expect(out).not.toContain('server')
    expect(out).not.toContain('CAVEAT')
    expect(out).toContain('> a reserved write slot on main')
    expect(out).toContain('lease')
  })

  it('keeps file names in a tree as "name: note" lines', () => {
    const out = mdxToMarkdown("<FileTree items={[{ name: '.plan/', depth: 0 }, { name: 'STATE.md', note: 'where the work stands', depth: 1 }]} />")
    expect(out).toContain('- .plan/')
    expect(out).toContain('- STATE.md: where the work stands')
  })

  it('removes an MDX comment that sits alone in prose', () => {
    expect(mdxToMarkdown('Before.\n\n{/* CAVEAT: internal note */}\n\nAfter.')).not.toContain('CAVEAT')
  })

  it('leaves fenced code blocks untouched', () => {
    const out = mdxToMarkdown("```ts\nimport x from 'y'\nconst a = <Box />\n```\nimport Z from './z'")
    expect(out).toContain("import x from 'y'")
    expect(out).toContain('<Box />')
    expect(out).not.toContain("import Z from './z'")
  })
})

describe('renderReader', () => {
  it('renders every article, newest first, with draft badges and anchors (happy)', async () => {
    const dir = contentDir({
      'old.md': post("title: 'Old'\ndate: 2024-01-01"),
      'new.md': post("title: 'New draft'\ndate: '2026-12-07'\npublished: false", '## Heading\n\n![x](/a.png) text'),
      'quote.mdx': post("title: 'Mdx'\ndate: '2025-05-05'", "import Q from './Q.astro'\n\n<Q text=\"Quoted\" />"),
      '_sidecar.li.md': 'LinkedIn text, not an article',
      'notes.txt': 'ignored',
    })
    const { html, groups } = await renderReader({ sources: [{ label: 'site', dir }] })
    expect(groups).toEqual([{ label: 'site', total: 3, drafts: 1 }])
    expect(html.indexOf('New draft')).toBeLessThan(html.indexOf('>Old<'))
    expect(html).toContain('id="site-new"')
    expect(html).toContain('<blockquote>')
    expect(html).not.toContain('LinkedIn text')
    expect(html).not.toContain('<img')
    expect(html).not.toMatch(/<script|<link|src="http/)
    expect(html.match(/class="b">szkic/g)).toHaveLength(2) // table of contents + article
  })

  it('renders an empty folder as a group with zero articles (empty)', async () => {
    const dir = contentDir({})
    const { html, groups } = await renderReader({ sources: [{ label: 'empty', dir }] })
    expect(groups).toEqual([{ label: 'empty', total: 0, drafts: 0 }])
    expect(html).toContain('empty (0)')
  })

  it('fails with the label when a folder is missing (nil)', async () => {
    await expect(renderReader({ sources: [{ label: 'ghost', dir: join(tmpdir(), 'no-such-dir-xyz') }] })).rejects.toThrow(/ghost/)
    await expect(renderReader({ sources: [] })).rejects.toThrow(/at least one source/)
  })

  it('fails on broken frontmatter instead of skipping the post (error)', async () => {
    const dir = contentDir({ 'bad.md': '---\ntitle: [unclosed\n---\nx' })
    await expect(renderReader({ sources: [{ label: 'bad', dir }] })).rejects.toThrow()
  })
})

describe('buildReader', () => {
  it('writes the page to a new nested folder', async () => {
    const dir = contentDir({ 'a.md': post("title: 'A'\ndate: '2026-01-01'") })
    const out = join(mkdtempSync(join(tmpdir(), 'offline-out-')), 'nested', 'reader.html')
    mkdirSync(dir, { recursive: true })
    const result = await buildReader({ sources: [{ label: 's', dir }], out })
    expect(readFileSync(out, 'utf8')).toContain('<h1>A</h1>')
    expect(result.bytes).toBeGreaterThan(0)
  })
})
