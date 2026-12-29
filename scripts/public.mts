import { lstatSync, mkdirSync, readdirSync } from 'node:fs'
import { copyManifest } from './delivery.mts'

mkdirSync('public', { recursive: true })
if (lstatSync('public').isSymbolicLink() || readdirSync('public').length)
  throw Error('Construire dans une copie avec public vide')
copyManifest('public', 'public')
