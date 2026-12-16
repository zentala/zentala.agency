import { randomUUID } from 'node:crypto'
import { constants, type BigIntStats } from 'node:fs'
import fs from 'node:fs/promises'
import { dirname, isAbsolute, join, resolve } from 'node:path'
import {
  EditError,
  fileVersion,
  planCorrection,
  prepareSelection,
  validateInput,
  type Correction,
  type Prepared,
  type Selection,
} from './sourceFile'

export { EditError, type Correction, type Prepared, type Selection }

export type SaveResult =
  | { changed: false; version: string; inverse: null }
  | { changed: true; version: string; inverse: Correction }

const writes = new Map<string, Promise<void>>()

async function serialized(path: string, save: () => Promise<SaveResult>) {
  const current = (writes.get(path) ?? Promise.resolve()).then(save)
  const settled = current.then(
    () => {},
    () => {},
  )
  writes.set(path, settled)
  try {
    return await current
  } finally {
    if (writes.get(path) === settled) writes.delete(path)
  }
}

function sameFile(a: BigIntStats, b: BigIntStats) {
  return a.dev === b.dev && a.ino === b.ino && a.ctimeNs === b.ctimeNs && a.mode === b.mode
}

async function checkDirectory(path: string) {
  // Compare the whole canonical path, including the trusted root and its parents.
  if ((await fs.realpath(dirname(path))) !== dirname(path)) throw new EditError('unsupported')
}

async function readSource(path: string) {
  await checkDirectory(path)
  const stat = await fs.lstat(path, { bigint: true })
  if (!stat.isFile() || stat.nlink !== 1n) throw new EditError('unsupported')
  const file = await fs.open(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK)
  try {
    if (!sameFile(stat, await file.stat({ bigint: true }))) throw new EditError('stale')
    const bytes = await file.readFile()
    if (!sameFile(stat, await fs.lstat(path, { bigint: true }))) throw new EditError('stale')
    // Preserve the BOM as a character so encoding the edited text reproduces it.
    const text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes)
    return { path, stat, text, version: fileVersion(bytes) }
  } finally {
    await file.close()
  }
}

type Source = Awaited<ReturnType<typeof readSource>>

async function replace(source: Source, bytes: Buffer) {
  const { path, stat, version } = source
  await checkDirectory(path)
  const temporary = join(dirname(path), `.blog-edit-${randomUUID()}.tmp`)
  const file = await fs.open(temporary, 'wx', 0o600)
  try {
    let staged: BigIntStats
    try {
      await file.writeFile(bytes)
      await file.chmod(Number(stat.mode & 0o7777n))
      staged = await file.stat({ bigint: true })
    } finally {
      await file.close()
    }
    if (!sameFile(staged, await fs.lstat(temporary, { bigint: true }))) throw new EditError('stale')
    const current = await readSource(path)
    if (!sameFile(stat, current.stat) || version !== current.version) throw new EditError('stale')
    // The queue protects this process only. An unrelated writer can still change
    // the path between this last comparison and rename. Rename is not a CAS.
    await fs.rename(temporary, path)
  } catch (error) {
    await fs.rm(temporary, { force: true })
    throw error
  }
}

async function guarded<T>(operation: () => Promise<T>): Promise<T> {
  try {
    return await operation()
  } catch (error) {
    if (error instanceof EditError) throw error
    switch ((error as NodeJS.ErrnoException)?.code) {
      case 'ENOENT':
        throw new EditError('not-found')
      case 'ENOTDIR':
      case 'ELOOP':
      case 'ERR_ENCODING_INVALID_ENCODED_DATA':
        throw new EditError('unsupported')
      default:
        throw new EditError('io')
    }
  }
}

/** Supply the repository root from server configuration only, never from a request. */
export function createBlogEditor(repositoryRoot: string) {
  if (!isAbsolute(repositoryRoot)) throw new EditError('invalid')
  const directory = resolve(repositoryRoot, 'src', 'content', 'blog')

  function prepare(input: Selection): Promise<Prepared> {
    return guarded(async () => {
      const selection = validateInput(input)
      const source = await readSource(join(directory, `${selection.slug}.md`))
      return prepareSelection(source, selection)
    })
  }

  function apply(input: Correction): Promise<SaveResult> {
    return guarded(async () => {
      const edit = validateInput(input, true)
      const path = join(directory, `${edit.slug}.md`)
      return serialized(path, async () => {
        const source = await readSource(path)
        const plan = planCorrection(source, edit)
        if (!plan) return { changed: false, version: source.version, inverse: null }
        await replace(source, plan.bytes)
        return { changed: true, version: plan.inverse.version, inverse: plan.inverse }
      })
    })
  }

  return { prepare, apply }
}
