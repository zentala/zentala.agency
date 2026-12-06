import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdir, mkdtemp, readFile, readdir, rm, symlink, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { spawn, spawnSync } from 'node:child_process'
import { createThread, list, reply, sourceRevision } from '../src/index.mjs'

const base = path.resolve('packages/review-layer/test')
const cli = path.resolve('packages/review-layer/bin/review.mjs')
async function fixture(t) {
  const root = await mkdtemp(path.join(base, '.fixture-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  await mkdir(path.join(root, 'src/content/blog'), { recursive: true })
  const text = '😀 Left **same** phrase right.'
  await writeFile(path.join(root, 'src/content/blog/a.md'), text)
  const config = { root, project: 'one', collections: { blog: 'src/content/blog' } }
  const doc = { collection: 'blog', file: 'a.md' }
  const anchor = { revision: sourceRevision(text), block: { range: [0, text.length], kind: 'paragraph', text: '😀 Left same phrase right.' }, quote: { exact: 'same', offset: 8 }, raw: { range: [10, 14], text: 'same' } }
  return { root, config, doc, anchor }
}
function run(args) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [cli, ...args])
    let out = '', err = ''
    child.stdout.on('data', data => { out += data })
    child.stderr.on('data', data => { err += data })
    child.on('error', reject)
    child.on('close', code => resolve({ code, out, err }))
  })
}

test('CLI reply persists and concurrent stale revisions conflict', async t => {
  const { root, config, doc, anchor } = await fixture(t)
  const thread = await createThread(config, doc, { anchor, by: 'owner', body: 'Question' })
  const configFile = path.join(root, 'config.json')
  const input = path.join(root, 'reply.json')
  await writeFile(configFile, JSON.stringify(config))
  await writeFile(input, JSON.stringify({ id: thread.id, rev: 1, by: 'agent', body: 'Answer' }))
  const args = ['reply', configFile, 'blog', 'a.md', input]
  const results = await Promise.all([run(args), run(args)])
  assert.deepEqual(results.map(item => item.code).sort(), [0, 1])
  assert.match(results.find(item => item.code === 1).err, /Stale thread revision/)
  const reopened = await run(['list', configFile, 'blog', 'a.md'])
  assert.equal(reopened.code, 0)
  assert.equal(JSON.parse(reopened.out)[0].messages[1].body, 'Answer')
  assert.equal((await list(config, doc))[0].rev, 2)
})

test('isolates projects and rejects stale source, escape and symlinks', async t => {
  const { root, config, doc, anchor } = await fixture(t)
  await createThread(config, doc, { anchor, by: 'owner', body: 'Question' })
  assert.equal((await list({ ...config, project: 'two' }, doc)).length, 0)
  await assert.rejects(list(config, { ...doc, file: '../a.md' }), /Invalid/)
  await symlink('a.md', path.join(root, 'src/content/blog/link.md'))
  await assert.rejects(list(config, { ...doc, file: 'link.md' }), /Invalid|Symlink/)
  await writeFile(path.join(root, 'src/content/blog/a.md'), 'changed')
  assert.equal((await list(config, doc))[0].anchorState, 'outdated')
  await assert.rejects(createThread(config, doc, { anchor, by: 'owner', body: 'Question' }), /Stale source/)
  assert.equal((await list(config, doc)).length, 1)
})

test('invalid repeated writes preserve file and temporary files are cleaned', async t => {
  const { config, doc, anchor, root } = await fixture(t)
  const thread = await createThread(config, doc, { anchor, by: 'owner', body: 'Question' })
  for (let i = 0; i < 3; i++) await assert.rejects(reply(config, doc, { id: thread.id, rev: 1, by: 'agent', body: '' }), /body/)
  assert.equal((await list(config, doc))[0].rev, 1)
  const store = path.join(root, 'src/content/.review/one/blog/a.md')
  assert.equal((await readdir(store)).filter(name => name.endsWith('.tmp')).length, 0)
  assert.equal(JSON.parse(await readFile(path.join(store, (await readdir(store)).find(name => name.endsWith('.json'))))).id, thread.id)
})

