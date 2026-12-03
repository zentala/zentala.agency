import { createHash, randomUUID } from 'node:crypto'
import { lstatSync, readFileSync, readdirSync, unlinkSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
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

function validateAnchor(anchor, source) {
  if (!anchor || anchor.revision !== hash(source)) throw new Error('Stale source revision')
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
  if (anchor.raw) {
    range(anchor.raw.range, source.length)
    if (anchor.raw.range[0] < anchor.block.range[0] || anchor.raw.range[1] > anchor.block.range[1] || source.slice(...anchor.raw.range) !== anchor.raw.text) throw new Error('Invalid raw selection')
  }
  return structuredClone(anchor)
}

function regular(file) {
  if (!lstatSync(file).isFile()) throw new Error('Invalid store file')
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

function load(ctx) {
  if (!ctx.threadsDir) return []
  return readdirSync(ctx.threadsDir).filter(name => name.endsWith('.json')).map(name => {
    const file = path.join(ctx.threadsDir, name)
    regular(file)
    const value = JSON.parse(readFileSync(file, 'utf8'))
    if (value.formatVersion !== 1 || JSON.stringify(value.doc) !== JSON.stringify(ctx.identity) || `${value.id}.json` !== name || !Array.isArray(value.messages)) throw new Error('Invalid thread file')
    return value
  })
}

async function update(config, doc, change) {
  const ctx = await access(config, doc, true)
  return locked(path.join(ctx.threadsDir, '.lock.sqlite'), () => {
    for (const name of readdirSync(ctx.threadsDir)) {
      if (/^\.[0-9a-f-]+\.json\.[0-9a-f-]+\.tmp$/.test(name)) unlinkSync(path.join(ctx.threadsDir, name))
    }
    const state = { threads: load(ctx) }
    const source = readFileSync(ctx.source, 'utf8')
    const result = change(state, source)
    const file = path.join(ctx.threadsDir, `${result.id}.json`)
    atomicWrite(file, { ...result, formatVersion: 1, doc: ctx.identity })
    return { ...result, formatVersion: 1, doc: ctx.identity }
  })
}

export const sourceRevision = hash

export async function list(config, doc) {
  const ctx = await access(config, doc, false, true)
  const threads = load(ctx)
  const revision = await readFile(ctx.source, 'utf8').then(hash).catch(error => { if (error.code === 'ENOENT') return null; throw error })
  return threads.map(thread => ({ ...thread, anchorState: thread.anchor.revision === revision ? 'attached' : 'outdated' }))
}

export async function createThread(config, doc, input) {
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
