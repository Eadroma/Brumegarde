import type { Challenge, Player, View, Option, equipped } from './rules.mts'
import { challenge, cards } from './catalog.mts'
import { challengePenalty } from './penalties.mts'

// Tables exactes des sommes de 2d6 et 4d6, seuil strict.
function distribution(n: number) {
  let a = [1]
  for (let j = 0; j < n; j++) {
    const b = Array(a.length + 6).fill(0)
    a.forEach((v, i) => {
      for (let k = 1; k <= 6; k++) b[i + k] += v
    })
    a = b
  }
  return a.map((_, i) => a.slice(i + 1).reduce((x, y) => x + y, 0) / 6 ** n)
}
const solo = distribution(2),
  duo = distribution(4)
export function chance(threshold: number, bonus: number, two = false) {
  const need = threshold - bonus
  return need < 0 ? 1 : ((two ? duo : solo)[need] ?? 0)
}
const defaultPacks = Array.from({ length: 5 }, (_, t) =>
  Array.from({ length: 10 }, (_, k) => challenge(t, k)),
)
export function trust(p: Player) {
  return (3 + p.loyal) / (4 + p.loyal + p.betrayed + (p.grievance ?? 0) * 2)
}
export function threat(p: Player) {
  return (
    p.count +
    (p.count >= 9 ? 4 : 0) +
    p.size * 0.15 +
    Math.min(p.gold, 10) * 0.06
  )
}
export function keep(id: number) {
  if ([45, 50, 0, 13, 33].includes(id)) return 9
  if ([34, 39, 41, 47, 32, 21].includes(id)) return 7
  if ([2, 49, 23, 48].includes(id)) return 1
  return id >= 34 ? 5 : 3
}
export function valueOfChoice(o: Option) {
  return keep(cards.indexOf(o.label))
}
export function strategy(v: View, stat: typeof equipped) {
  const packs = v.variant?.excluded.length
    ? defaultPacks.map((pack) =>
        pack.filter(
          (c) => !v.variant!.excluded.includes('d' + (10 * c.t + c.k)),
        ),
      )
    : defaultPacks
  const p = v.ps[v.me],
    r = p.r!,
    hand = p.hand!
  const useful = (t: number) => [3, 5, 0, -1][r[t]]
  const missing = r.map((n, i) => (n < 2 ? i : -1)).filter((t) => t >= 0)
  const powers = [0, 1, 2, 3].map((j) => stat(p, j))
  const weights = [0, 0, 0, 0]
  for (const t of missing)
    for (const card of packs[t]) weights[card.stat] += r[t] === 1 ? 2 : 1
  const total = weights.reduce((a, b) => a + b, 0) || 1
  const improve = (j: number) =>
    powers[j] >= 9
      ? 0
      : (weights[j] / total) *
        (powers[j] >= 7 ? 0.65 : 1) *
        (powers[j] <= 2 ? 1.2 : 1)
  const gear = (eq: number[]) => {
    const candidate = { ...p, eq }
    let value = 0
    for (let j = 0; j < 4; j++)
      value += (stat(candidate, j) - p.s[j]) * (0.55 + (weights[j] / total) * 2)
    for (const id of eq)
      if (id >= 20 && !p.disabled.includes(id))
        value += [0.45, 0.65, 0.95, 1.05][id - 20]
    return value
  }
  const improvement = (id: number) =>
    (p.eq.length < 2
      ? gear([...p.eq, id])
      : Math.max(...p.eq.map((_, j) => gear([p.eq[1 - j], id])))) - gear(p.eq)
  const cost = (c: Challenge) => {
    const due = challengePenalty(
      { ...p, hand },
      c.pen,
      p.eq.includes(23) && !p.disabled.includes(23),
      r.some((x) => x % 2),
    )
    return (
      due.paid * 0.2 +
      due.queue.reduce(
        (sum, o) => sum + { stat: 2.6, hand: 0.65, eq: 1.6, r: 2.1 }[o.type],
        0,
      )
    )
  }
  const skill = (q: Player, c: Challenge) =>
    stat(q, c.stat) -
    (({ 6: 2, 8: 3, 10: 1 } as Record<number, number>)[q.sabotage?.id ?? -1] ??
      0)
  const odds = (c: Challenge, q?: Player) =>
    q
      ? chance(c.duo!, skill(p, c) + skill(q, c), true)
      : chance(c.solo!, skill(p, c))
  function payoff(c: Challenge, q?: Player) {
    const success = odds(c, q)
    const prize =
      Math.max(0, useful(c.t)) +
      (r[c.t] === 0 && !q ? 2 : 0) +
      0.22 * c.gold * (q ? 0.5 : 1)
    return success * prize * (q ? trust(q) : 1) - (1 - success) * cost(c)
  }
  function territory(t: number) {
    if (r[t] >= 2) return -10
    if (!v.bag && !v.stock[t]) return -8
    const known = p.foreseen?.[t]
    let value = useful(t) + (v.stock[t] === 1 ? 0.4 : 0)
    if (known) {
      const partners = v.ps.filter((q) => q.i !== p.i && !q.inv)
      const choices = known.mode === 'DUO' ? [] : [payoff(known)]
      if (known.mode !== 'SOLO')
        choices.push(...partners.map((q) => payoff(known, q)))
      return value * 0.25 + (choices.length ? Math.max(...choices) : 0)
    }
    for (const c of packs[t]) value += powers[c.stat] * 0.025
    return value
  }
  function play(o: Option & { x: number }) {
    const id = hand[o.x],
      q = v.ps[Number(o.y)]
    if (
      id === 51 &&
      ((!v.market.some((x) => x != null && improvement(x) > 0) &&
        p.eq.length === 2) ||
        p.gold < Math.min(v.prices.blind, v.prices.market) - 3)
    )
      return -1
    if (id === 46 && p.gold < 5) return -1
    if (id === 48 && v.phase !== 'main') return -1
    if (id === 47 && hand.length >= 5) return -1
    if (id === 1 && !r.includes(3)) return -1
    if (id === 2 || id === 49) return -1
    if ((id === 0 || id === 1) && q.count % 2 === 0 && q.count < 5) return -1
    if (id === 13 && q.eq.every((x) => improvement(x) <= 0)) return -1
    if (q && id < 21) {
      const impact = id === 0 ? 8 : id === 13 ? 7 : 3
      return (
        impact +
        threat(q) * 0.35 +
        ([3, 4].includes(id) ? Math.min(3, q.gold) * 0.4 : 0)
      )
    }
    return keep(id)
  }
  return { territory, improve, gear, improvement, play, odds, payoff, missing }
}

