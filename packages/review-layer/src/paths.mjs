import { lstat, mkdir, realpath } from 'node:fs/promises'
import path from 'node:path'

async function canonicalPotential(target) {
  const suffix = []
  let current = target
  for (;;) {
    try { return { path: path.join(await realpath(current), ...suffix), complete: suffix.length === 0 } }
    catch (error) {
      if (error.code !== 'ENOENT') throw error
      const parent = path.dirname(current)
      if (parent === current) throw error
      suffix.unshift(path.basename(current))
      current = parent
    }
  }
}

function overlaps(first, second) {
  const conservative = !first.complete || !second.complete
  const normalize = value => conservative ? value.normalize('NFC').toLowerCase() : value
  const a = path.relative(normalize(first.path), normalize(second.path))
  const b = path.relative(normalize(second.path), normalize(first.path))
  const within = value => value === '' || (value !== '..' && !value.startsWith(`..${path.sep}`) && !path.isAbsolute(value))
  return within(a) || within(b)
}

function inside(root, target) {
  const relative = path.relative(root, target)
  return relative !== '' && !relative.startsWith(`..${path.sep}`) && relative !== '..' && !path.isAbsolute(relative)
}

export function relativePath(value) {
  if (typeof value !== 'string' || !value || value.includes('\\') || path.posix.isAbsolute(value) || value.split('/').some(part => !part || part === '.' || part === '..' || /[<>:"|?*\x00-\x1f]/.test(part) || /[. ]$/.test(part) || /^(con|prn|aux|nul|conin\$|conout\$|clock\$|com[1-9¹²³]|lpt[1-9¹²³])(?:[ .]|$)/i.test(part) || /~[0-9]/.test(part))) throw new Error('Invalid relative path')
  return value
}

export async function directory(root, relative, create = false) {
  let current = root
  for (const part of relativePath(relative).split('/')) {
    current = path.join(current, part)
    if (create) await mkdir(current).catch(error => { if (error.code !== 'EEXIST') throw error })
    const stat = await lstat(current)
    if (stat.isSymbolicLink() || !stat.isDirectory()) throw new Error('Invalid directory')
    if (!inside(root, await realpath(current))) throw new Error('Path escapes root')
  }
  return current
}

export async function context(config, doc, create = false, allowMissing = false) {
  if (!config || typeof config.project !== 'string' || !/^[a-zA-Z0-9_-]+$/.test(config.project)) throw new Error('Invalid project')
  relativePath(config.project)
  const root = await realpath(config.root)
  const collection = relativePath(doc.collection)
  if (collection.includes('/') || !Object.hasOwn(config.collections, collection)) throw new Error('Unknown collection')
  const collectionPath = relativePath(config.collections[collection])
  const content = await directory(root, collectionPath).catch(error => {
    if (allowMissing && error.code === 'ENOENT') return path.join(root, collectionPath)
    throw error
  })
  const file = relativePath(doc.file)
  const source = path.join(content, file)
  let sourceReal = source
  const components = file.split('/')
  let current = content
  for (const [index, part] of components.entries()) {
    current = path.join(current, part)
    let stat
    try { stat = await lstat(current) } catch (error) {
      if (allowMissing && error.code === 'ENOENT') break
      throw error
    }
    if (stat.isSymbolicLink()) throw new Error('Symlink document')
    if (index < components.length - 1 && !stat.isDirectory()) throw new Error('Invalid document')
    if (index === components.length - 1 && !stat.isFile()) throw new Error('Invalid document')
    sourceReal = await realpath(current)
    if (!inside(content, sourceReal)) throw new Error('Invalid document')
  }
  sourceReal = source
  const storePath = relativePath(config.store ?? 'src/content/.review')
  if (storePath !== 'src/content/.review' && !storePath.startsWith('src/content/.review/')) throw new Error('Invalid store location')
  const canonicalStore = await canonicalPotential(path.join(root, storePath))
  for (const value of Object.values(config.collections)) {
    const collectionRoot = await canonicalPotential(path.join(root, relativePath(value)))
    if (overlaps(collectionRoot, canonicalStore)) throw new Error('Store overlaps collection')
  }
  const store = create ? await directory(root, storePath, true) : await directory(root, storePath).catch(error => { if (error.code === 'ENOENT') return null; throw error })
  return { root, source: sourceReal, store, identity: { project: config.project, collection, file } }
}
