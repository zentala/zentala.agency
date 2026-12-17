import type { Correction, Prepared, SaveResult } from '@/lib/dev/blog-edit/writeFile'

export interface Anchor {
  paragraph: number
  offset: number
}

export type Edit =
  | { kind: 'draft'; anchor: Anchor; oldText: string; newText: string }
  | { kind: 'saved'; anchor: Anchor; inverse: Correction }

export function readEdit(key: string, slug: string): Edit | undefined {
  const raw = sessionStorage.getItem(key)
  if (!raw) return
  const edit: Edit = JSON.parse(raw)
  const { paragraph, offset } = edit.anchor
  if (
    Number.isSafeInteger(paragraph) &&
    paragraph >= 0 &&
    Number.isSafeInteger(offset) &&
    offset >= 0
  ) {
    if (
      edit.kind === 'draft' &&
      typeof edit.oldText === 'string' &&
      edit.oldText.trim() &&
      typeof edit.newText === 'string'
    )
      return edit
    if (
      edit.kind === 'saved' &&
      validProof(edit.inverse, slug) &&
      typeof edit.inverse.newText === 'string'
    )
      return edit
  }
  throw new Error('storage')
}

function validProof(value: Prepared, slug: string) {
  return (
    value?.slug === slug &&
    typeof value.oldText === 'string' &&
    value.oldText.trim() &&
    Number.isSafeInteger(value.start) &&
    value.start >= 0 &&
    [value.proof, value.version].every((field) => /^[a-f0-9]{64}$/.test(field))
  )
}

async function post(body: object) {
  const response = await fetch('/api/dev/blog-edit/', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15000),
  })
  const result = await response.json()
  if (!response.ok || result?.ok !== true) throw new Error(result?.error || 'io')
  return result
}

export async function compare(slug: string, version: string, edit: Edit): Promise<Correction> {
  const { oldText, newText } = edit.kind === 'draft' ? edit : edit.inverse
  const { prepared } = await post({ action: 'prepare', slug, oldText })
  if (!validProof(prepared, slug) || prepared.oldText !== oldText) throw new Error('io')
  if (
    prepared.version !== version ||
    (edit.kind === 'saved' &&
      (edit.inverse.version !== version || edit.inverse.start !== prepared.start))
  )
    throw new Error('stale')
  return { ...prepared, newText }
}

export async function apply(edit: Correction): Promise<SaveResult> {
  const { slug, oldText, newText, start, version, proof } = edit
  const result = await post({ action: 'apply', slug, oldText, newText, start, version, proof })
  if (
    result.changed === false &&
    result.inverse === null &&
    oldText === newText &&
    result.version === version
  )
    return result
  const { inverse } = result
  if (
    result.changed !== true ||
    !validProof(inverse, slug) ||
    inverse.version !== result.version ||
    inverse.oldText !== newText ||
    inverse.newText !== oldText ||
    inverse.start !== start
  ) {
    throw new Error('io')
  }
  return result
}

const messages: Record<string, string> = {
  stale: 'The post changed. Refresh the page and compare again before saving.',
  'invalid-proof': 'This edit expired, possibly after a server restart. Review it again before saving.',
  ambiguous: 'This phrase appears more than once. Choose a longer phrase.',
  unsupported: 'Choose plain text in one paragraph and use plain text for the replacement.',
  invalid: 'Use a non-empty phrase of up to 1,024 characters.',
  storage: 'This tab cannot keep the edit. Copy your draft before leaving.',
}

export function failureMessage(error: unknown, selectedPhrase = '') {
  if (error instanceof Error && error.message === 'unsupported' && /[‘’“”–—…]/.test(selectedPhrase)) {
    return 'The page shows typographic punctuation that may differ from the source file. Choose Copy draft, then Cancel, and select a phrase without it.'
  }
  return (
    (error instanceof Error && messages[error.message]) ||
    'Could not verify the change. Check the post and review your draft again.'
  )
}
