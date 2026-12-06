import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const worktree = fileURLToPath(new URL('../', import.meta.url))
const agencyRoot = resolve(worktree, '../../..')
const devstage = resolve(process.argv[2] ?? join(agencyRoot, '../DevStage.IO/current'))
const agency = createRequire(join(agencyRoot, 'package.json'))
const dev = createRequire(join(devstage, 'package.json'))
const read = (file) => readFile(file, 'utf8')
const load = (require, name) => import(pathToFileURL(require.resolve(name)).href)
const { JSDOM } = agency('jsdom')
const { build, transform } = agency('esbuild')
const memoryURL = (code) => 'data:text/javascript;base64,' + Buffer.from(code).toString('base64')
const digest = (source) => createHash('sha256').update(source).digest('hex')

const parked = await build({
  entryPoints: [join(worktree, 'src/lib/links/rehype-parked-links.ts')],
  bundle: true, write: false, format: 'esm', logLevel: 'silent',
})
const { rehypeParkedLinks } = await import(memoryURL(parked.outputFiles[0].text))

function DOM(html) {
  return new JSDOM('<main>' + html + '</main>').window.document
}

const point = (node) => [node.position?.start?.offset, node.position?.end?.offset]
function visit(node, callback) {
  callback(node)
  for (const child of node.children ?? []) visit(child, callback)
}
function recorder(blocks, components) {
  return function stampPositions() {
    return (root) => visit(root, (node) => {
      const [start, end] = point(node)
      if (node.type === 'mdxJsxFlowElement' || node.type === 'mdxJsxTextElement') {
        components.push({ name: node.name, range: [start, end], attributes: node.attributes })
      }
      if (node.type !== 'element' || start === undefined || !/^(p|li|h[1-6]|blockquote|td|pre)$/.test(node.tagName)) return
      const leaves = []
      visit(node, (child) => {
        if (child.type === 'text') leaves.push({ value: child.value, range: point(child) })
      })
      const key = start + '-' + end
      node.properties['data-s2-src'] = key
      blocks.set(key, leaves)
    })
  }
}

// DOM offsets use Range text within the nearest supported block.
function select(document, block, offset, length) {
  const walker = document.createTreeWalker(block, document.defaultView.NodeFilter.SHOW_TEXT)
  const range = document.createRange()
  const start = offset
  const end = offset + length
  let seen = 0
  let started = false
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const next = seen + node.length
    if (!started && start < next) {
      range.setStart(node, start - seen)
      started = true
    }
    if (started && end <= next) {
      range.setEnd(node, end - seen)
      const before = document.createRange()
      before.selectNodeContents(block)
      before.setEnd(range.startContainer, range.startOffset)
      const selection = document.defaultView.getSelection()
      selection.removeAllRanges()
      selection.addRange(range)
      return { exact: selection.toString(), offset: before.toString().length }
    }
    seen = next
  }
  throw new Error('Failed to form DOM range')
}

const fold = (text) => text.replace(/[“”‘’]/g, (c) => c === '“' || c === '”' ? '"' : "'")
function fromSelection(source, block, leaves, selected) {
  if (leaves.map((leaf) => leaf.value).join('') !== block.textContent) return { state: 'block-only' }
  const spans = []
  let seen = 0
  for (const leaf of leaves) {
    const [start, end] = leaf.range
    const a = Math.max(0, selected.offset - seen)
    const b = Math.min(leaf.value.length, selected.offset + selected.exact.length - seen)
    if (a < b) {
      if (start === undefined || end === undefined) return { state: 'block-only' }
      const raw = source.slice(start, end)
      if (fold(raw) !== fold(leaf.value)) return { state: 'block-only' }
      spans.push([start + a, start + b])
    }
    seen += leaf.value.length
  }
  if (!spans.length) return { state: 'block-only' }
  const range = [spans[0][0], spans.at(-1)[1]]
  const raw = source.slice(...range)
  const contiguous = spans.every(([start], i) => i === 0 || spans[i - 1][1] === start)
  return { state: 'anchored', range, raw, spans, contiguous }
}

