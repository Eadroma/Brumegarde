import { base, challenge, copies } from './catalog.mts'
export interface Variant {
  training: number
  start: number[][]
  tiers: { solo: number | null; duo: number | null; gold: number }[]
  sanctions: number[]
  excluded: string[]
}
export function standard(): Variant {
  return {
    training: 4,
    start: base.map((s) => [...s]),
    tiers: [0, 1, 4, 7, 9].map((k) => {
      const { solo, duo, gold } = challenge(0, k)
      return { solo, duo, gold }
    }),
    sanctions: Array.from(
      { length: 50 },
      (_, i) => challenge(Math.floor(i / 10), i % 10).pen,
    ),
    excluded: [],
  }
}
export function problem(r: Variant, n: number) {
  const valid = (x: number, lo: number, hi: number) =>
    Number.isInteger(x) && x >= lo && x <= hi
  if (
    !valid(r.training, 1, 50) ||
    r.start.length !== 6 ||
    r.start.some((row) => row.length !== 4 || row.some((x) => !valid(x, 1, 7)))
  )
    return 'Vérifie les statistiques et le prix de l’entraînement.'
  if (
    r.tiers.length !== 5 ||
    r.tiers.some(
      (d, i) =>
        !valid(d.gold, 0, 100) ||
        d.gold % 2 ||
        (i !== 4 && !valid(d.solo!, 0, 50)) ||
        (i !== 0 && !valid(d.duo!, 0, 50)),
    )
  )
    return 'Les récompenses en or doivent être paires et les seuils compris entre 0 et 50.'
  if (r.sanctions.length !== 50 || r.sanctions.some((x) => !valid(x, 0, 10)))
    return 'Sanction invalide.'
  const off = new Set(r.excluded)
  if (copies.reduce((sum, c, i) => sum + (off.has('a' + i) ? 0 : c), 0) < n * 2)
    return 'Conserve au moins deux cartes Action par joueur pour la distribution.'
  for (let t = 0; t < 5; t++)
    if (
      Array.from({ length: 10 }, (_, i) => off.has('d' + (10 * t + i))).every(
        Boolean,
      )
    )
      return 'Conserve au moins un défi par territoire.'
  return ''
}
export function drawChallenge(t: number, k: number, r?: Variant) {
  const c = challenge(t, k)
  return r
    ? {
        ...c,
        ...r.tiers[c.d],
        solo: c.mode === 'DUO' ? null : r.tiers[c.d].solo,
        pen: r.sanctions[10 * t + k],
      }
    : c
}
