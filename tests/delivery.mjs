import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import {
  mkdtempSync,
  mkdirSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { manifest, copyManifest } from '../scripts/delivery.mjs'

const tracked = execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8' })
  .split('\0')
  .slice(0, -1)
assert.deepEqual(manifest('github').sort(), tracked.sort())
const vercel = manifest('vercel')
for (const file of vercel) assert.ok(tracked.includes(file), file)
const generated = ['dist/app.js', 'dist/app.css', 'dist/lab.js']
for (const file of manifest('public'))
  assert.ok(vercel.includes(file) || generated.includes(file), file)
for (const file of generated) assert.ok(manifest('public').includes(file), file)

const cwd = process.cwd()
const temp = mkdtempSync(join(tmpdir(), 'brume-'))
try {
  process.chdir(temp)
  mkdirSync('livraison')
  mkdirSync('out')
  symlinkSync('livraison', 'link')
  symlinkSync('public.txt', 'livraison/link')
  for (const file of [
    '../test',
    '/test',
    'out//b',
    'link/public.txt',
    'livraison/link',
  ]) {
    writeFileSync('livraison/public.txt', file)
    assert.throws(
      () => copyManifest('public', 'out'),
      /Chemin invalide|Lien refusé/,
    )
  }
} finally {
  process.chdir(cwd)
  rmSync(temp, { recursive: true })
}
