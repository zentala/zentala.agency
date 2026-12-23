import { createHash } from 'node:crypto'
import fs from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createBlogEditor, type Correction } from '@/lib/dev/blog-edit/writeFile'

const slug = 'article'
const oldText = 'Old phrase'
const newText = 'Nowe słowa 👩‍💻'
const source = '---\ntitle: Example\n---\n\nOld phrase in the post.'
let root: string
let directory: string
let path: string
let editor: ReturnType<typeof createBlogEditor>

beforeEach(async () => {
  root = await fs.mkdtemp(join(tmpdir(), 'agency-save-'))
  directory = join(root, 'src/content/blog')
  await fs.mkdir(directory, { recursive: true })
  path = join(directory, slug + '.md')
  await fs.writeFile(path, source)
  editor = createBlogEditor(root)
})

afterEach(async () => {
  vi.restoreAllMocks()
  await fs.rm(root, { recursive: true, force: true })
})

async function correction() {
  return { ...(await editor.prepare({ slug, oldText })), newText }
}

async function expectOnlyPost(content: string) {
  expect(await fs.readdir(directory)).toEqual([slug + '.md'])
  expect(await fs.readFile(path)).toEqual(Buffer.from(content))
}

it.each([
  ['\n', ''],
  ['\r\n', ''],
  ['\n', '\n'],
  ['\r\n', '\r\n'],
])('preserves untouched bytes and mode, then undoes after browser reload %#', async (eol, final) => {
  const prefix = ['\uFEFF---', 'title: Old phrase', '---', '', 'Żółć 😀 e\u0301. ', '', 'Before '].join(eol)
  const suffix = ' here.' + eol + eol + 'Trailing spaces.  ' + final
  const original = prefix + oldText + suffix
  const expected = prefix + newText + suffix
  await fs.writeFile(path, original)
  await fs.chmod(path, 0o764)
  // Windows keeps only the read-only bit, so compare with what the disk stored.
  const { mode } = await fs.stat(path)
  const saved = await editor.apply(await correction())
  await expectOnlyPost(expected)
  expect((await fs.stat(path)).mode).toBe(mode)
  expect(saved.changed).toBe(true)
  expect(saved.version).toBe(createHash('sha256').update(expected).digest('hex'))
  expect(saved.inverse).toEqual({
    slug,
    oldText: newText,
    newText: oldText,
    start: prefix.length,
    version: saved.version,
    proof: expect.any(String),
  })
  const undo = JSON.parse(JSON.stringify(saved.inverse))
  const restored = await createBlogEditor(root).apply(undo)
  expect(restored.version).toBe(createHash('sha256').update(original).digest('hex'))
  await expectOnlyPost(original)
})

it('does not touch the file for unchanged input', async () => {
  const before = await fs.stat(path, { bigint: true })
  const prepared = await editor.prepare({ slug, oldText })
  const result = await editor.apply({ ...prepared, newText: oldText })
  expect(result).toEqual({ changed: false, version: prepared.version, inverse: null })
  expect(await fs.stat(path, { bigint: true })).toMatchObject({ ino: before.ino, ctimeNs: before.ctimeNs })
  await expectOnlyPost(source)
})

it('only undoes the saved occurrence even if its replacement occurs elsewhere', async () => {
  const original = source + '\n\n' + newText
  await fs.writeFile(path, original)
  const saved = await editor.apply(await correction())
  if (!saved.changed) throw new Error('Expected a correction')
  const current = original.replace(oldText, newText)
  for (const tamper of [{ start: current.lastIndexOf(newText) }, { newText: 'Forged' }, { path }]) {
    await expect(editor.apply({ ...saved.inverse, ...tamper })).rejects.toMatchObject({ code: 'invalid' })
    await expectOnlyPost(current)
  }
  await editor.apply(saved.inverse)
  await expectOnlyPost(original)
})

it('rejects stale undo after an unrelated change to the header', async () => {
  const saved = await editor.apply(await correction())
  if (!saved.changed) throw new Error('Expected a correction')
  const changed = source.replace(oldText, newText).replace('Example', 'Changed')
  await fs.writeFile(path, changed)
  await expect(editor.apply(saved.inverse)).rejects.toMatchObject({ code: 'stale' })
  await expectOnlyPost(changed)
})

it.each([null, undefined, {}, [], ''])('rejects missing or malformed apply input %#', async (input) => {
  await expect(editor.apply(input as Correction)).rejects.toMatchObject({ code: 'invalid' })
  await expectOnlyPost(source)
})

