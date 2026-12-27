import {
  constants,
  copyFileSync,
  lstatSync,
  mkdirSync,
  readFileSync,
} from 'node:fs'
import { dirname, join } from 'node:path'

export function manifest(target) {
  const files = readFileSync('livraison/' + target + '.txt', 'utf8')
    .trimEnd()
    .split(/\r?\n/)
  if (new Set(files).size !== files.length)
    throw Error('Doublon dans ' + target)
  return files
}

export function copyManifest(target, output) {
  const files = manifest(target)
  for (const file of files) {
    let path = '.'
    for (const part of file.split('/')) {
      if (!/^[a-zA-Z0-9._-]+$/.test(part) || part === '.' || part === '..')
        throw Error('Chemin invalide : ' + file)
      path += '/' + part
      if (lstatSync(path).isSymbolicLink()) throw Error('Lien refusé : ' + path)
    }
    if (!lstatSync(path).isFile()) throw Error('Fichier invalide : ' + path)
  }
  for (const file of files) {
    const dest = join(output, file)
    mkdirSync(dirname(dest), { recursive: true })
    copyFileSync(file, dest, constants.COPYFILE_EXCL)
  }
  return files.length
}
