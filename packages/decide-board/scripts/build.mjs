import { build } from 'esbuild'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

const packageRoot = fileURLToPath(new URL('../', import.meta.url))
const check = process.argv.includes('--check')
const result = await build({
  absWorkingDir: packageRoot,
  entryPoints: ['src/astro/index.ts', 'src/astro/answers-handler.ts'],
  outdir: 'runtime',
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node20',
  write: !check,
})
if (check) {
  for (const output of result.outputFiles) {
    const stored = await readFile(output.path)
    if (!stored.equals(Buffer.from(output.contents))) {
      throw new Error(`Generated runtime differs: ${output.path}`)
    }
  }
  console.log('decide-board runtime matches TypeScript source')
}