test('atomic write failure cleans up and a dead lock holder releases its lock', async t => {
  const { root } = await fixture(t)
  const { atomicWrite, locked } = await import('../src/lock.mjs')
  const target = path.join(root, 'target')
  await mkdir(target)
  assert.throws(() => atomicWrite(target, { value: 1 }))
  assert.deepEqual((await readdir(root)).filter(name => name.endsWith('.tmp')), [])
  const lock = path.join(root, 'test.lock')
  const modulePath = new URL('../src/lock.mjs', import.meta.url).href
  const holder = spawn(process.execPath, ['--input-type=module', '-e', `import { locked } from ${JSON.stringify(modulePath)}; locked(${JSON.stringify(lock)}, () => { console.log('locked'); Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0); });`], { stdio: ['ignore', 'pipe', 'ignore'] })
  await new Promise(resolve => holder.stdout.once('data', resolve))
  holder.kill('SIGKILL')
  await new Promise(resolve => holder.once('close', resolve))
  assert.equal(await locked(lock, async () => 'recovered'), 'recovered')
})

test('concurrent independent threads survive and interrupted temporary writes are removed', async t => {
  const { root, config, doc, anchor } = await fixture(t)
  const configFile = path.join(root, 'config.json')
  const input = path.join(root, 'ask.json')
  await writeFile(configFile, JSON.stringify(config))
  await writeFile(input, JSON.stringify({ anchor, by: 'owner', body: 'Question' }))
  const args = ['ask', configFile, 'blog', 'a.md', input]
  const results = await Promise.all(Array.from({ length: 5 }, () => run(args)))
  assert.deepEqual(results.map(item => item.code), [0, 0, 0, 0, 0])
  assert.equal((await list(config, doc)).length, 5)
  const store = path.join(root, 'src/content/.review/one/blog/a.md')
  const files = (await readdir(store)).filter(item => item.endsWith('.json'))
  assert.equal(files.length, 5)
  const name = files[0]
  const orphan = path.join(store, `.${name}.aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa.tmp`)
  await writeFile(orphan, '{incomplete')
  const thread = (await list(config, doc))[0]
  await reply(config, doc, { id: thread.id, rev: thread.rev, by: 'agent', body: 'Answer' })
  await assert.rejects(readFile(orphan), { code: 'ENOENT' })
  assert.equal((await list(config, doc)).length, 5)
})

test('component anchors require explicit association and raw text must match', async t => {
  const { config, doc, anchor } = await fixture(t)
  const component = { ...anchor, block: { ...anchor.block, kind: 'component' } }
  await assert.rejects(createThread(config, doc, { anchor: component, by: 'owner', body: 'Q' }), /association/)
  const invalid = { ...anchor, raw: { ...anchor.raw, text: 'wrong' } }
  await assert.rejects(createThread(config, doc, { anchor: invalid, by: 'owner', body: 'Q' }), /raw/)
})

test('killed writer leaves old JSON readable and the next writer cleans its temporary file', async t => {
  const { root, config, doc, anchor } = await fixture(t)
  const thread = await createThread(config, doc, { anchor, by: 'owner', body: 'Question' })
  const store = path.join(root, 'src/content/.review/one/blog/a.md')
  const lock = path.join(store, '.lock.sqlite')
  const orphan = path.join(store, `.${thread.id}.json.aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa.tmp`)
  const modulePath = new URL('../src/lock.mjs', import.meta.url).href
  const script = `import { locked } from ${JSON.stringify(modulePath)}; import { writeFileSync } from 'node:fs'; locked(${JSON.stringify(lock)}, () => { writeFileSync(${JSON.stringify(orphan)}, '{partial'); console.log('locked'); Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0); });`
  const child = spawn(process.execPath, ['--input-type=module', '-e', script], { stdio: ['ignore', 'pipe', 'ignore'] })
  await new Promise(resolve => child.stdout.once('data', resolve))
  child.kill('SIGKILL')
  await new Promise(resolve => child.once('close', resolve))
  assert.equal((await list(config, doc))[0].messages.length, 1)
  await reply(config, doc, { id: thread.id, rev: 1, by: 'agent', body: 'Recovered' })
  await assert.rejects(readFile(orphan), { code: 'ENOENT' })
  assert.equal((await list(config, doc))[0].messages.length, 2)
})

test('deleted document leaves thread readable and lock symlinks are refused', async t => {
  const { root, config, doc, anchor } = await fixture(t)
  const thread = await createThread(config, doc, { anchor, by: 'owner', body: 'Question' })
  await rm(path.join(root, 'src/content/blog/a.md'))
  assert.equal((await list(config, doc))[0].anchorState, 'outdated')
  await writeFile(path.join(root, 'src/content/blog/a.md'), '😀 Left **same** phrase right.')
  const lock = path.join(root, 'src/content/.review/one/blog/a.md/.lock.sqlite')
  await rm(lock)
  await symlink(path.join(root, 'outside-lock'), lock)
  await assert.rejects(reply(config, doc, { id: thread.id, rev: 1, by: 'agent', body: 'Answer' }), /Invalid lock file/)
})

