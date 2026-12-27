import { mkdirSync } from 'node:fs'
import { copyManifest } from './delivery.mjs'
import { resolve, sep } from 'node:path'
const [, , target, dest] = process.argv
if (!['github', 'vercel'].includes(target) || !dest)
  throw Error('Usage : node scripts/prepare.mjs github|vercel dossier-neuf')
const output = resolve(dest)
if (output.startsWith(process.cwd() + sep))
  throw Error('Choisir un dossier hors projet')
mkdirSync(output)
console.log(target, copyManifest(target, output))
