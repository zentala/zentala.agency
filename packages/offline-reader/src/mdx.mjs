/**
 * Turns MDX into plain Markdown good enough for reading. Import/export lines and
 * `{/* *\/}` comments go; every component tag is replaced by the prose held in its
 * props (one value → a quote, several → a list), so text that lives in props such as
 * `boxes={[{ title: '…' }]}` is kept. Fenced code blocks are left untouched.
 */
const FENCE = /^(```|~~~)/
// An optional `key=` / `key:` before a quoted string, so prose props keep one-word values.
const STRING_LITERAL = /(?:(\w+)\s*[=:]\s*\{?\s*)?(["'`])((?:\\.|(?!\2)[^\\])*)\2/g
const PROSE_KEYS = new Set(['text', 'title', 'sub', 'subtitle', 'caption', 'label', 'summary', 'definition', 'description', 'quote', 'alt', 'heading', 'name', 'note'])
const COMPONENT_START = /<\/?[A-Z]/g

/** Index just past the end of the tag starting at `start`, skipping braces and quotes. */
function tagEnd(source, start) {
  let depth = 0
  let quote = ''
  for (let i = start + 1; i < source.length; i++) {
    const c = source[i]
    if (quote) {
      if (c === '\\') i++
      else if (c === quote) quote = ''
    } else if (c === '"' || c === "'" || c === '`') quote = c
    else if (c === '{') depth++
    else if (c === '}') depth--
    else if (c === '>' && depth === 0) return i + 1
  }
  return source.length
}

/** Human-readable strings inside a tag: a prose prop's value, or any string with a space (not an icon name or a path). */
function proseIn(tag) {
  return [...tag.matchAll(STRING_LITERAL)]
    .map((m) => ({ key: m[1], value: m[3].replace(/\\(.)/g, '$1').trim() }))
    .filter(({ key, value }) => /\p{L}/u.test(value) && (PROSE_KEYS.has(key) || /\s/.test(value)))
    .reduce((out, item) => {
      // A tree entry `{ name: 'STATE.md', note: '...' }` reads as one line: "STATE.md: ...".
      const prev = out.at(-1)
      if (item.key === 'note' && prev?.key === 'name') prev.value = `${prev.value}: ${item.value}`
      else out.push(item)
      return out
    }, [])
    .map(({ value }) => value)
}

function replaceComponents(text) {
  let out = ''
  let last = 0
  for (const match of text.matchAll(COMPONENT_START)) {
    if (match.index < last) continue
    const end = tagEnd(text, match.index)
    const prose = proseIn(text.slice(match.index, end))
    const block = prose.length === 1 ? `> ${prose[0]}` : prose.map((s) => `- ${s}`).join('\n')
    out += text.slice(last, match.index) + (block ? `\n\n${block}\n\n` : '')
    last = end
  }
  return out + text.slice(last)
}

function convertProse(text) {
  const withoutCode = text
    .replace(/\{\/\*[\s\S]*?\*\/\}/g, '')
    .replace(/^import\s.+$/gm, '')
    .replace(/^export\s.+$/gm, '')
  return replaceComponents(withoutCode)
}

export function mdxToMarkdown(body) {
  const lines = body.split('\n')
  const parts = []
  let chunk = []
  let inFence = false
  for (const line of lines) {
    if (FENCE.test(line.trim())) {
      parts.push(inFence ? chunk.concat(line).join('\n') : convertProse(chunk.join('\n')))
      chunk = inFence ? [] : [line]
      inFence = !inFence
      continue
    }
    chunk.push(line)
  }
  parts.push(inFence ? chunk.join('\n') : convertProse(chunk.join('\n')))
  return parts.join('\n')
}
