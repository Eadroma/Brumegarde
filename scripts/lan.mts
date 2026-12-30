import { addresses } from '../server/local.mts'
if (process.argv.includes('--addresses'))
  for (const url of addresses(8787)) console.log('Réseau local  ' + url)
