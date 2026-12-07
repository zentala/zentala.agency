#!/usr/bin/env node
/**
 * offline-reader --out <file.html> --source <label>=<dir> [--source ...]
 *                [--unpublished-by-default <label>] [--title <text>]
 */
import { resolve } from 'node:path'
import { buildReader } from '../src/index.mjs'

const USAGE = `Usage: offline-reader --out <file.html> --source <label>=<content-dir> [--source ...]
                      [--unpublished-by-default <label>] [--title <text>]

  --source                  an Astro content folder, e.g. zentala.agency=src/content/blog
  --unpublished-by-default  for that source a post without "published: true" counts as a draft
  --title                   page title (default: Czytnik artykułów)`

function parseArgs(argv) {
  const options = { sources: [], unpublished: new Set() }
  for (let i = 0; i < argv.length; i++) {
    const [flag, value] = [argv[i], argv[i + 1]]
    if (flag === '--help' || flag === '-h') return null
    if (value === undefined) throw new Error(`missing value after ${flag}`)
    i++
    if (flag === '--out') options.out = resolve(value)
    else if (flag === '--title') options.title = value
    else if (flag === '--unpublished-by-default') options.unpublished.add(value)
    else if (flag === '--source') {
      const at = value.indexOf('=')
      if (at < 1) throw new Error(`--source needs <label>=<dir>, got "${value}"`)
      options.sources.push({ label: value.slice(0, at), dir: resolve(value.slice(at + 1)) })
    } else throw new Error(`unknown option ${flag}`)
  }
  return options
}

try {
  const options = parseArgs(process.argv.slice(2))
  if (!options || !options.out || !options.sources.length) {
    console.log(USAGE)
    process.exit(options ? 2 : 0)
  }
  for (const s of options.sources) s.unpublishedByDefault = options.unpublished.has(s.label)
  const result = await buildReader(options)
  const summary = result.groups.map((g) => `${g.label}: ${g.total} (${g.drafts} szkiców)`).join(', ')
  console.log(`${result.out} — ${summary}, ${Math.round(result.bytes / 1024)} KB`)
} catch (error) {
  console.error(error.message.startsWith('offline-reader:') ? error.message : `offline-reader: ${error.message}`)
  process.exit(1)
}
