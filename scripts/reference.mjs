import { blank, next } from '../engine/simulation.mts'
import { writeFileSync } from 'node:fs'
// Nouveau point de comparaison après le changement de fenêtre de la Rancune.
// Conserver les séries V18 initiales pour mesurer l'effet de la correction.
const results = []
for (const n of [3, 4, 5, 6]) {
  const config = {
    n,
    runs: 300,
    seed: 1001,
    plan: 'mixte',
    prices: { market: 7, blind: 6, bag: 8 },
  }
  const r = blank(config)
  for (let j = 0; j < config.runs; j++) next(r)
  const {
    won,
    appear,
    rounds,
    done,
    statLoss,
    training,
    seatWins,
    buy,
    mainActions,
  } = r
  results.push({
    config,
    won,
    appear,
    rounds,
    done,
    statLoss,
    training,
    seatWins,
    buy,
    mainActions,
  })
}
writeFileSync(
  'resultats/v18/rancune.json',
  JSON.stringify(results, null, 2) + '\n',
)
