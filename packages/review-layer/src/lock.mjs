import { randomUUID } from 'node:crypto'
import { closeSync, fsyncSync, lstatSync, openSync, renameSync, unlinkSync, writeFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import path from 'node:path'

export function locked(lockfile, action, openDatabase = file => new DatabaseSync(file)) {
  for (const file of [lockfile, `${lockfile}-journal`, `${lockfile}-wal`, `${lockfile}-shm`]) {
    try { if (!lstatSync(file).isFile()) throw new Error('Invalid lock file') }
    catch (error) { if (error.code !== 'ENOENT') throw error }
  }
  const db = openDatabase(lockfile)
  let transaction = false
  let committed = false
  let result
  let failure
  try {
    db.exec('PRAGMA busy_timeout = 15000; BEGIN IMMEDIATE')
    transaction = true
    result = action()
    committed = true
    db.exec('COMMIT')
    transaction = false
  } catch (error) {
    failure = error
  } finally {
    if (transaction) {
      try { db.exec('ROLLBACK') } catch (error) { if (!failure) failure = error }
    }
    try { db.close() } catch (error) { if (!failure) failure = error }
  }
  if (failure && !committed) throw failure
  return result
}

export function atomicWrite(file, value) {
  const temporary = path.join(path.dirname(file), `.${path.basename(file)}.${randomUUID()}.tmp`)
  let fd
  let committed = false
  try {
    fd = openSync(temporary, 'wx', 0o600)
    writeFileSync(fd, `${JSON.stringify(value, null, 2)}\n`)
    fsyncSync(fd)
    closeSync(fd)
    fd = undefined
    renameSync(temporary, file)
    committed = true
  } finally {
    if (fd !== undefined) closeSync(fd)
    if (!committed) try { unlinkSync(temporary) } catch (error) { if (error.code !== 'ENOENT') throw error }
  }
}