function inspect(document, source, blocks, selector, quote, occurrence = 0) {
  const block = [...document.querySelectorAll(selector)].find((node) => node.textContent.includes(quote))
  assert.ok(block, 'Expected rendered text ' + quote)
  let offset = -1
  for (let i = 0; i <= occurrence; i++) {
    offset = block.textContent.indexOf(quote, offset + 1)
    assert.notEqual(offset, -1)
  }
  const selected = select(document, block, offset, quote.length)
  assert.equal(selected.exact, quote)
  const stamp = block.getAttribute('data-s2-src')
  return {
    ...selected,
    block: stamp,
    ...fromSelection(source, block, blocks.get(stamp) ?? [], selected),
  }
}

async function markdownHost(label, require, file, plugins) {
  const astroFile = require.resolve('astro/package.json')
  const astro = createRequire(astroFile)
  const { createMarkdownProcessor, parseFrontmatter } = await load(astro, '@astrojs/markdown-remark')
  const version = require('astro/package.json').version
  const markdownRemark = astro.resolve('@astrojs/markdown-remark')
  const markdownVersion = astro(join(dirname(markdownRemark), '../package.json')).version
  const blocks = new Map()
  const processor = await createMarkdownProcessor({ rehypePlugins: [...plugins, recorder(blocks, [])] })
  async function render(source) {
    blocks.clear()
    const { content, frontmatter } = parseFrontmatter(source, { frontmatter: 'empty-with-spaces' })
    assert.equal(content.length, source.length)
    const result = await processor.render(content, { fileURL: pathToFileURL(file), frontmatter })
    return DOM(result.code)
  }

  console.log(label, { astro: version, markdownRemark: markdownVersion, fixture: file })
  return { blocks, render }
}

// Retain the selected occurrence within its complete rendered paragraph.
// Count matching paragraphs before consulting source ranges.
function resolveStale(source, doc, blocks, saved) {
  if (digest(source) === saved.base) return { state: 'attached', range: saved.range }

  const candidates = [...doc.querySelectorAll('p')].filter((block) => block.textContent === saved.blockText)
  const visibleMatches = candidates.length
  if (visibleMatches !== 1) return {
    state: 'outdated',
    reason: visibleMatches > 1 ? 'ambiguous' : 'missing full block context',
    visibleMatches,
  }

  const block = candidates[0]
  const leaves = blocks.get(block.getAttribute('data-s2-src')) ?? []
  const mapped = fromSelection(source, block, leaves, saved.selection)
  if (mapped.state !== 'anchored') return {
    state: 'outdated', reason: 'no exact source range', visibleMatches,
  }
  return { state: 'attached', range: mapped.range }
}

function captureAnchor(source, doc, blocks, exact) {
  const match = inspect(doc, source, blocks, 'p', exact)
  assert.equal(match.state, 'anchored')
  return {
    base: digest(source),
    range: match.range,
    blockText: doc.querySelector(`[data-s2-src="${match.block}"]`).textContent,
    selection: { exact: match.exact, offset: match.offset },
  }
}

