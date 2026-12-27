import { mkdirSync, realpathSync } from 'node:fs'
import { copyManifest } from './delivery.mjs'
import {
  basename,
  dirname,
  join,
  relative,
  resolve,
  sep,
  isAbsolute,
} from 'node:path'
const [, , target, dest] = process.argv
if (!['github', 'vercel'].includes(target) || !dest)
  throw Error('Usage : node scripts/prepare.mjs github|vercel dossier-neuf')
const requested = resolve(dest)
const output = join(realpathSync(dirname(requested)), basename(requested))
const path = relative(realpathSync('.'), output)
if (!isAbsolute(path) && path !== '..' && !path.startsWith('..' + sep))
  throw Error('Choisir un dossier hors projet')
mkdirSync(output)
console.log(target, copyManifest(target, output))
