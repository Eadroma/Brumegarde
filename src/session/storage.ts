import { gameState, record, integers } from '../../engine/validation.mts'
import { defaults as profiles } from '../../engine/profiles.mts'
import { completeRoster } from '../../engine/roster.mts'
import { create, type GameState, type View } from '../../engine/rules.mts'
export type Config = {
  seed: string
  price: number
  fixed: boolean
  profiles?: number[]
}
export const defaults: Config = { seed: '', price: 8, fixed: false }
export function configValue(x: unknown): x is Config {
  return (
    record(x) &&
    typeof x.seed === 'string' &&
    typeof x.price === 'number' &&
    typeof x.fixed === 'boolean' &&
    (x.profiles === undefined || integers(x.profiles))
  )
}
export function textValue(x: unknown): x is string {
  return typeof x === 'string'
}
export function load<T>(key: string, valid: (x: unknown) => x is T): T | null {
  try {
    const value: unknown = JSON.parse(
      localStorage.getItem('brume18-' + key) || 'null',
    )
    return valid(value) ? value : null
  } catch {
    return null
  }
}
export function save(key: string, value: unknown) {
  try {
    localStorage.setItem('brume18-' + key, JSON.stringify(value))
    return true
  } catch {
    return false
  }
}
export function newSolo(
  hero: number,
  n: number,
  config: Config,
  watch = false,
  bots: number[] = [],
) {
  const seed =
    config.seed === ''
      ? crypto.getRandomValues(new Uint32Array(1))[0]
      : Number(config.seed)
  if (!Number.isInteger(seed) || seed < 0 || seed > 4294967295)
    throw new Error('Graine invalide')
  let state = (seed ^ 0x9e3779b9) >>> 0
  const ids = completeRoster(n, [hero], bots, (size) => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return Math.floor((state / 4294967296) * size)
  })
  const g = create(ids, watch ? 0 : 1, seed, { bag: config.price })
  g.profiles = config.profiles ?? profiles
  g.fixedPact = config.fixed
  return g
}
export function stale(g: GameState) {
  const existing = load('solo', gameState)
  return (
    existing &&
    (existing.matchId !== g.matchId ||
      existing.started !== g.started ||
      existing.rev !== g.rev)
  )
}
export function download(file: string, content: string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(
    new Blob([file.endsWith('.csv') ? '\ufeff' + content : content], {
      type: file.endsWith('.csv')
        ? 'text/csv;charset=utf-8'
        : 'application/json',
    }),
  )
  a.download = file
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
export function gameCsv(v: View) {
  const m = v.metrics!
  return [
    [
      'graine',
      'sac',
      'trahison',
      'joueurs',
      'vainqueur',
      'secondes',
      'manches',
      'tours',
      'trahisons',
      'refus',
      'échanges',
      'vols',
      'visible',
      'aveugle',
      'mystère',
      'excédents',
      'pénuries',
      'économies Grobalde',
      'recyclage Valéran',
      'points permanents perdus',
      'entraînements',
      'défis',
      'travail',
      'entraînement',
      'pioche',
    ],
    [
      v.seed,
      v.prices.bag,
      v.fixedPact ? '25 %' : 'profils',
      v.ps.length,
      v.ps[v.winner!].name,
      m.elapsedSeconds,
      v.round,
      m.turns,
      m.betrayals,
      m.refusals,
      m.trades,
      m.stolen,
      ...m.buy,
      m.excess,
      m.shortage,
      m.gro,
      m.recycled,
      m.statLoss,
      m.training,
      ...m.mainActions,
    ],
    [],
    ['mode', 'difficulté', 'monstre', 'participations', 'succès'],
    ...Object.entries(m.tests).map(([k, val]) => [...k.split('/'), ...val]),
  ]
    .map((r) => r.join(';'))
    .join('\n')
}