test('cleanup failures after persistence do not report a failed write and close is always attempted', async () => {
  const { locked } = await import('../src/lock.mjs')
  let closed = false
  const db = { exec(sql) { if (sql === 'COMMIT' || sql === 'ROLLBACK') throw Error(sql) }, close() { closed = true; throw Error('close') } }
  assert.equal(locked('unused', () => 'persisted', () => db), 'persisted')
  assert.equal(closed, true)
  closed = false
  assert.throws(() => locked('unused', () => { throw Error('write failed') }, () => db), /write failed/)
  assert.equal(closed, true)
})

test('missing directories, diagnostics, JSON key order, and all collection overlap', async t => {
  const { root, config, doc, anchor } = await fixture(t)
  const { listWithDiagnostics } = await import('../src/index.mjs')
  const thread = await createThread(config, doc, { anchor, by: 'owner', body: 'Q' })
  const dir = path.join(root, 'src/content/.review/one/blog/a.md')
  const file = path.join(dir, `${thread.id}.json`)
  const data = JSON.parse(await readFile(file, 'utf8'))
  data.doc = { file: data.doc.file, project: data.doc.project, collection: data.doc.collection }
  await writeFile(file, JSON.stringify(data))
  await writeFile(path.join(dir, 'empty.json'), '')
  let result = await listWithDiagnostics(config, doc)
  assert.equal(result.threads.length, 1)
  assert.deepEqual(result.diagnostics, [{ file: 'empty.json', code: 'empty-thread' }])
  await writeFile(path.join(dir, 'bad.json'), '{')
  await assert.rejects(list(config, doc), /bad\.json/)
  await rm(path.join(dir, 'bad.json'))
  await rm(path.join(root, 'src/content/blog'), { recursive: true })
  await mkdir(path.join(root, 'src/content/blog'))
  result = await listWithDiagnostics(config, doc)
  assert.equal(result.threads[0].anchorState, 'outdated')
  await assert.rejects(list({ ...config, collections: { ...config.collections, hidden: 'src/content' } }, doc), /overlaps/)
  await assert.rejects(list(config, { ...doc, file: 'CON.txt' }), /Invalid/)
})

test('invalid new thread creates no store and git ignores only coordination files', async t => {
  const { root, config, doc, anchor } = await fixture(t)
  await assert.rejects(createThread(config, doc, { anchor, by: 'owner', body: '' }), /body/)
  await assert.rejects(readdir(path.join(root, 'src/content/.review')), { code: 'ENOENT' })
  await createThread(config, doc, { anchor, by: 'owner', body: 'Q' })
  const dir = path.join(root, 'src/content/.review/one/blog/a.md')
  const ignored = await readFile(path.join(dir, '.gitignore'), 'utf8')
  assert.match(ignored, /\.lock\.sqlite\*/)
  assert.doesNotMatch(ignored, /^\*\.json$/m)
  const names = await readdir(dir)
  const json = names.find(name => name.endsWith('.json'))
  assert.equal(spawnSync('git', ['check-ignore', '--no-index', path.join(dir, '.lock.sqlite')]).status, 0)
  assert.equal(spawnSync('git', ['check-ignore', '--no-index', path.join(dir, json)]).status, 1)
})

test('malformed thread shapes identify the file', async t => {
  const { root, config, doc, anchor } = await fixture(t)
  const thread = await createThread(config, doc, { anchor, by: 'owner', body: 'Q' })
  const file = path.join(root, 'src/content/.review/one/blog/a.md', `${thread.id}.json`)
  const valid = JSON.parse(await readFile(file, 'utf8'))
  for (const bad of [null, 1, [], {}, { ...valid, anchor: null }, { ...valid, anchor: { ...valid.anchor, raw: null } }, { ...valid, messages: [null] }, { ...valid, rev: '1' }]) {
    await writeFile(file, JSON.stringify(bad))
    await assert.rejects(list(config, doc), new RegExp(thread.id))
  }
})

test('portable device names and canonical collection aliases are rejected', async t => {
  const { root, config, doc } = await fixture(t)
  for (const file of ['COM¹.txt', 'lPt².md', 'COM³', 'NUL .txt', 'abc~1.md', 'part./a.md']) {
    await assert.rejects(list(config, { ...doc, file }), /Invalid/)
  }
  await assert.rejects(list({ ...config, collections: { ...config.collections, alias: 'src/content/.REVIEW' } }, doc), /overlaps/)
  await mkdir(path.join(root, 'src/content/.review'), { recursive: true })
  await symlink('.review', path.join(root, 'src/content/alias'))
  await assert.rejects(list({ ...config, collections: { ...config.collections, alias: 'src/content/alias' } }, doc), /overlaps/)
})

