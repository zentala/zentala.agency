import type { Anchor } from './session'

export interface Phrase {
  anchor: Anchor
  range: Range
  oldText: string
}

function paragraphs(article: HTMLElement) {
  return Array.from(article.querySelectorAll(':scope > p'))
}

export function selectedPhrase(article: HTMLElement): Phrase | undefined {
  const selection = document.getSelection()
  if (!selection || selection.rangeCount !== 1 || selection.isCollapsed) return
  const range = selection.getRangeAt(0).cloneRange()
  const node = range.startContainer
  const parent = node.parentElement
  if (
    !(node instanceof Text) ||
    node !== range.endContainer ||
    !parent ||
    parent.parentElement !== article ||
    parent.tagName !== 'P' ||
    parent.childNodes.length !== 1 ||
    parent.closest('[contenteditable], [data-prose-widget]')
  )
    return
  const selected = range.toString()
  const oldText = selected.trim()
  if (!oldText || oldText.length > 1024 || /[\r\n]/.test(oldText)) return
  const offset = range.startOffset + selected.indexOf(oldText)
  range.setStart(node, offset)
  range.setEnd(node, offset + oldText.length)
  return { range, oldText, anchor: { paragraph: paragraphs(article).indexOf(parent), offset } }
}

/** A replacement may occur elsewhere. Never fall back to the first matching word. */
export function findPhrase(article: HTMLElement, anchor: Anchor, text: string, saved: boolean) {
  const paragraph = paragraphs(article)[anchor.paragraph]
  const node = paragraph?.firstChild
  if (!(node instanceof Text) || paragraph.childNodes.length !== 1) return
  // Astro turns straight quotes, dashes and ellipses into typographic characters.
  // Only fold for locating an already signed receipt at its original position.
  const exact = node.data.startsWith(text, anchor.offset)
  if (!saved && !exact) return
  const candidate = exact ? text : text.replace(/(?<!-)--(?!-)/g, '—').replace(/\.\.\./g, '…')
  const displayed = node.data.slice(anchor.offset, anchor.offset + candidate.length)
  const fold = (value: string) => value.replace(/[‘’]/g, "'").replace(/[“”]/g, '"')
  if (fold(displayed) !== fold(candidate)) return
  const range = document.createRange()
  range.setStart(node, anchor.offset)
  range.setEnd(node, anchor.offset + candidate.length)
  return range
}

export function wrap(range: Range) {
  const mark = document.createElement('span')
  mark.className = 'rv-mark is-active'
  range.surroundContents(mark)
  return mark
}

/** ReviewDiffScript's common prefix/suffix comparison, retaining literal whitespace. */
export function renderDiff(box: HTMLElement, oldText: string, newText: string) {
  const before = oldText.split(/(\s+)/)
  const after = newText.split(/(\s+)/)
  let head = 0
  while (head < before.length && before[head] === after[head]) head++
  let tail = 0
  while (
    tail < before.length - head &&
    tail < after.length - head &&
    before.at(-1 - tail) === after.at(-1 - tail)
  )
    tail++
  const removed = document.createElement('del')
  const added = document.createElement('ins')
  removed.textContent = before.slice(head, before.length - tail).join('')
  added.textContent = after.slice(head, after.length - tail).join('')
  box.replaceChildren(
    before.slice(0, head).join(''),
    removed,
    removed.textContent && added.textContent ? ' ' : '',
    added,
    before.slice(before.length - tail).join(''),
  )
}

export async function copyDraft(text: string, box: HTMLElement) {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    // The internal HTTP origin may have no Clipboard API. Leave a selectable fallback.
    const field = document.createElement('textarea')
    field.readOnly = true
    field.setAttribute('aria-label', 'Draft to copy')
    field.className = 'w-full bg-surface text-fg'
    field.value = text
    box.replaceChildren(field)
    field.focus()
    field.select()
    return false
  }
}
