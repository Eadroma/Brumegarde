import { build } from 'esbuild'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { resolve, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'

// Le lot Vercel doit suffire, même sans les sources de développement.
const root = resolve(process.argv[2] ?? '.')
const dir = mkdtempSync(join(tmpdir(), 'brume-function-'))
try {
  const outfile = join(dir, 'table.mjs')
  await build({
    absWorkingDir: root,
    entryPoints: ['api/table.ts'],
    bundle: true,
    format: 'esm',
    platform: 'node',
    outfile,
  })
  const { default: handle }: typeof import('../api/table.ts') = await import(
    pathToFileURL(outfile).href
  )
  process.env.TABLE_ORIGIN = 'https://table.invalid'
  const res = { statusCode: 0, setHeader() {}, end() {} }
  await handle({ method: 'GET', headers: {}, socket: {} }, res)
  assert.equal(res.statusCode, 403)
  await handle(
    {
      method: 'POST',
      headers: {
        origin: process.env.TABLE_ORIGIN,
        'content-type': 'application/json',
      },
      socket: {},
      body: { op: 'prepare', requestId: crypto.randomUUID() },
    },
    res,
  )
  assert.equal(res.statusCode, 200)
} finally {
  rmSync(dir, { recursive: true, force: true })
}