async function staleCases(host) {
  const original = '---\ntitle: "Anchor fixture"\n---\n\nLeft same phrase right.\n\nOther same phrase trailing.\n'
  const exact = 'same phrase'
  const saved = captureAnchor(original, await host.render(original), host.blocks, exact)
  console.log('stale base', JSON.stringify(saved))
  const shifted = original.replace('Left', 'Added paragraph.\n\nLeft')
  const weakContextOnly = original.replace('Left same phrase right.\n\n', '') +
    '\nElsewhere Left same phrase right. Still here.\n'
  const outdated = { state: 'outdated', reason: 'missing full block context', visibleMatches: 0 }
  for (const [label, source, expected] of [
    ['unchanged', original, { state: 'attached', range: saved.range }],
    ['shifted', shifted, { state: 'attached', range: saved.range.map((n) => n + 18) }],
    ['edited, duplicate remains', original.replace('Left same phrase', 'Left revised phrase'), outdated],
    ['deleted, duplicate remains', original.replace('Left same phrase right.\n\n', ''), outdated],
    ['old coordinates reused by different context', original.replace('Left same phrase right.', 'Else same phrase left.'), outdated],
    ['identical context duplicated after shift', shifted.replace('Left same phrase right.', 'Left same phrase right.\n\nLeft same phrase right.'), { state: 'outdated', reason: 'ambiguous', visibleMatches: 2 }],
    ['original deleted, only weak neighboring context survives', weakContextOnly, outdated],
  ]) {
    const doc = await host.render(source)
    const result = resolveStale(source, doc, host.blocks, saved)
    assert.deepEqual(result, expected)
    const weakMatches = [...doc.querySelectorAll('p')].filter((block) => block.textContent.includes(saved.blockText))
    if (source === weakContextOnly) {
      assert.equal(weakMatches.length, 1)
      assert.notEqual(weakMatches[0].textContent, saved.blockText)
      const weak = inspect(doc, source, host.blocks, 'p', saved.blockText)
      assert.equal(weak.state, 'anchored')
    }
    console.log('stale', JSON.stringify({
      label, ...result,
      submissionWithOriginalRevision: digest(source) === saved.base ? 'current' : 'reject as stale',
      rawExactOccurrences: source.split(exact).length - 1,
      exactAtOldOffset: source.slice(...saved.range) === exact,
      blocksContainingOriginalText: weakMatches.length,
    }))
  }
}

async function entityAmbiguityCases(host) {
  const original = 'Before & same phrase after.\n'
  const saved = captureAnchor(original, await host.render(original), host.blocks, 'same phrase')
  const entityParagraph = original.replace('&', '&amp;')
  const changedBase = 'Added paragraph.\n\n'
  for (const [label, source, expectedMappings, expected] of [
    ['visible entity duplicate', changedBase + original + '\n' + entityParagraph, ['anchored', 'block-only'],
      { state: 'outdated', reason: 'ambiguous', visibleMatches: 2 }],
    ['sole visible match is entity leaf', changedBase + entityParagraph, ['block-only'],
      { state: 'outdated', reason: 'no exact source range', visibleMatches: 1 }],
  ]) {
    const doc = await host.render(source)
    const mappings = [...doc.querySelectorAll('p')]
      .filter((block) => block.textContent === saved.blockText)
      .map((block) => fromSelection(source, block, host.blocks.get(block.getAttribute('data-s2-src')), saved.selection))
    assert.deepEqual(mappings.map(({ state }) => state), expectedMappings)
    const result = resolveStale(source, doc, host.blocks, saved)
    assert.deepEqual(result, expected)
    console.log('stale', JSON.stringify({ label, ...result, mappings }))
  }
}

const agencyFile = join(worktree, 'src/content/blog/file-based-lease-for-parallel-agents.md')
const devFile = join(devstage, 'src/content/blog/understanding-devex.md')
for (const [label, require, file, selector, quote, plugins] of [
  ['Agency', agency, agencyFile, 'p', 'one checkout', [rehypeParkedLinks]],
  ['DevStage current', dev, devFile, 'p', '“building a developer portal.”', []],
]) {
  const host = await markdownHost(label, require, file, plugins)
  const source = await read(file)
  const result = inspect(await host.render(source), source, host.blocks, selector, quote)
  assert.equal(result.state, 'anchored')
  assert.equal(result.range[0], source.indexOf(result.raw))
  console.log('real Markdown', JSON.stringify(result))

  const synthetic = [
    '---', 'title: "Zażółć 😀"', '---', '',
    '> She said "same phrase", then same phrase.',
    '', 'Left same phrase right.', '', 'Other same phrase trailing.',
    '', 'Bridge **strong** text.', '', 'Entity &amp; and ... with \\*escape.',
    '', '😀 before same token.', '',
  ].join('\r\n')
  const doc = await host.render(synthetic)
  for (const [selector, quote, occurrence, expected] of [
    ['blockquote p', '“same phrase”', 0, 'anchored'],
    ['blockquote p', 'same phrase', 0, 'anchored'],
    ['blockquote p', 'same phrase', 1, 'anchored'],
    ['p', 'Left same phrase', 0, 'anchored'],
    ['p', 'Bridge strong text', 0, 'anchored'],
    ['p', '& and …', 0, 'block-only'],
    ['p', 'same token', 0, 'anchored'],
  ]) {
    const measured = inspect(doc, synthetic, host.blocks, selector, quote, occurrence)
    assert.equal(measured.state, expected)
    if (measured.range) measured.utf8Start = Buffer.byteLength(synthetic.slice(0, measured.range[0]))
    console.log('synthetic Markdown', JSON.stringify(measured))
  }
  await staleCases(host)
  await entityAmbiguityCases(host)
}

