import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import {
  existsSync,
  mkdtempSync,
  mkdirSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { manifest, copyManifest, sourcePath } from '../scripts/delivery.mts'

function listFiles(...args: string[]) {
  return execFileSync('git', ['ls-files', '-z', ...args], { encoding: 'utf8' })
    .split('\0')
    .slice(0, -1)
}
const tracked = listFiles()
assert.deepEqual(manifest('github').sort(), tracked.sort())
const excluded = new Set(
  listFiles('--cached', '--ignored', '--exclude-from=.vercelignore'),
)
const vercel = manifest('vercel')
assert.deepEqual(
  vercel.sort(),
  tracked.filter((file) => !excluded.has(file)),
)
const assets = manifest('public')
const generated = ['dist/app.js', 'dist/app.css', 'dist/lab.js']
for (const file of assets)
  assert.ok(vercel.includes(sourcePath(file)) || generated.includes(file), file)
for (const file of generated) assert.ok(assets.includes(file), file)

const cwd = process.cwd()
const temp = mkdtempSync(join(tmpdir(), 'brume-'))
try {
  const project = join(temp, 'project')
  mkdirSync(join(project, 'livraison'), { recursive: true })
  writeFileSync(join(project, 'livraison/github.txt'), 'livraison/github.txt\n')
  symlinkSync(project, join(temp, 'back'))
  symlinkSync(temp, join(temp, 'outside'))
  const prepare = (dest: string) =>
    execFileSync(
      process.execPath,
      [join(cwd, 'scripts/prepare.mts'), 'github', dest],
      { cwd: project, stdio: 'pipe' },
    )
  for (const dest of ['internal', '../back/internal']) {
    assert.throws(() => prepare(dest), /Choisir un dossier hors projet/)
    assert.equal(existsSync(join(project, 'internal')), false)
  }
  for (const dest of ['../external', '../outside/valid']) {
    prepare(dest)
    assert.ok(existsSync(join(project, dest, 'livraison/github.txt')))
  }
  process.chdir(temp)
  mkdirSync('livraison')
  mkdirSync('out')
  mkdirSync('pages')
  mkdirSync('pages/out')
  symlinkSync('../livraison', 'pages/link')
  symlinkSync('../livraison', 'pages/livraison')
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
