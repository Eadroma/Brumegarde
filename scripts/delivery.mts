import {
  constants,
  copyFileSync,
  lstatSync,
  mkdirSync,
  readFileSync,
} from 'node:fs'
import { dirname, join } from 'node:path'

export function manifest(target: string) {
  const files = readFileSync('livraison/' + target + '.txt', 'utf8')
    .trimEnd()
    .split(/\r?\n/)
  if (new Set(files).size !== files.length)
    throw Error('Doublon dans ' + target)
  return files
}

export function copyManifest(target: string, output: string) {
  const files = manifest(target)
  const sources = files.map((file) =>
    target === 'public' ? sourcePath(file) : file,
  )
  sources.forEach((file) => checkedFile(file))
  for (const [i, file] of files.entries()) {
    const dest = join(output, file)
    mkdirSync(dirname(dest), { recursive: true })
    copyFileSync(sources[i], dest, constants.COPYFILE_EXCL)
  }
  return files.length
}

export function sourcePath(file: string) {
  switch (file) {
    case 'LICENSE.txt':
      return file
    case 'THIRD-PARTY.txt':
      return 'docs/' + file
    default:
      return 'pages/' + file
  }
}

export function checkedFile(file: string, root = '.') {
  let path = root
  for (const part of file.split('/')) {
    if (!/^[a-zA-Z0-9._-]+$/.test(part) || part === '.' || part === '..')
      throw Error('Chemin invalide : ' + file)
    path += '/' + part
    if (lstatSync(path).isSymbolicLink()) throw Error('Lien refusé : ' + path)
  }
  if (!lstatSync(path).isFile()) throw Error('Fichier invalide : ' + path)
  return path
}
