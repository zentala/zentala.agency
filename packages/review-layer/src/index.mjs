import { createHash, randomUUID } from 'node:crypto'
import { closeSync, constants, fstatSync, lstatSync, openSync, readFileSync, readdirSync, unlinkSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { context, directory } from './paths.mjs'
import { atomicWrite, locked } from './lock.mjs'

const hash = text => createHash('sha256').update(text).digest('hex')
const required = (value, name) => {
  if (typeof value !== 'string' || !value.trim()) throw new Error(`Invalid ${name}`)
  return value
}
const range = (value, length) => {
  if (!Array.isArray(value) || value.length !== 2 || !value.every(Number.isSafeInteger) || value[0] < 0 || value[0] >= value[1] || value[1] > length) throw new Error('Invalid UTF-16 range')
}

const object = value => value !== null && typeof value === 'object' && !Array.isArray(value)
const pair = value => Array.isArray(value) && value.length === 2 && value.every(Number.isSafeInteger) && value[0] >= 0 && value[0] < value[1]
const contained = (inner, outer) => pair(inner) && inner[0] >= outer[0] && inner[1] <= outer[1]

function validAnchorShape(anchor) {
  if (!object(anchor) || typeof anchor.revision !== 'string' || !/^[0-9a-f]{64}$/.test(anchor.revision)) return false
  const { block, quote, raw } = anchor
  if (!object(block) || !pair(block.range) || !['paragraph', 'block', 'component'].includes(block.kind) || typeof block.text !== 'string' || !block.text.trim()) return false
  if (!object(quote) || typeof quote.exact !== 'string' || !quote.exact.trim() || !Number.isSafeInteger(quote.offset) || quote.offset < 0 || block.text.slice(quote.offset, quote.offset + quote.exact.length) !== quote.exact) return false
  if (raw !== undefined && (!object(raw) || !contained(raw.range, block.range) || typeof raw.text !== 'string')) return false
  if (block.kind === 'component' && (!object(block.invocation) || !pair(block.invocation.range) || block.invocation.range[0] !== block.range[0] || block.invocation.range[1] !== block.range[1])) return false
  return true
}

function validateAnchor(anchor, source) {
  if (!validAnchorShape(anchor)) throw new Error('Invalid anchor: raw or component invocation association')
  if (anchor.revision !== hash(source)) throw new Error('Stale source revision')
  range(anchor.block?.range, source.length)
  required(anchor.block.text, 'rendered block text')
  required(anchor.quote?.exact, 'rendered quote')
  const offset = anchor.quote.offset
  if (!Number.isSafeInteger(offset) || offset < 0 || anchor.block.text.slice(offset, offset + anchor.quote.exact.length) !== anchor.quote.exact) throw new Error('Invalid rendered selection')
  if (anchor.block.kind === 'component') {
    if (!anchor.block.invocation || !Array.isArray(anchor.block.invocation.range)) throw new Error('Component requires explicit invocation association')
    range(anchor.block.invocation.range, source.length)
    if (anchor.block.invocation.range[0] !== anchor.block.range[0] || anchor.block.invocation.range[1] !== anchor.block.range[1]) throw new Error('Invalid invocation association')
  }
  if (!['paragraph', 'block', 'component'].includes(anchor.block.kind)) throw new Error('Invalid block kind')
  if (anchor.raw !== undefined) {
    range(anchor.raw.range, source.length)
    if (anchor.raw.range[0] < anchor.block.range[0] || anchor.raw.range[1] > anchor.block.range[1] || source.slice(...anchor.raw.range) !== anchor.raw.text) throw new Error('Invalid raw selection')
  }
  return structuredClone(anchor)
}

function readRegular(file) {
  const fd = openSync(file, constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0))
  try {
    const opened = fstatSync(fd)
    const current = lstatSync(file)
    if (!opened.isFile() || !current.isFile() || opened.dev !== current.dev || opened.ino !== current.ino) throw new Error('Invalid store file')
    return readFileSync(fd, 'utf8')
  } finally { closeSync(fd) }
}

