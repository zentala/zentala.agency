import { randomUUID } from 'node:crypto'
import { closeSync, fsyncSync, lstatSync, openSync, renameSync, unlinkSync, writeFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import path from 'node:path'

export function locked(lockfile, action) {
  for (const file of [lockfile, `${lockfile}-journal`, `${lockfile}-wal`, `${lockfile}-shm`]) {
    try { if (!lstatSync(file).isFile()) throw new Error('Invalid lock file') }
    catch (error) { if (error.code !== 'ENOENT') throw error }
  }
  const db = new DatabaseSync(lockfile)
  let transaction = false
  try {
    db.exec('PRAGMA busy_timeout = 15000; BEGIN IMMEDIATE')
    transaction = true
    const result = action()
    db.exec('COMMIT')
    transaction = false
    return result
  } finally {
    if (transaction) db.exec('ROLLBACK')
    db.close()
  }
}

export function atomicWrite(file, value) {
  const temporary = path.join(path.dirname(file), `.${path.basename(file)}.${randomUUID()}.tmp`)
  let fd
  try {
    fd = openSync(temporary, 'wx', 0o600)
    writeFileSync(fd, `${JSON.stringify(value, null, 2)}\n`)
    fsyncSync(fd)
    closeSync(fd)
    fd = undefined
    renameSync(temporary, file)
  } finally {
    if (fd !== undefined) closeSync(fd)
    try { unlinkSync(temporary) } catch (error) { if (error.code !== 'ENOENT') throw error }
  }
}
