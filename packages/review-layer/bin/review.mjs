#!/usr/bin/env node
import { readFile } from 'node:fs/promises'
import { createThread, list, reply, resolve } from '../src/index.mjs'

try {
  const [command, configFile, collection, file, inputFile] = process.argv.slice(2)
  if (!['list', 'ask', 'reply', 'resolve'].includes(command) || !configFile || !collection || !file || (command !== 'list' && !inputFile)) throw new Error('Usage: review <list|ask|reply|resolve> <config.json> <collection> <file> [input.json]')
  const config = JSON.parse(await readFile(configFile, 'utf8'))
  const doc = { collection, file }
  const input = inputFile ? JSON.parse(await readFile(inputFile, 'utf8')) : null
  const operation = { list, ask: createThread, reply, resolve }[command]
  process.stdout.write(`${JSON.stringify(await operation(config, doc, input))}\n`)
} catch (error) {
  process.stderr.write(`${error.message}\n`)
  process.exitCode = 1
}
