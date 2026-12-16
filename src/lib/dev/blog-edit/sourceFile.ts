import { createHash, createHmac, randomBytes } from 'node:crypto'
import remarkGfm from 'remark-gfm'
import remarkParse from 'remark-parse'
import { unified } from 'unified'
import { visit } from 'unist-util-visit'
import { validateSlug } from '../git-history/validators'

export interface Selection {
  slug: string
  oldText: string
}

export interface Prepared extends Selection {
  version: string
  /** UTF-16 offset from the start of the file, including any BOM and front matter. */
  start: number
  proof: string
}

export interface Correction extends Prepared {
  newText: string
}

type EditErrorCode = 'invalid' | 'unsupported' | 'ambiguous' | 'stale' | 'not-found' | 'io'

export class EditError extends Error {
  constructor(readonly code: EditErrorCode) {
    super(code)
  }
}

const markdown = unified().use(remarkParse).use(remarkGfm).freeze()
const maxPhraseLength = 1024
const unsafe = /[\p{Cc}\p{Cs}\p{Zl}\p{Zp}\p{Bidi_Control}\uFEFF<>{}\[\]*_`~|#\\]/u

function checkPhrase(text: string) {
  if (typeof text !== 'string' || !text.trim() || text.length > maxPhraseLength) {
    throw new EditError('invalid')
  }
  if (unsafe.test(text) || /^(?:[-+] |\d+[.)] |[-=+]{3,}$)|:\/\//u.test(text)) {
    throw new EditError('unsupported')
  }
}

/** Snapshot only the expected JSON fields before any asynchronous work. */
export function validateInput(input: Selection): Selection
export function validateInput(input: Correction, apply: true): Correction
export function validateInput(input: Selection | Correction, apply = false) {
  const fields = apply ? ['slug', 'oldText', 'version', 'start', 'proof', 'newText'] : ['slug', 'oldText']
  if (
    !input ||
    typeof input !== 'object' ||
    Array.isArray(input) ||
    Object.keys(input).some((key) => !fields.includes(key))
  ) {
    throw new EditError('invalid')
  }
  const { slug, oldText } = input
  if (!validateSlug(slug).ok) throw new EditError('invalid')
  checkPhrase(oldText)
  if (!apply) return { slug, oldText }
  const { newText, version, start, proof } = input as Correction
  checkPhrase(newText)
  if (
    !Number.isSafeInteger(start) ||
    start < 0 ||
    ![version, proof].every((value) => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value))
  ) {
    throw new EditError('invalid')
  }
  return { slug, oldText, newText, version, start, proof }
}

export function fileVersion(bytes: Buffer) {
  return createHash('sha256').update(bytes).digest('hex')
}

// A browser reload retains the receipt. A server restart invalidates outstanding proofs.
const signingKey = randomBytes(32)

function sign(path: string, selection: Omit<Prepared, 'proof'>, undoText?: string) {
  const { slug, oldText, version, start } = selection
  return createHmac('sha256', signingKey)
    .update(JSON.stringify([path, slug, oldText, version, start, undoText]))
    .digest('hex')
}

function bodyStart(source: string) {
  const bom = source.startsWith('\uFEFF') ? 1 : 0
  if (!/^\s*(?:---|\+\+\+)/.test(source)) return bom
  // Do not guess the body boundary on malformed or mismatched metadata fences.
  const header = /^\uFEFF?(?:[ \t]*\r?\n)*(---|\+\+\+)[ \t]*\r?\n/.exec(source)
  if (!header) throw new EditError('unsupported')
  // Only LF or CRLF can end a metadata line. A Unicode separator inside a
  // quoted value must not make the rest of that value editable.
  const end = /\n(---|\+\+\+)[ \t]*(?:\r?\n|$)/g
  end.lastIndex = header[0].length - 1
  const fence = end.exec(source)
  if (!fence || fence[1] !== header[1]) throw new EditError('unsupported')
  return end.lastIndex
}

/** Accept only literal text in a top-level paragraph with a direct source mapping. */
function paragraph(source: string, start: number, phrase: string) {
  const base = bodyStart(source)
  const body = source.slice(base)
  const offset = start - base
  if (offset < 0 || !body.startsWith(phrase, offset)) throw new EditError('stale')
  const tree = markdown.parse(body)
  // Raw tags can wrap separate Markdown blocks across blank lines.
  visit(tree, 'html', (node) => {
    if ((node.position?.start.offset ?? 0) < offset && !/^<!--(?:(?!-->)[\s\S])*-->$/.test(node.value)) {
      throw new EditError('unsupported')
    }
  })
  for (const block of tree.children) {
    if (block.type !== 'paragraph' || block.children.length !== 1) continue
    const [text] = block.children
    const from = block.position?.start.offset
    const to = block.position?.end.offset
    if (from === undefined || to === undefined || offset < from || offset + phrase.length > to) continue
    if (text.type === 'text' && text.value === body.slice(from, to) && !/[<>\[\]`*_~\\]/.test(text.value)) {
      return { from: base + from, to: base + to }
    }
  }
  throw new EditError('unsupported')
}

interface Source {
  path: string
  text: string
  version: string
}

export function prepareSelection(source: Source, selection: Selection): Prepared {
  const { text, path, version } = source
  const { oldText } = selection
  const start = text.indexOf(oldText, bodyStart(text))
  if (start < 0) throw new EditError('unsupported')
  if (text.indexOf(oldText, start + 1) >= 0) throw new EditError('ambiguous')
  paragraph(text, start, oldText)
  const prepared = { ...selection, version, start }
  return { ...prepared, proof: sign(path, prepared) }
}

export function planCorrection(source: Source, edit: Correction) {
  const { path, text, version } = source
  const { slug, oldText, newText, start, proof } = edit
  if (version !== edit.version) throw new EditError('stale')
  // Only an authenticated inverse may target a replacement that also occurs elsewhere.
  if (proof !== sign(path, edit, newText) && proof !== sign(path, edit)) throw new EditError('invalid')
  const before = paragraph(text, start, oldText)
  if (oldText === newText) return null
  const next = text.slice(0, start) + newText + text.slice(start + oldText.length)
  // A plain fragment can still complete a link or turn a paragraph into a list.
  const after = paragraph(next, start, newText)
  if (after.from !== before.from || after.to !== before.to + newText.length - oldText.length) {
    throw new EditError('unsupported')
  }
  const bytes = Buffer.from(next)
  const inverse = { slug, start, oldText: newText, newText: oldText, version: fileVersion(bytes) }
  return { bytes, inverse: { ...inverse, proof: sign(path, inverse, oldText) } }
}
