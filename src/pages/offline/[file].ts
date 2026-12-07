import type { APIRoute } from 'astro'
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

/**
 * Dev-only offline reader: /offline/czytnik.html renders every blog post, drafts included,
 * into one self-contained page to save on a phone. getStaticPaths is empty in a production
 * build, so nothing reaches dist. Extra sites (e.g. DevStage) come from the gitignored
 * offline-reader.local.json: { "sources": [{ "label", "dir", "unpublishedByDefault" }] }.
 */
export function getStaticPaths() {
  return import.meta.env.DEV ? [{ params: { file: 'czytnik.html' } }] : []
}

const LOCAL_CONFIG = resolve('offline-reader.local.json')
const OWN_SOURCE = { label: 'zentala.agency', dir: resolve('src/content/blog') }

function extraSources() {
  if (!existsSync(LOCAL_CONFIG)) return []
  return JSON.parse(readFileSync(LOCAL_CONFIG, 'utf8')).sources ?? []
}

export const GET: APIRoute = async () => {
  if (!import.meta.env.DEV) return new Response(null, { status: 404 })
  const { renderReader } = await import('@internal/offline-reader')
  const { html } = await renderReader({ sources: [OWN_SOURCE, ...extraSources()] })
  return new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8' } })
}