function ensureIgnore(dir) {
  const file = path.join(dir, '.gitignore')
  const expected = '.lock.sqlite*\n.*.json.*.tmp\n.gitignore.*.tmp\n'
  try { writeFileSync(file, expected, { flag: 'wx', mode: 0o600 }) }
  catch (error) { if (error.code !== 'EEXIST') throw error }
  for (let attempt = 0; attempt < 20; attempt++) {
    const contents = readRegular(file)
    if (contents.replace(/\r\n/g, '\n') === expected) return
    if (contents !== '') throw new Error('Review store .gitignore must contain only coordination rules')
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 5)
  }
  // Recover only an empty interrupted initialization without truncating existing content.
  const fd = openSync(file, constants.O_RDWR | (constants.O_NOFOLLOW ?? 0))
  try {
    const opened = fstatSync(fd)
    const current = lstatSync(file)
    if (!opened.isFile() || !current.isFile() || opened.dev !== current.dev || opened.ino !== current.ino) throw new Error('Review store .gitignore changed during initialization')
    if (opened.size !== 0) {
      const contents = readFileSync(fd, 'utf8')
      const after = lstatSync(file)
      if (!after.isFile() || opened.dev !== after.dev || opened.ino !== after.ino || contents.replace(/\r\n/g, '\n') !== expected) throw new Error('Review store .gitignore changed during initialization')
      return
    }
    writeFileSync(fd, expected)
  } finally { closeSync(fd) }
  if (readRegular(file).replace(/\r\n/g, '\n') !== expected) throw new Error('Review store .gitignore changed during initialization')
}


async function access(config, doc, create = false, allowMissing = false) {
  const ctx = await context(config, doc, create, allowMissing)
  if (!ctx.store) return { ...ctx, threadsDir: null }
  const relative = `${ctx.identity.project}/${ctx.identity.collection}/${ctx.identity.file}`
  const threadsDir = await directory(ctx.store, relative, create).catch(error => {
    if (!create && error.code === 'ENOENT') return null
    throw error
  })
  return { ...ctx, threadsDir }
}

function load(ctx, diagnostics = []) {
  if (!ctx.threadsDir) return []
  const threads = []
  for (const name of readdirSync(ctx.threadsDir).filter(name => name.endsWith('.json'))) {
    const file = path.join(ctx.threadsDir, name)
    const text = readRegular(file)
    if (!text.length) { diagnostics.push({ file: name, code: 'empty-thread' }); continue }
    let value
    try { value = JSON.parse(text) } catch { throw new Error(`Malformed thread JSON: ${name}`) }
    const nonempty = item => typeof item === 'string' && item.trim().length > 0
    const doc = object(value) && value.doc
    const anchor = object(value) && value.anchor
    const block = object(anchor) && anchor.block
    const quote = object(anchor) && anchor.quote
    const valid = object(value) && value.formatVersion === 1 && object(doc) && doc.project === ctx.identity.project && doc.collection === ctx.identity.collection && doc.file === ctx.identity.file && typeof value.id === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(value.id) && `${value.id}.json` === name && value.kind === 'comment' && ['open', 'done', 'declined', 'outdated', 'removed'].includes(value.status) && Number.isSafeInteger(value.rev) && value.rev > 0 && nonempty(value.createdBy) && nonempty(value.createdAt) && nonempty(value.updatedAt) && object(anchor) && nonempty(anchor.revision) && object(block) && pair(block.range) && ['paragraph', 'block', 'component'].includes(block.kind) && typeof block.text === 'string' && object(quote) && nonempty(quote.exact) && Number.isSafeInteger(quote.offset) && quote.offset >= 0 && Array.isArray(value.messages) && value.messages.length > 0 && value.messages.every(message => object(message) && nonempty(message.id) && nonempty(message.by) && nonempty(message.body) && nonempty(message.at))
    if (!valid) throw new Error(`Invalid thread file: ${name}`)
    if (!validAnchorShape(anchor) || (value.resolution !== undefined && (!object(value.resolution) || !nonempty(value.resolution.by) || !nonempty(value.resolution.note) || !nonempty(value.resolution.at) || !['open', 'done', 'declined', 'outdated', 'removed'].includes(value.resolution.status)))) throw new Error(`Invalid thread file: ${name}`)
    threads.push(value)
  }
  return threads
}

