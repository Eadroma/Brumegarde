import * as G from './rules.mts'
import type { Metrics, Prices } from './rules.mts'
import type { Variant } from './variants.mts'
export interface Config {
  variant?: Variant
  compare?: { variant: Variant; prices: Prices }
  n: number
  runs: number
  seed: number
  plan: string
  prices: Prices
}
export interface Report extends Metrics {
  config: Config
  attempts: number
  done: number
  failed: number
  rounds: number
  seatWins: number
  won: number[]
  appear: number[]
  stopped?: boolean
  reference?: Report
  firstWins: number
  encounters: number[][]
  usage: number[][]
}
export function run(
  n: number,
  j: number,
  prices: Partial<Prices> = {},
  plan = 'mixte',
  seed = 1001,
  variant?: Variant,
) {
  // Chaque bloc de six graines attribue chaque personnage une fois à chaque siège.
  if (![3, 4, 5, 6].includes(n)) throw Error('Choisir de 3 à 6 joueurs')
  const offsets = [1, 2, 3, 4, 5]
  let order = (Math.floor(j / 6) * 73) % 120
  const ids = [j % 6]
  while (ids.length < n) {
    let l = offsets.length
    ids.push((j + offsets.splice(order % l, 1)[0]) % 6)
    order = Math.floor(order / l)
  }
  // Le siège 0 teste une stratégie face aux mêmes adversaires de référence.
  const g = G.create(ids, 0, (j + seed) >>> 0, prices, [plan], variant)
  if (plan.startsWith('table ')) {
    const level = [
      'table découverte',
      'table normale',
      'table experte',
    ].indexOf(plan)
    if (level >= 0) g.profiles = Array(6).fill(level)
  }
  g.fixedPact = plan === 'pacte fixe'
  g.neutral = plan === 'uniforme'
  while (g.phase !== 'won' && g.round <= 200 && g.rev < 30000) G.bot(g)
  return {
    n,
    seed: g.initial,
    plan,
    prices: g.prices,
    ids,
    rounds: Math.min(g.round, 200),
    first: g.first,
    encounters: g.encounters!,
    players: g.ps.map((p) => ({ received: p.received!, uses: p.uses! })),
    winner: g.winner ?? -1,
    ...g.metrics,
  }
}
export function blank(config: Config): Report {
  const counters = () => Array(6).fill(0)
  return {
    config,
    reference: config.compare
      ? blank({ ...config, ...config.compare, compare: undefined })
      : undefined,
    firstWins: 0,
    encounters: Array.from({ length: 50 }, () => [0, 0, 0]),
    usage: [...G.actions, ...G.gear].map(() => [0, 0, 0, 0]),
    attempts: 0,
    done: 0,
    failed: 0,
    rounds: 0,
    turns: 0,
    mainActions: [0, 0, 0, 0],
    seatWins: 0,
    won: counters(),
    appear: counters(),
    buy: [0, 0, 0],
    loss: [0, 0, 0, 0],
    tests: {},
    refusals: 0,
    betrayals: 0,
    gro: 0,
    recycled: 0,
    statLoss: 0,
    training: 0,
    shortage: 0,
    excess: 0,
    ties: 0,
  }
}
export function record(r: Report, g: ReturnType<typeof run>) {
  r.attempts++
  if (g.winner < 0) {
    r.failed++
    return
  }
  r.done++
  for (const [id, attempt, success] of g.encounters) {
    const row = r.encounters[id]
    row[0]++
    row[1] += attempt
    row[2] += success
  }
  if (g.first === g.winner) r.firstWins++
  for (const [seat, p] of g.players.entries()) {
    for (const id of p.received) r.usage[id][0]++
    for (const id of p.uses) r.usage[id][1]++
    for (const id of new Set(p.uses)) {
      r.usage[id][2]++
      if (seat === g.winner) r.usage[id][3]++
    }
  }
  r.won[g.ids[g.winner]]++
  if (g.winner === 0) r.seatWins++
  for (const id of g.ids) r.appear[id]++
  for (const key of [
    'turns',
    'rounds',
    'refusals',
    'betrayals',
    'gro',
    'recycled',
    'statLoss',
    'training',
    'shortage',
    'excess',
    'ties',
  ] as const)
    r[key] += g[key]
  for (const key of ['buy', 'loss', 'mainActions'] as const)
    g[key].forEach((value, i) => (r[key][i] += value))
  for (const [key, [count, ok]] of Object.entries(g.tests)) {
    const t = (r.tests[key] ??= [0, 0])
    t[0] += count
    t[1] += ok
  }
}
export function next(r: Report) {
  const { n, plan, prices, seed, runs } = r.config
  if (r.attempts >= runs) return
  const j = r.attempts * (plan === 'échec' ? 6 : 1)
  record(r, run(n, j, prices, plan, seed, r.config.variant))
  if (r.reference) next(r.reference)
}
export function difficulty(r: Report, hero = '') {
  const values: [number, number][][] = G.levels.map(() => [
    [0, 0],
    [0, 0],
  ])
  for (const [key, [count, ok]] of Object.entries(r.tests)) {
    const [m, d, name] = key.split('/')
    if (hero && hero !== name) continue
    const v = values[+d][+m - 1],
      weight = hero ? 1 : Number(m)
    v[0] += count / weight
    v[1] += ok / weight
  }
  return values
}
export function csv(r: Report) {
  const c = r.config
  const rows = [
    [
      'places',
      'scénario',
      'première graine',
      'pas',
      'sac',
      'visible',
      'aveugle',
      'simulées',
      'terminées',
      'inachevées',
      'manches',
      'tours',
      'victoires siège 1',
    ],
    [
      c.n,
      c.plan,
      c.seed,
      c.plan === 'échec' ? 6 : 1,
      c.prices.bag,
      c.prices.market,
      c.prices.blind,
      r.attempts,
      r.done,
      r.failed,
      r.rounds,
      r.turns,
      r.seatWins,
    ],
    [],
    ['monstre', 'victoires', 'présences', '% de victoires'],
    ...G.heroes.map((h, i) => [
      h,
      r.won[i],
      r.appear[i],
      r.appear[i]
        ? ((100 * r.won[i]) / r.appear[i]).toFixed(2).replace('.', ',')
        : '',
    ]),
    [],
    [
      'achats visibles',
      'achats aveugles',
      'achats sac',
      'invitations refusées',
      'trahisons',
      'or perdu en défi',
      'cartes perdues',
      'équipements perdus',
      'moitiés perdues en défi',
      'or économisé Grobalde',
      'or recyclage Valéran',
      'points permanents perdus',
      'entraînements',
      'pénuries',
      'excédents',
      'victoires simultanées',
      'défis',
      'travail',
      'entraînements (actions)',
      'pioches',
    ],
    [
      ...r.buy,
      r.refusals,
      r.betrayals,
      ...r.loss,
      r.gro,
      r.recycled,
      r.statLoss,
      r.training,
      r.shortage,
      r.excess,
      r.ties,
      ...r.mainActions,
    ],
    [],
    ['mode', 'difficulté', 'monstre', 'défis', 'réussites'],
  ]
  for (const hero of ['', ...G.heroes])
    difficulty(r, hero).forEach((byMode, d) =>
      byMode.forEach(([count, ok], m) =>
        rows.push([m ? 'Duo' : 'Solo', G.levels[d], hero || 'Tous', count, ok]),
      ),
    )
  if (r.usage)
    rows.push(
      [],
      ['victoires du premier joueur', 'terminées'],
      [r.firstWins, r.done],
      [],
      [
        'Action',
        'reçues',
        'jouées',
        'utilisateurs par partie',
        'victoires des utilisateurs',
      ],
      ...G.actions.map(([name], i) => [name, ...r.usage[i]]),
    )
  if (r.encounters)
    rows.push(
      [],
      [
        'Équipement',
        'proposé',
        'installé',
        'utilisateurs par partie',
        'victoires des utilisateurs',
      ],
      ...G.gear.map((name, i) => [name, ...r.usage[G.actions.length + i]]),
      [],
      ['Défi', 'révélé', 'tenté', 'réussi'],
      ...r.encounters.map((row, i) => [
        G.challenge(Math.floor(i / 10), i % 10).name,
        ...row,
      ]),
    )
  if (c.variant)
    rows.push([], ['Paramètres expérimentaux'], [JSON.stringify(c.variant)])
  if (r.reference) rows.push([], ['Référence A'], [csv(r.reference).slice(1)])
  return '\ufeff' + rows.map((a) => a.join(';')).join('\n') + '\n'
}
