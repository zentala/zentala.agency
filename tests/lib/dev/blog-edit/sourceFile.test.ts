import { createHash } from 'node:crypto'
import { link, mkdir, mkdtemp, readFile, readdir, rename, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createBlogEditor, type Selection } from '@/lib/dev/blog-edit/writeFile'

const slug = 'test-post'
const oldText = 'target'
let root: string
let directory: string
let path: string
let editor: ReturnType<typeof createBlogEditor>

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'agency-source-'))
  directory = join(root, 'src/content/blog')
  await mkdir(directory, { recursive: true })
  path = join(directory, slug + '.md')
  editor = createBlogEditor(root)
})

afterEach(async () => {
  await rm(root, { recursive: true, force: true })
})

describe('prepare', () => {
  it('binds the exact body occurrence and hashes every byte, including the BOM and header', async () => {
    const header = '\uFEFF---\r\ntitle: target\r\n---\r\n'
    const source = header + '# Heading\r\n\r\nŁódź 🚀\r\nOur target here.'
    await writeFile(path, source)
    const prepared = await editor.prepare({ slug, oldText })
    expect(prepared).toEqual({
      slug,
      oldText,
      start: source.lastIndexOf(oldText),
      version: createHash('sha256').update(source).digest('hex'),
      proof: expect.stringMatching(/^[0-9a-f]{64}$/),
    })
    expect(await readFile(path, 'utf8')).toBe(source)
  })

  it.each(['Ten żółw płynie przez Łódź.', 'It’s 2026. Isn’t it?', 'Zażółć gęślą jaźń 🧑‍💻'])(
    'accepts literal prose without front matter — %s',
    async (phrase) => {
      await writeFile(path, '<!-- editorial note -->\n\n' + phrase)
      expect((await editor.prepare({ slug, oldText: phrase })).oldText).toBe(phrase)
    },
  )

  it.each([
    null,
    undefined,
    {},
    { slug },
    { oldText },
    { slug, oldText: null },
    { slug, oldText: 42 },
    { slug, oldText: '' },
    { slug, oldText: '   ' },
    { slug, oldText: 'a'.repeat(1025) },
    { slug, oldText, path: 'outside.md' },
    { slug, oldText, root: '/' },
    { slug, oldText, start: 0 },
  ])('rejects invalid input %#', async (input) => {
    await expect(editor.prepare(input as Selection)).rejects.toMatchObject({ code: 'invalid' })
  })

  it.each([
    'target\ntwo',
    'target\r',
    'target\u2028',
    'target\u0000',
    '**target**',
    '[target](url)',
    '<b>target</b>',
    'target\ud800',
  ])('rejects non-prose input %#', async (phrase) => {
    await expect(editor.prepare({ slug, oldText: phrase })).rejects.toMatchObject({ code: 'unsupported' })
  })

  it.each([
    '',
    'Target',
    '---\ntitle: target\n---\nBody',
    '+++\ntitle = "target"\n+++\nBody',
    '---\ntitle: target\n\nNo closing fence',
    '---\ntitle: target\n+++\nBody',
    '---\ntitle: "A\u2028---\u2028target"\n\n---\nBody',
    '    target',
    '~~~ts\ntarget\n~~~',
    '```\ntarget\n```',
    'A `target` here.',
    'A **target** here.',
    '_target_',
    '~~target~~',
    '# target',
    'target\n---',
    '> target',
    '- target',
    '[target](url)',
    '[text](https://example.org/target)',
    '![target](image.png)',
    '[id]: /target',
    'https://example.com/target',
    'a | b\n--- | ---\ntarget | value',
    'A &amp; target',
    'A [target',
    '<!-- target -->',
    '<script>target</script>',
    'Plain <b>target</b>.',
    '<div>\n\ntarget\n\n</div>',
    '<x-card title="target">Hello</x-card>',
  ])('rejects missing, formatted or uncertain source %#', async (source) => {
    await writeFile(path, source)
    await expect(editor.prepare({ slug, oldText })).rejects.toMatchObject({ code: 'unsupported' })
    expect(await readFile(path, 'utf8')).toBe(source)
  })

  it.each([
    ['target and target', oldText],
    ['target\n\ntarget', oldText],
    ['target and `target`', oldText],
    ['banana', 'ana'],
  ])('rejects duplicate and overlapping occurrences %#', async (source, phrase) => {
    await writeFile(path, source)
    await expect(editor.prepare({ slug, oldText: phrase })).rejects.toMatchObject({ code: 'ambiguous' })
  })
})

describe('file boundary', () => {
  it.each(['', '..', '../test-post', 'a/b', 'a\\b', '/tmp/a', 'x%2fy', 'a.md', 'a.mdx', '_a.li', 'A', 'a\0'])(
    'rejects non-slugs %#',
    async (candidate) => {
      await expect(editor.prepare({ slug: candidate, oldText })).rejects.toMatchObject({ code: 'invalid' })
    },
  )

  it('never falls back to MDX or a sidecar and never creates a missing post', async () => {
    const names = ['_test-post.li.md', 'test-post.mdx']
    for (const name of names) await writeFile(join(directory, name), oldText)
    await expect(editor.prepare({ slug, oldText })).rejects.toMatchObject({ code: 'not-found' })
    expect((await readdir(directory)).sort()).toEqual(names)
  })

  it('refuses invalid UTF-8 even outside the selection', async () => {
    const bytes = Buffer.concat([Buffer.from('target\n\n'), Buffer.from([0xc3, 0x28])])
    await writeFile(path, bytes)
    await expect(editor.prepare({ slug, oldText })).rejects.toMatchObject({ code: 'unsupported' })
    expect(await readFile(path)).toEqual(bytes)
  })

  it('refuses a directory with a Markdown extension', async () => {
    await mkdir(path)
    await expect(editor.prepare({ slug, oldText })).rejects.toMatchObject({ code: 'unsupported' })
  })

  it.each(['src', 'src/content', 'src/content/blog', 'src/content/blog/test-post.md'])(
    'rejects a symlink at %s even within the root',
    async (relative) => {
      await writeFile(path, oldText)
      const original = join(root, relative)
      const moved = join(root, 'moved')
      await rename(original, moved)
      await symlink(moved, original)
      await expect(editor.prepare({ slug, oldText })).rejects.toMatchObject({ code: 'unsupported' })
    },
  )

  it('refuses a relative or symlinked repository root', async () => {
    expect(() => createBlogEditor('.')).toThrow('invalid')
    await writeFile(path, oldText)
    const alias = join(root, 'alias')
    await symlink(root, alias)
    await expect(createBlogEditor(alias).prepare({ slug, oldText })).rejects.toMatchObject({
      code: 'unsupported',
    })
  })

  it('rejects hard links to files outside the blog directory', async () => {
    const outside = join(root, 'outside.md')
    await writeFile(outside, oldText)
    await link(outside, path)
    await expect(editor.prepare({ slug, oldText })).rejects.toMatchObject({ code: 'unsupported' })
  })
})
