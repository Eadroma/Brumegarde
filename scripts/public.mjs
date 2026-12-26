import {
  mkdirSync,
  copyFileSync,
  readdirSync,
  readFileSync,
  lstatSync,
} from 'node:fs'
import { dirname } from 'node:path'
const files = readFileSync('livraison/public.txt', 'utf8').trim().split('\n')
mkdirSync('public', { recursive: true })
if (readdirSync('public').length)
  throw Error('Construire dans une copie avec public vide')
for (const file of files) {
  if (
    !/^[a-zA-Z0-9._/-]+$/.test(file) ||
    file.startsWith('/') ||
    file.split('/').includes('..')
  )
    throw Error('Chemin invalide')
  if (!lstatSync(file).isFile()) throw Error('Fichier invalide')
  mkdirSync('public/' + dirname(file), { recursive: true })
  copyFileSync(file, 'public/' + file)
}