test('negated coordination ignore rules fail closed before creating lock files', async t => {
  const { root, config, doc, anchor } = await fixture(t)
  const dir = path.join(root, 'src/content/.review/one/blog/a.md')
  await mkdir(dir, { recursive: true })
  await writeFile(path.join(dir, '.gitignore'), '.lock.sqlite*\n.*.json.*.tmp\n.gitignore.*.tmp\n!.lock.sqlite\n')
  await assert.rejects(createThread(config, doc, { anchor, by: 'owner', body: 'Q' }), /only coordination rules/)
  assert.deepEqual(await readdir(dir), ['.gitignore'])
})

test('null raw anchor is rejected before persistence and valid threads remain readable', async t => {
  const { config, doc, anchor } = await fixture(t)
  await assert.rejects(createThread(config, doc, { anchor: { ...anchor, raw: null }, by: 'owner', body: 'Q' }), /Invalid anchor/)
  assert.deepEqual(await list(config, doc), [])
  const thread = await createThread(config, doc, { anchor, by: 'owner', body: 'Q' })
  await reply(config, doc, { id: thread.id, rev: 1, by: 'agent', body: 'A' })
  assert.equal((await list(config, doc))[0].messages.length, 2)
})

test('equivalent CRLF ignore and empty interrupted initialization are recoverable', async t => {
  const { root, config, doc, anchor } = await fixture(t)
  const dir = path.join(root, 'src/content/.review/one/blog/a.md')
  await mkdir(dir, { recursive: true })
  const ignore = path.join(dir, '.gitignore')
  const crlf = '.lock.sqlite*\r\n.*.json.*.tmp\r\n.gitignore.*.tmp\r\n'
  await writeFile(ignore, crlf)
  await createThread(config, doc, { anchor, by: 'owner', body: 'Q' })
  assert.equal(await readFile(ignore, 'utf8'), crlf)
  await writeFile(ignore, '')
  await createThread(config, doc, { anchor, by: 'owner', body: 'Q2' })
  assert.equal(await readFile(ignore, 'utf8'), crlf.replace(/\r\n/g, '\n'))
  assert.equal((await list(config, doc)).length, 2)
  await writeFile(ignore, 'custom rules\n')
  await assert.rejects(createThread(config, doc, { anchor, by: 'owner', body: 'Q3' }), /only coordination rules/)
  assert.equal(await readFile(ignore, 'utf8'), 'custom rules\n')
})

test('ignore initialization accepts a cooperating writer completing after the last read', async t => {
  const { root, config, doc, anchor } = await fixture(t)
  const dir = path.join(root, 'src/content/.review/one/blog/a.md')
  await mkdir(dir, { recursive: true })
  const ignore = path.join(dir, '.gitignore')
  await writeFile(ignore, '')
  const fs = await import('node:fs')
  const { syncBuiltinESMExports } = await import('node:module')
  const original = fs.default.fstatSync
  const originalOpen = fs.default.openSync
  let recoveryFd
  t.mock.method(fs.default, 'openSync', function (file, flags, ...args) {
    const fd = originalOpen(file, flags, ...args)
    if (file === ignore && (flags & fs.constants.O_RDWR) === fs.constants.O_RDWR) recoveryFd = fd
    return fd
  })
  let expected = '.lock.sqlite*\r\n.*.json.*.tmp\r\n.gitignore.*.tmp\r\n'
  let injected = false
  t.mock.method(fs.default, 'fstatSync', function (fd, ...args) {
    const stat = original(fd, ...args)
    if (!injected && fd === recoveryFd && stat.size === 0) {
      injected = true
      fs.writeFileSync(ignore, expected)
      return original(fd, ...args)
    }
    return stat
  })
  syncBuiltinESMExports()
  try {
    await createThread(config, doc, { anchor, by: 'owner', body: 'Q' })
    assert.equal(injected, true)
    assert.equal(await readFile(ignore, 'utf8'), expected)
    assert.equal((await list(config, doc)).length, 1)
    await writeFile(ignore, '')
    expected = 'unrelated content\n'
    recoveryFd = undefined
    injected = false
    await assert.rejects(createThread(config, doc, { anchor, by: 'owner', body: 'Q2' }), /changed during initialization/)
    assert.equal(injected, true)
    assert.equal(await readFile(ignore, 'utf8'), expected)
    assert.equal((await list(config, doc)).length, 1)
  } finally {
    t.mock.restoreAll()
    syncBuiltinESMExports()
  }
})
