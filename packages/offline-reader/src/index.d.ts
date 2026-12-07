/** A content folder to render, e.g. an Astro collection directory. */
export interface ReaderSource {
  label: string
  dir: string
  /** The collection defaults `published` to false: only `published: true` is not a draft. */
  unpublishedByDefault?: boolean
}

export interface ReaderGroupSummary {
  label: string
  total: number
  drafts: number
}

export interface ReaderArticle {
  slug: string
  title: string
  date: string
  draft: boolean
  series: string
  part: string | number
  html: string
}

export function renderReader(options: { sources: ReaderSource[]; title?: string }): Promise<{ html: string; groups: ReaderGroupSummary[] }>

export function buildReader(options: {
  sources: ReaderSource[]
  out: string
  title?: string
}): Promise<{ out: string; bytes: number; groups: ReaderGroupSummary[] }>

export function isDraft(data: Record<string, unknown>, unpublishedByDefault?: boolean): boolean

export function mdxToMarkdown(body: string): string

export function renderPage(input: { title: string; builtAt: string; groups: { label: string; articles: ReaderArticle[] }[] }): string
