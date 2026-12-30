import * as G from '../engine/rules.mts'
import * as fs from 'node:fs'
import * as path from 'node:path'
import { run } from '../engine/simulation.mts'

const plans = [
  'mixte',
  'pacte fixe',
  'uniforme',
  'sac',
  'entraînement',
  'équipement',
  'solo',
  'alliance',
  'échec',
]
const variants = [{}, { bag: 6 }, { bag: 10 }, { blind: 7 }, { market: 6 }]

function report(n: number, runs = 300) {
  const rows = [],
    raw = [],
    success: Record<string, [number, number]> = {},
    won = Array(6).fill(0),
    appear = Array(6).fill(0),
    neutral = Array(6).fill(0),
    fixed = Array(6).fill(0)
  for (let plan of plans)
    for (let variant of plan === 'mixte' ? variants : [{}]) {
      let games = []
      for (let j = 0; j < runs; j++) {
        if (plan === 'échec' && j % 6 !== 0) continue
        let r = run(n, j, variant, plan)
        games.push(r)
        if (plan === 'pacte fixe' && r.winner !== -1) fixed[r.ids[r.winner]]++
        if (plan === 'uniforme' && r.winner !== -1) neutral[r.ids[r.winner]]++
        raw.push([
          r.seed,
          n,
          plan,
          ...Object.values(r.prices),
          r.ids.map((i) => G.heroes[i]).join('/'),
          G.heroes[r.ids[r.winner]] || 'inachevée',
          r.rounds,
          r.turns,
          r.refusals,
          r.betrayals,
          ...r.buy,
          ...r.loss,
          r.gro,
          r.recycled,
          r.ties,
          r.shortage,
          r.excess,
          r.statLoss,
          r.training,
          ...r.mainActions,
        ])
        if (plan === 'mixte' && !Object.keys(variant).length) {
          r.ids.forEach((id) => appear[id]++)
          if (r.winner !== -1) won[r.ids[r.winner]]++
          for (let [key, [count, ok]] of Object.entries(r.tests)) {
            let stat = (success[key] ??= [0, 0])
            stat[0] += count
            stat[1] += ok
          }
        }
      }
      const count = (fn: (g: ReturnType<typeof run>) => boolean) =>
        games.filter(fn).length
      const ref = games.filter((g) => g.ids[0] === 0)
      rows.push([
        n,
        plan,
        ...Object.values(games[0].prices),
        games.length,
        count((g) => g.winner < 0),
        count((g) => g.winner === 0),
        ref.filter((g) => g.winner === 0).length,
        ref.length,
        (games.reduce((t, g) => t + g.rounds, 0) / games.length).toFixed(2),
        ...[0, 1, 2].map((_, j) => games.reduce((t, g) => t + g.buy[j], 0)),
        games.reduce((sum, g) => sum + g.statLoss, 0),
        games.reduce((sum, g) => sum + g.training, 0),
        ...[0, 1, 2, 3].map((i) =>
          games.reduce((sum, g) => sum + g.mainActions[i], 0),
        ),
      ])
    }
  return { rows, raw, success, won, appear, neutral, fixed }
}
if (import.meta.main) {
  const dir = path.join(import.meta.dirname + '/..', 'resultats', 'v18')
  fs.mkdirSync(dir, { recursive: true })
  let runs = Number(process.argv[2] || 300)
  if (!Number.isInteger(runs) || runs < 6 || runs > 5000)
    throw Error('Choisir entre 6 et 5000 parties par série')
  let summary: (string | number)[][] = [
    [
      'places',
      'stratégie du siège 1',
      'visible',
      'aveugle',
      'sac',
      'parties',
      'inachevées',
      'victoires siège 1',
      'victoires Grobalde siège 1',
      'présences Grobalde siège 1',
      'manches moyennes',
      'achats visibles',
      'achats aveugles',
      'achats sac',
      'points permanents perdus',
      'entraînements',
      'défis',
      'travail',
      'entraînement',
      'pioche',
    ],
  ]
  let all: (string | number)[][] = [
    [
      'graine',
      'places',
      'stratégie',
      'visible',
      'aveugle',
      'sac',
      'monstres',
      'vainqueur',
      'manches',
      'tours',
      'refus',
      'trahisons',
      'achats visibles',
      'achats aveugles',
      'achats sac',
      'or perdu en défi',
      'cartes perdues',
      'objets perdus',
      'moitiés perdues en défi',
      'or économisé Grobalde',
      'or recyclage Valéran',
      'victoires simultanées',
      'pénuries',
      'excédents',
      'points permanents perdus',
      'entraînements',
      'défis',
      'travail',
      'entraînement',
      'pioche',
    ],
  ]
  let tests: (string | number)[][] = [
      ['places', 'mode', 'difficulté', 'monstre', 'participations', 'succès'],
    ],
    heroes: (string | number)[][] = [
      [
        'places',
        'monstre',
        'victoires',
        'présences',
        'victoires IA uniforme',
        'victoires pacte fixe',
      ],
    ]
  for (let n of [3, 4, 5, 6]) {
    const r = report(n, runs)
    summary.push(...r.rows)
    all.push(...r.raw)
    for (let [k, [count, ok]] of Object.entries(r.success)) {
      let [mode, d, h] = k.split('/')
      tests.push([
        n,
        +mode === 1 ? 'solo' : 'duo',
        G.levels[Number(d)],
        h,
        count,
        ok,
      ])
    }
    G.heroes.forEach((h, i) =>
      heroes.push([n, h, r.won[i], r.appear[i], r.neutral[i], r.fixed[i]]),
    )
    console.log(n + ' joueurs • ' + r.raw.length + ' parties')
  }
  for (let [name, rows] of Object.entries({
    synthese: summary,
    parties: all,
    defis: tests,
    personnages: heroes,
  }))
    fs.writeFileSync(
      path.join(dir, name + '.csv'),
      '\ufeff' + rows.map((a) => a.join(';')).join('\n') + '\n',
    )
}
export { run, report }
