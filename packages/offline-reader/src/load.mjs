/** Reads one Astro content folder into renderable articles. */
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import matter from 'gray-matter'
import { mdxToMarkdown } from './mdx.mjs'

const ARTICLE_FILE = /\.mdx?$/

/**
 * A post is a draft when it says so (`draft: true`), when it is explicitly
 * unpublished (`published: false`), or, for collections where `published`
 * defaults to false, when it is not explicitly published.
 */
export function isDraft(data, unpublishedByDefault = false) {
  if (data.draft === true || data.published === false) return true
  return unpublishedByDefault && data.published !== true
}

/** Frontmatter dates arrive as Date (unquoted YAML) or string; normalise both. */
function toIsoDay(value) {
  if (!value) return ''
  const date = value instanceof Date ? value : new Date(String(value))
  return Number.isNaN(date.getTime()) ? String(value) : date.toISOString().slice(0, 10)
}

/**
 * @param {{label: string, dir: string, unpublishedByDefault?: boolean}} source
 * @param {(markdown: string) => Promise<string>} render Markdown to HTML
 */
export async function loadSource(source, render) {
  if (!statSync(source.dir, { throwIfNoEntry: false })?.isDirectory()) {
    throw new Error(`offline-reader: content folder not found for "${source.label}": ${source.dir}`)
  }
  // Files starting with "_" are Astro's excluded entries (e.g. LinkedIn sidecars).
  const files = readdirSync(source.dir).filter((f) => ARTICLE_FILE.test(f) && !f.startsWith('_'))
  const articles = []
  for (const file of files) {
    const { data, content } = matter(readFileSync(join(source.dir, file), 'utf8'))
    const markdown = file.endsWith('.mdx') ? mdxToMarkdown(content) : content
    articles.push({
      slug: file.replace(ARTICLE_FILE, ''),
      title: String(data.title ?? file),
      date: toIsoDay(data.date),
      draft: isDraft(data, source.unpublishedByDefault),
      series: data.series ? String(data.series) : '',
      part: data.part ?? '',
      html: await render(markdown),
    })
  }
  return articles.sort((a, b) => b.date.localeCompare(a.date))
}