// Après le lancer, comparer seulement les moyens légaux qui peuvent changer le résultat.
export function adjustment(v: View) {
  const p = v.ps[v.me],
    pair = v.dice![v.team.indexOf(v.me)],
    gap = v.threshold! - v.total! + 1
  const confirm = v.options.find((o) => o.kind === 'confirm')
  if (gap <= 0) return confirm
  let best = confirm,
    score = 0
  for (const o of v.options) {
    let value = 0
    if (o.kind === 'power' && gap <= 3) value = 0.92
    if (o.kind === 'reroll') {
      const needed = pair[Number(o.x)] + gap
      if (needed <= 6) value = (7 - needed) / 6 + 0.07
      else if (
        v.options.some(
          (k) => k.kind === 'card' && p.hand![Number(k.x)] <= 38,
        ) &&
        needed <= 9
      )
        value = 0.03
    }
    if (o.kind === 'card') {
      const id = p.hand![Number(o.x)]
      if (id <= 38) value = gap <= (id === 34 ? 2 : 3) ? 1 : 0
      else if (id === 40) value = chance(pair[0] + pair[1] + gap - 1, 0)
      else value = (7 - pair[Number(o.y)] - gap) / 6
    }
    if (value > score) {
      best = o
      score = value
    }
  }
  return best
}

// Se fier à la promesse, jamais au contenu caché de l'offre.
export function tradeValue(v: View, o: Option, names: string[]) {
  const p = v.ps[v.me],
    r = p.r!,
    claim = v.claim ?? '',
    resource = o.x
  if (typeof resource !== 'object' || o.kind !== 'agree') return -Infinity
  const t = names.findIndex(
    (name) => claim === '½ ' + name || claim === name + ' entier',
  )
  const benefit =
    t >= 0
      ? (r[t] >= 2 ? 1 : r[t] === 1 || claim.endsWith(' entier') ? 9 : 4) *
        trust(v.ps[v.turn])
      : claim.endsWith(' or')
        ? Number.parseInt(claim)
        : claim === '1 Action'
          ? 2
          : 3
  const cost =
    resource.type === 'gold'
      ? resource.j
      : resource.type === 'half' && r[resource.j] === 3
        ? 1.5
        : resource.type === 'hand' && resource.j != null
          ? keep(p.hand![resource.j])
          : Infinity
  return benefit - cost
}