const mdxFile = join(worktree, 'src/content/blog/how-to-deal-with-resistance-when-implementing-dev-portal.mdx')
const mdxRoot = resolve(dirname(agency.resolve('@astrojs/mdx')), '..')
const { vitePluginMdx } = await import(pathToFileURL(join(mdxRoot, 'dist/vite-plugin-mdx.js')))
const { default: mdxRenderer } = await load(agency, '@astrojs/mdx/server.js')
const { experimental_AstroContainer } = await load(agency, 'astro/container')
const { transform: compileAstro } = await load(agency, '@astrojs/compiler')

function linkRuntime(code) {
  return code.replace(/(from\s+)(['"])(astro\/[^'"]+)\2/g,
    (_, before, _quote, name) => before + JSON.stringify(pathToFileURL(agency.resolve(name)).href))
}

const quoteFile = join(worktree, 'src/components/Quote.astro')
const quoteAstro = await compileAstro(await read(quoteFile), {
  filename: quoteFile, internalURL: 'astro/compiler-runtime',
  resolvePath: (specifier) => resolve(dirname(quoteFile), specifier), resultScopedSlot: true,
})
// The fixture runs server HTML in memory. Astro's virtual CSS needs Vite.
const quoteModule = quoteAstro.code.replace(/^import [^\n]*[?]astro&type=style[^\n]*\n/m, '')
const { code: quoteCode } = await transform(quoteModule, { loader: 'ts', format: 'esm' })
const quoteURL = memoryURL(linkRuntime(quoteCode))
const mdxSource = await read(mdxFile)
const mdxBlocks = new Map()
const components = []
const mdx = vitePluginMdx({
  srcDir: pathToFileURL(join(worktree, 'src/')),
  mdxOptions: {
    remarkPlugins: [], rehypePlugins: [rehypeParkedLinks, recorder(mdxBlocks, components)],
    recmaPlugins: [], gfm: true, smartypants: true, syntaxHighlight: 'shiki',
  },
})
const compiled = await mdx.transform(mdxSource, mdxFile)
const linked = linkRuntime(compiled.code.replace('../../components/Quote.astro', quoteURL))
const { default: Article } = await import(memoryURL(linked))
const container = await experimental_AstroContainer.create()
container.addServerRenderer({ name: mdxRenderer.name, renderer: mdxRenderer })
const mdxDOM = DOM(await container.renderToString(Article))
const rich = mdxDOM.querySelector('.quote-text')
assert.ok(rich)
const component = components.find(({ name }) => name === 'Quote')
const text = component.attributes.find(({ name }) => name === 'text')
const richQuote = 'technical challenge'
const richResult = select(mdxDOM, rich, rich.textContent.indexOf(richQuote), richQuote.length)
const rawAt = mdxSource.indexOf(richQuote, text.position.start.offset)
assert.ok(rawAt + richQuote.length <= text.position.end.offset)
assert.equal(rich.closest('[data-s2-src]'), null)
console.log('real MDX prose', JSON.stringify(inspect(mdxDOM, mdxSource, mdxBlocks, 'p', 'resistance from the team')))
console.log('real MDX component', JSON.stringify({
  plugin: agency(join(mdxRoot, 'package.json')).version, ...richResult, stamp: null,
  component: component.range, attribute: point(text), rawCandidate: [rawAt, rawAt + richQuote.length],
  rawOccurrences: mdxSource.split(richQuote).length - 1,
}))