async function update(config, doc, change) {
  const ctx = await access(config, doc, true)
  ensureIgnore(ctx.threadsDir)
  return locked(path.join(ctx.threadsDir, '.lock.sqlite'), () => {
    for (const name of readdirSync(ctx.threadsDir)) {
      if (/^\.[0-9a-f-]+\.json\.[0-9a-f-]+\.tmp$/.test(name)) unlinkSync(path.join(ctx.threadsDir, name))
    }
    const state = { threads: load(ctx) }
    const source = readRegular(ctx.source)
    const result = change(state, source)
    const file = path.join(ctx.threadsDir, `${result.id}.json`)
    atomicWrite(file, { ...result, formatVersion: 1, doc: ctx.identity })
    return { ...result, formatVersion: 1, doc: ctx.identity }
  })
}

export const sourceRevision = hash

export async function listWithDiagnostics(config, doc) {
  const ctx = await access(config, doc, false, true)
  const diagnostics = []
  const threads = load(ctx, diagnostics)
  let revision
  try { revision = hash(readRegular(ctx.source)) } catch (error) { if (error.code !== 'ENOENT') throw error; revision = null }
  return { threads: threads.map(thread => ({ ...thread, anchorState: thread.anchor.revision === revision ? 'attached' : 'outdated' })), diagnostics }
}

export async function list(config, doc) {
  return (await listWithDiagnostics(config, doc)).threads
}

export async function createThread(config, doc, input) {
  required(input.by, 'author')
  required(input.body, 'body')
  const initial = await context(config, doc)
  validateAnchor(input.anchor, readRegular(initial.source))
  return update(config, doc, (state, source) => {
    const anchor = validateAnchor(input.anchor, source)
    const now = new Date().toISOString()
    const message = { id: randomUUID(), by: required(input.by, 'author'), body: required(input.body, 'body'), at: now }
    const thread = { id: randomUUID(), kind: 'comment', status: 'open', rev: 1, createdBy: message.by, createdAt: now, updatedAt: now, anchor, messages: [message] }
    state.threads.push(thread)
    return thread
  })
}

export async function reply(config, doc, input) {
  required(input.by, 'author')
  required(input.body, 'body')
  required(input.id, 'thread id')
  if (!Number.isSafeInteger(input.rev)) throw new Error('Invalid thread revision')
  if (!(await list(config, doc)).some(thread => thread.id === input.id)) throw new Error('Thread not found')
  return update(config, doc, state => {
    const thread = state.threads.find(item => item.id === input.id)
    if (!thread) throw new Error('Thread not found')
    if (!Number.isSafeInteger(input.rev) || thread.rev !== input.rev) throw new Error('Stale thread revision')
    const now = new Date().toISOString()
    thread.messages.push({ id: randomUUID(), by: required(input.by, 'author'), body: required(input.body, 'body'), at: now })
    thread.status = 'open'
    thread.rev++
    thread.updatedAt = now
    return thread
  })
}

export async function resolve(config, doc, input) {
  required(input.by, 'author')
  required(input.note, 'note')
  required(input.id, 'thread id')
  if (!Number.isSafeInteger(input.rev)) throw new Error('Invalid thread revision')
  if (!['done', 'declined', 'outdated', 'removed', 'open'].includes(input.status)) throw new Error('Invalid status')
  if (!(await list(config, doc)).some(thread => thread.id === input.id)) throw new Error('Thread not found')
  return update(config, doc, state => {
    const thread = state.threads.find(item => item.id === input.id)
    if (!thread) throw new Error('Thread not found')
    if (!Number.isSafeInteger(input.rev) || thread.rev !== input.rev) throw new Error('Stale thread revision')
    if (!['done', 'declined', 'outdated', 'removed', 'open'].includes(input.status)) throw new Error('Invalid status')
    const now = new Date().toISOString()
    thread.status = input.status
    thread.resolution = { by: required(input.by, 'author'), note: required(input.note, 'note'), at: now, status: input.status }
    thread.updatedAt = now
    thread.rev++
    return thread
  })
}