it('rejects missing fields, paths, arbitrary offsets and altered selections', async () => {
  const input = await correction()
  for (const key of Object.keys(input)) {
    for (const value of [undefined, null, '']) {
      await expect(editor.apply({ ...input, [key]: value })).rejects.toMatchObject({ code: 'invalid' })
    }
  }
  for (const change of [
    { slug: '../article' },
    { path },
    { root },
    { body: 'new document' },
    { start: -1 },
    { start: input.start + 1 },
    { oldText: 'in the post' },
    { proof: '0'.repeat(64) },
    { newText: '  ' },
  ]) {
    await expect(editor.apply({ ...input, ...change })).rejects.toMatchObject({ code: 'invalid' })
  }
  await expectOnlyPost(source)
})

it.each([
  'a\nb',
  'a\rb',
  '\u0000',
  '\udfff',
  'text\u2029more',
  '**bold**',
  '`code`',
  '<img src=x>',
  '[link](url)',
  '# heading',
  '> quote',
  '- item',
  '1. item',
  '---',
  'https://example.org',
  'www.example.com',
  'me@example.com',
  '&amp;',
  '    indented',
])('rejects syntax, controls or malformed replacement %#', async (replacement) => {
  await expect(editor.apply({ ...(await correction()), newText: replacement })).rejects.toMatchObject({
    code: 'unsupported',
  })
  await expectOnlyPost(source)
})

it('reparses the result to refuse syntax assembled across the edit boundary', async () => {
  const original = oldText + '. A sentence'
  await fs.writeFile(path, original)
  await expect(editor.apply({ ...(await correction()), newText: '1' })).rejects.toMatchObject({
    code: 'unsupported',
  })
  await expectOnlyPost(original)
})

it('rechecks the complete file even on a no-op', async () => {
  const edit = await correction()
  const changed = source + '\n'
  await fs.writeFile(path, changed)
  await expect(editor.apply(edit)).rejects.toMatchObject({ code: 'stale' })
  await expect(editor.apply({ ...edit, newText: oldText })).rejects.toMatchObject({ code: 'stale' })
  await expectOnlyPost(changed)
})

it('never recreates a deleted file or follows a symlink substituted after prepare', async () => {
  const edit = await correction()
  const outside = join(root, 'other.md')
  await fs.rename(path, outside)
  await expect(editor.apply(edit)).rejects.toMatchObject({ code: 'not-found' })
  expect(await fs.readdir(directory)).toEqual([])
  await fs.symlink(outside, path)
  await expect(editor.apply(edit)).rejects.toMatchObject({ code: 'unsupported' })
  expect(await fs.readlink(path)).toBe(outside)
  expect(await fs.readFile(outside, 'utf8')).toBe(source)
})

it('serializes competing editors for the same post with one winner', async () => {
  const input = await correction()
  const results = await Promise.allSettled([
    editor.apply(input),
    createBlogEditor(root).apply({ ...input, newText: 'Second' }),
  ])
  expect(results).toMatchObject([
    { status: 'fulfilled', value: { changed: true } },
    { status: 'rejected', reason: { code: 'stale' } },
  ])
  await expectOnlyPost(source.replace(oldText, newText))
})

it('binds a selection to one post even when a second post has identical bytes', async () => {
  const other = join(directory, 'copy.md')
  await fs.writeFile(other, source)
  await expect(editor.apply({ ...(await correction()), slug: 'copy' })).rejects.toMatchObject({
    code: 'invalid',
  })
  expect(await fs.readFile(other, 'utf8')).toBe(source)
})

it('keeps an external write after staging and removes the staged file', async () => {
  const edit = await correction()
  const changed = source + ' External edit.'
  const open = fs.open
  let staged = false
  vi.spyOn(fs, 'open').mockImplementation(async (name, flags, mode) => {
    const file = await open(name, flags, mode)
    if (flags === 'wx') {
      const close = file.close.bind(file)
      vi.spyOn(file, 'close').mockImplementation(async () => {
        await close()
        staged = true
        await fs.writeFile(path, changed)
      })
    }
    return file
  })
  await expect(editor.apply(edit)).rejects.toMatchObject({ code: 'stale' })
  expect(staged).toBe(true)
  await expectOnlyPost(changed)
})

it('cleans up a failed atomic rename and releases the queue for a retry', async () => {
  const edit = await correction()
  const rename = vi.spyOn(fs, 'rename').mockRejectedValueOnce(new Error('synthetic failure'))
  await expect(editor.apply(edit)).rejects.toMatchObject({ code: 'io', message: 'io' })
  expect(rename).toHaveBeenCalledWith(expect.any(String), path)
  expect(dirname(String(rename.mock.calls[0][0]))).toBe(directory)
  await expectOnlyPost(source)
  await editor.apply(edit)
  await expectOnlyPost(source.replace(oldText, newText))
})
