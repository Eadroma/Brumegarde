import {
  readFileSync,
  copyFileSync,
  mkdirSync,
  lstatSync,
  constants,
} from 'node:fs'
import { resolve, dirname, sep } from 'node:path'
const [, , target, dest] = process.argv
if (!['github', 'vercel'].includes(target) || !dest)
  throw Error('Usage : node scripts/prepare.mjs github|vercel dossier-neuf')
const output = resolve(dest)
if (output.startsWith(process.cwd() + sep))
  throw Error('Choisir un dossier hors projet')
const files = readFileSync('livraison/' + target + '.txt', 'utf8')
  .trim()
  .split('\n')
mkdirSync(output)
for (const file of files) {
  if (
    !/^[a-zA-Z0-9._/-]+$/.test(file) ||
    file.startsWith('/') ||
    file.split('/').includes('..')
  )
    throw Error('Chemin invalide')
  let path = '.'
  for (const segment of file.split('/')) {
    path += '/' + segment
    if (lstatSync(path).isSymbolicLink()) throw Error('Lien refusé')
  }
  mkdirSync(dirname(resolve(output, file)), { recursive: true })
  copyFileSync(file, resolve(output, file), constants.COPYFILE_EXCL)
}
console.log(target, files.length)
