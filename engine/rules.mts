// Web Crypto commun aux trois environnements, sans dépendance au DOM.
declare const crypto: { getRandomValues(bytes: Uint8Array): Uint8Array }
import {
  active,
  wage,
  trainingCost,
  price,
  equipped,
  install,
  syncRust,
} from './equipment.mts'
import { sabotage, money, defends, exhaust } from './defenses.mts'
export { equipped, defends }
import { challengePenalty } from './penalties.mts'
import { problem, drawChallenge, type Variant } from './variants.mts'
import { remember } from './memory.mts'
import { frame } from './history.mts'
import { publicMove, delay } from './events.mts'
import { resources, possible } from './trade.mts'
import { createBot } from './bots.mts'
import {
  lands,
  gems,
  stats,
  heroes,
  base,
  penalties,
  actions,
  cards,
  copies,
  equipName,
} from './catalog.mts'
import type {
  GameState,
  Seat,
  Option,
  View,
  Resource,
  Prices,
} from './model.mts'
export * from './catalog.mts'
export type * from './model.mts'
export { delay }
// Les données transitoires dépendent de la phase, y compris après restauration.
function required<T>(value: T | null | undefined, field: string): T {
  if (value == null) throw Error('État incomplet · ' + field)
  return value
}
const current = (g: GameState) => required(g.c, 'défi')
const dice = (g: GameState) => required(g.dice, 'dés')
export function observe(g: GameState) {
  g.started ??= Date.now()
  g.timeline = [frame(g)]
}
const range = (n: number) => Array.from({ length: n }, (_, i) => i),
  sum = (a: number[]) => a.reduce((x, y) => x + y, 0)
function rand(g: GameState, n: number) {
  g.seed = (Math.imul(g.seed, 1664525) + 1013904223) >>> 0
  return Math.floor((g.seed / 4294967296) * n)
}
function shuffle(g: GameState, a: number[]) {
  for (let i = a.length - 1; i > 0; i--) {
    let j = rand(g, i + 1)
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}
function log(g: GameState, s: string) {
  g.log.unshift(s)
  g.log.length = Math.min(80, g.log.length)
}
function draw(g: GameState, key: 'deck' | 'shop' = 'deck') {
  let pile = g[key],
    discard = key === 'deck' ? g.deckOut : g.shopOut
  if (!pile.length) pile.push(...shuffle(g, discard.splice(0)))
  return pile.pop()
}
export const tariffs = { market: 7, blind: 6, bag: 8 }
export function create(
  ids: number[],
  humans = 1,
  seed = Date.now(),
  prices: Partial<Prices> = {},
  styles: string[] = [],
  variant?: Variant,
) {
  const n = ids.length
  if (n < 3 || n > 6 || new Set(ids).size !== n || ids.some((i) => !base[i]))
    throw Error('Table invalide')
  if (variant) {
    const error = problem(variant, n)
    if (error) throw Error(error)
  }
  const off = new Set(variant?.excluded)
  const g: GameState = {
    first: 0,
    ps: [],
    fixedPact: false,
    deck: [],
    shop: [],
    market: [],
    piles: [],
    out: [],
    bag: [],
    played: false,
    playedCard: null,
    extra: false,
    recycled: false,
    compass: false,
    discount: false,
    c: null,
    dice: null,
    team: [],
    bonus: [],
    pos: 0,
    refused: [],
    pacts: [],
    success: null,
    queue: [],
    blockBonus: false,
    rerolled: false,
    growth: null,
    selection: [],
    tax: [],
    resolving: null,
    target: -1,
    attack: -1,
    exchange: -1,
    itemId: -1,
    firstMemory: -1,
    keep: 0,
    back: '',
    resume: '',
    growthResume: '',
    afterTrim: '',
    variant,
    version: 18,
    rust: {},
    // Identifiant public indépendant de la graine et des titres d’accès.
    // getRandomValues fonctionne aussi en HTTP sur le réseau local.
    matchId: humans
      ? Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) =>
          b.toString(16).padStart(2, '0'),
        ).join('')
      : undefined,
    started: humans ? Date.now() : null,
    prices: { ...tariffs, ...prices },
    styles,
    seed: seed >>> 0,
    initial: seed >>> 0,
    humans,
    rev: 0,
    round: 1,
    turn: 0,
    phase: 'buy',
    log: [],
    stock: lands.map(() => 2 * n),
    deckOut: [],
    shopOut: [],
    metrics: {
      elapsedSeconds: 0,
      turns: 0,
      mainActions: [0, 0, 0, 0],
      stolen: 0,
      trades: 0,
      refusals: 0,
      betrayals: 0,
      excess: 0,
      shortage: 0,
      ties: 0,
      buy: [0, 0, 0],
      loss: [0, 0, 0, 0],
      gro: 0,
      recycled: 0,
      statLoss: 0,
      training: 0,
      tests: {},
    },
  }
  g.bag = shuffle(
    g,
    range(n === 6 ? 24 : 20).map((i) => i % 5),
  )
  g.deck = shuffle(
    g,
    copies.flatMap((count, id) => Array(count).fill(id)),
  )
  g.deck = g.deck.filter((id) => !off.has('a' + id))
  g.shop = shuffle(g, range(24)).filter((id) => !off.has('e' + id))
  g.market = [draw(g, 'shop') ?? null, draw(g, 'shop') ?? null]
  g.piles = lands.map((_, t) =>
    shuffle(g, range(10)).filter((id) => !off.has('d' + (10 * t + id))),
  )
  g.out = lands.map(() => [])
  g.ps = ids.map((h, i) => ({
    i,
    h,
    name: heroes[h],
    s: [...(variant?.start[h] ?? base[h])],
    gold: 2,
    r: [0, 0, 0, 0, 0],
    hand: [
      required(draw(g), 'main initiale'),
      required(draw(g), 'main initiale'),
    ],
    eq: [],
    pending: [],
    used: false,
    inv: false,
    info: '',
    completed: [],
    loyal: 0,
    betrayed: 0,
    rebuffs: 0,
    foreseen: {},
    disabled: [],
    sabotage: null,
  }))
  if (!humans) {
    g.encounters = []
    for (const p of g.ps) {
      p.received = [...p.hand]
      p.uses = []
    }
  }
  let pool = range(n)
  do {
    let rolls = pool.map(() => 2 + rand(g, 6) + rand(g, 6))
    log(
      g,
      'Initiative · ' +
        pool.map((i, j) => g.ps[i].name + ' ' + rolls[j]).join(' / '),
    )
    pool = pool.filter((_, j) => rolls[j] === Math.max(...rolls))
  } while (pool.length > 1)
  g.first = g.turn = pool[0]
  if (humans) observe(g)
  start(g)
  return g
}
function start(g: GameState) {
  let p = g.ps[g.turn]
  g.phase = 'buy'
  g.played = false
  g.playedCard = null
  p.inv = false
  g.extra = false
  g.recycled = false
  g.compass = false
  g.discount = false
  g.success = null
  g.blockBonus = false
  g.metrics.turns++
  log(g, 'Tour de ' + p.name)
  if (p.pending.length) install(g, p, p.pending.shift()!, 'buy')
}
function finish(g: GameState) {
  for (const id in g.rust) if (g.rust[id] === g.turn) delete g.rust[id]
  syncRust(g)

  g.turn = (g.turn + 1) % g.ps.length
  if (g.turn === g.first) {
    let w = g.ps.filter((p) => p.r.every((x) => x >= 2))
    if (w.length) {
      if (w.length > 1) g.metrics.ties++
      w = w.filter((p) => sum(p.r) === Math.max(...w.map((q) => sum(q.r))))
      while (w.length > 1) {
        let rolls = w.map(() => 1 + rand(g, 6))
        log(
          g,
          'Départage · ' + w.map((p, j) => p.name + ' ' + rolls[j]).join(' / '),
        )
        w = w.filter((_, j) => rolls[j] === Math.max(...rolls))
      }
      if (g.started)
        g.metrics.elapsedSeconds = Math.round((Date.now() - g.started) / 1000)
      g.winner = w[0].i
      g.phase = 'won'
      log(g, w[0].name + ' réunit les cinq artefacts !')
      return
    }
    g.round++
  }
  start(g)
}
function gain(g: GameState, p: Seat, t: number | undefined) {
  if (t == null) return
  if (p.r[t] === 3) {
    g.stock[t]++
    p.gold += 2
    g.metrics.excess++
    log(g, p.name + ' · surplus +2 or')
  } else {
    p.r[t]++
    if (
      p.h === 5 &&
      p.r[t] === 2 &&
      !p.completed.includes(t) &&
      p.completed.length < 3
    ) {
      p.completed.push(t)
      if (p.s.some((x) => x < 7)) g.growth = p.i
    }
  }
}
function loose(p: Seat) {
  return range(5).filter((i) => p.r[i] % 2)
}
function add(p: Seat, x: number | undefined) {
  if (x != null) {
    p.hand.push(x)
    p.received?.push(x)
  }
}
function discard(g: GameState, p: Seat, j: number) {
  g.deckOut.push(...p.hand.splice(j, 1))
}
function checkHand(g: GameState) {
  let p = g.ps.find((p) => p.hand.length > 5)
  if (p && g.phase !== 'trim') {
    g.afterTrim = g.phase
    g.phase = 'trim'
  }
}
export function actor(g: GameState) {
  if (g.phase === 'grow') return required(g.growth, 'croissance')
  if (g.phase === 'won') return -1
  if (g.phase === 'trim')
    return required(
      g.ps.find((p) => p.hand.length > 5),
      'main excédentaire',
    ).i
  if (
    g.phase === 'damage' ||
    g.phase === 'answer' ||
    g.phase === 'defend' ||
    g.phase === 'trade'
  )
    return g.target
  if (g.phase === 'penalty') return g.queue[0].i
  if (['prepare', 'adjust', 'pact'].includes(g.phase)) return g.team[g.pos]
  return g.turn
}
function invite(g: GameState) {
  if (g.ps[g.turn].sabotage?.id === 19) return []
  return g.ps.filter(
    (p) => p.i !== g.turn && !p.inv && !g.refused.includes(p.i),
  )
}
// Un seul lancer initial pour les deux participants. Toute relance a une source.
function roll(g: GameState) {
  if (g.phase !== 'prepare' || g.dice) throw Error('Dés déjà lancés')
  g.phase = 'adjust'
  g.pos = 0
  g.dice = g.team.map(() => [1 + rand(g, 6), 1 + rand(g, 6)])
  g.bonus = g.team.map(() => 0)
  g.rerolled = false
  g.blockBonus = false
  g.team.forEach((i, j) => {
    const p = g.ps[i],
      id = p.sabotage?.id
    if (id == null) return
    if (id === 19 && i !== g.turn) return
    if (id === 7) {
      const d = dice(g)[j],
        index = d[0] >= d[1] ? 0 : 1,
        old = d[index]
      d[index] = 1 + rand(g, 6)
      log(g, p.name + ' · malédiction · ' + old + ' → ' + d[index])
    }
    if (id === 9 && i === g.turn) g.blockBonus = true
    g.bonus[j] -= { 6: 2, 8: 3, 10: 1 }[id] || 0
    exhaust(g, p)
  })
}
function total(g: GameState) {
  return sum(
    g.team.map(
      (i, j) =>
        sum(dice(g)[j]) + equipped(g.ps[i], current(g).stat) + g.bonus[j],
    ),
  )
}
function threshold(g: GameState) {
  const c = current(g)
  return required(g.team.length === 1 ? c.solo : c.duo, 'seuil')
}
function endChallenge(g: GameState) {
  g.out[current(g).t].push(current(g).k)
  g.c = null
  g.phase = 'end'
  g.pacts = []
  g.dice = null
  g.team = []
}
function reward(g: GameState) {
  let { t, gold } = current(g),
    team = g.team.map((i) => g.ps[i]),
    b = g.pacts
  let winners = team
  if (team.length === 2) {
    log(
      g,
      team
        .map((p, i) => p.name + ' · ' + (b[i] ? 'Trahison' : 'Fidélité'))
        .join(' / '),
    )
    team.forEach((p, j) => {
      if (g.profiles)
        remember((g.memory ??= []), p.i, team[1 - j].i, !!b[1 - j])
      if (b[j]) p.betrayed++
      else p.loyal++
    })
    if (g.move)
      g.move.pacts = team.map((p, j) => ({ h: p.h, betrayed: !!b[j] }))
    g.metrics.betrayals += sum(b)
    if (sum(b) === 2) winners = []
    else if (sum(b) === 1) {
      winners = [team[b.indexOf(1)]]
    }
  }
  if (winners.length) {
    for (let p of winners) p.gold += gold / winners.length
    while (g.stock[t] < 2 && g.bag.includes(t)) {
      g.bag.splice(g.bag.indexOf(t), 1)
      g.stock[t]++
    }
    shuffle(g, g.bag)
    let count = Math.min(2, g.stock[t])
    g.stock[t] -= count
    if (count < 2) g.metrics.shortage++
    for (let j = 0; j < count; j++) gain(g, winners[j % winners.length], t)
    log(
      g,
      winners.map((p) => p.name).join(' et ') +
        ' · ' +
        gold / winners.length +
        ' or par personne · ' +
        count +
        ' moitié(s) au total',
    )
  }
  g.success = { partner: g.team[1], pacts: [...b], share: gold / 2 }
  endChallenge(g)
  if (g.grudge != null) {
    const slot = g.grudge
    delete g.grudge
    if (g.move) g.move.pactCard = 20
    const owner = team[0]
    if (b[1] === 1) {
      useCard(g, owner, slot, team[1].i)
    } else {
      playAction(g, owner, slot)
      log(g, owner.name + ' · La rancune éternelle défaussée sans effet')
    }
  }
}
function resolve(g: GameState) {
  let c = current(g),
    ok = total(g) > threshold(g)
  if (g.encounters?.length)
    g.encounters[g.encounters.length - 1] = [10 * c.t + c.k, 1, Number(ok)]
  log(
    g,
    c.name +
      ' · ' +
      dice(g)
        .map((x) => x.join('+'))
        .join(' / ') +
      ' · ' +
      total(g) +
      ' contre ' +
      threshold(g) +
      (ok ? ' · réussite' : ' · échec'),
  )
  for (let i of g.team) {
    let p = g.ps[i],
      key = [g.team.length, c.d, p.name].join('/'),
      m = (g.metrics.tests[key] ??= [0, 0])
    m[0]++
    if (ok) {
      m[1]++
      if (p.h === 2 && c.stat === 2) p.gold += 2
    }
  }
  if (ok) {
    g.pacts = []
    if (g.team.length === 1) return reward(g)
    g.phase = 'pact'
    g.pos = 0
    return
  }
  g.queue = []
  for (let i of g.team) {
    const p = g.ps[i]
    const { paid, savings, queue } = challengePenalty(
      p,
      c.pen,
      active(p, 23),
      loose(p).length > 0,
    )
    p.gold -= paid
    g.metrics.loss[0] += paid
    g.metrics.gro += savings
    g.queue.push(...queue)
  }
  penalty(g)
}
function penalty(g: GameState) {
  if (g.queue.length) {
    g.phase = 'penalty'
    return
  }
  endChallenge(g)
}
function attackDone(g: GameState) {
  if (g.tax?.length) {
    g.target = g.tax.shift()!
    g.phase = 'defend'
  } else g.phase = g.back
}
function attack(g: GameState, defense: number | null = null) {
  const id = g.attack,
    a = g.ps[g.turn],
    victim = g.ps[g.target]
  let target = victim
  if (defense === 27) victim.gold++
  if (defense === 33) a.gold = Math.max(0, a.gold - 2)
  if (defense === 32 && (id === 3 || id === 20 || sabotage(id))) target = a
  else if (defense != null && defense !== 25) return attackDone(g)
  if (money(id)) {
    const cost = { 3: 3, 4: 2, 5: 1, 17: 4, 18: g.success?.share, 20: 3 }[id]
    const amount = Math.max(
      0,
      Math.min(target.gold, required(cost, 'coût') - (defense === 25 ? 3 : 0)),
    )
    target.gold -= amount
    if (![3, 20].includes(id)) a.gold += amount
    log(g, target.name + ' perd ' + amount + ' or')
  } else if (sabotage(id)) {
    if (!target.sabotage) {
      target.sabotage = { id, left: id === 10 ? 2 : 1 }
      g.resolving = null
    }
  } else if (id <= 2) {
    const pool = loose(target)
    if (id === 2)
      a.info =
        target.name +
        ' · moitiés libres · ' +
        (pool.map((t) => gems[t]).join(', ') || 'aucune')
    else if (pool.length) {
      const t = pool[rand(g, pool.length)]
      target.r[t]--
      if (id === 1) {
        a.r[g.exchange]--
        gain(g, target, g.exchange)
      } else g.metrics.stolen++
      gain(g, a, t)
    } else log(g, 'Aucune moitié isolée')
  } else if (id === 11 || id === 15) {
    g.phase = 'damage'
    return
  } else if (id === 12) {
    g.rust[g.itemId] = target.i
  } else if (id === 13) {
    target.eq.splice(target.eq.indexOf(g.itemId), 1)
    install(g, a, g.itemId, g.back)
    return
  } else if (id === 14) {
    add(a, target.hand.splice(rand(g, target.hand.length), 1)[0])
  } else if (id === 16) {
    g.phase = 'mirror'
    return
  } else if (id === 49)
    a.info =
      target.name + ' · ' + target.hand.map((x) => actions[x][0]).join(', ')
  attackDone(g)
}
function reroll(g: GameState, p: Seat, x: number, best: boolean, name: string) {
  const pair = dice(g)[g.pos],
    old = pair[x],
    next = 1 + rand(g, 6)
  pair[x] = best ? Math.max(old, next) : next
  log(
    g,
    p.name +
      ' · ' +
      name +
      ' · dé ' +
      (x + 1) +
      ' de ' +
      old +
      ' à ' +
      next +
      ' · retenu ' +
      pair[x],
  )
}
function peek(g: GameState, p: Seat, territories: number[]) {
  p.info = territories
    .map((t) => {
      if (!g.piles[t].length) g.piles[t] = shuffle(g, g.out[t].splice(0))
      const c = drawChallenge(
        t,
        required(g.piles[t].at(-1), 'pioche Défi'),
        g.variant,
      )
      p.foreseen[t] = c
      return (
        lands[t] +
        ' · ' +
        c.name +
        ' · ' +
        stats[c.stat] +
        ' · ' +
        c.mode +
        ' ' +
        (c.mode !== 'DUO' ? 'solo > ' + c.solo : '') +
        (c.mode !== 'SOLO' ? ' duo > ' + c.duo : '') +
        ' · ' +
        c.gold +
        ' or · perte ' +
        penalties[c.pen]
      )
    })
    .join(' / ')
}
function useCard(g: GameState, p: Seat, j: number, target: number) {
  const id = playAction(g, p, j),
    name = actions[id][0]
  log(g, p.name + ' joue ' + name)
  g.back = g.phase
  if (id < 21 || id === 49) {
    g.attack = id
    g.target = target
    g.tax = []
    if (id === 5) {
      g.tax = range(g.ps.length - 1).map((j) => (g.turn + 1 + j) % g.ps.length)
      g.target = g.tax.shift()!
    }
    g.phase =
      id === 1 ? 'exchange' : [12, 13].includes(id) ? 'itemTarget' : 'defend'
    return
  }
  if (id <= 38) g.bonus[g.pos] += id === 34 ? 2 : 3
  else if (id === 39 || id === 41) reroll(g, p, target, id === 41, name)
  else if (id === 40) {
    reroll(g, p, 0, false, name)
    reroll(g, p, 1, false, name)
  } else if (id <= 44) p.gold += id === 43 ? 4 : 3
  else if (id <= 46) {
    if (id === 46) p.gold -= 5
    gain(g, p, g.bag.pop())
  } else if (id === 47) {
    g.selection = range(3)
      .map(() => draw(g))
      .filter((x) => x != null)
    g.keep = Math.min(2, g.selection.length)
    if (g.keep) g.phase = 'choose'
  } else if (id === 48) peek(g, p, range(5))
  else if (id === 50) g.phase = 'master'
  else if (id === 51) g.discount = true
}
function canPlay(g: GameState, i: number) {
  return i === g.turn && !g.played && g.playedCard == null
}
function playAction(g: GameState, p: Seat, j: number) {
  const id = p.hand[j]
  if (id == null) throw Error('Carte absente')
  if (p.i === g.turn) {
    if (!canPlay(g, p.i)) throw Error('Carte Action déjà jouée')
    g.played = true
    g.playedCard = id
  } else if (
    g.phase !== 'defend' ||
    !defends(id, g.attack) ||
    p.i !== g.target
  ) {
    throw Error('Seule une Défense est permise hors tour')
  }
  p.uses?.push(id)
  p.hand.splice(j, 1)
  if (p.i === g.turn) g.resolving = id
  else g.deckOut.push(id)
  return id
}
export function choices(g: GameState, i: number): Option[] {
  let p = g.ps[i],
    a: Option[] = [],
    f = g.phase
  if (
    !p ||
    f === 'won' ||
    (actor(g) !== i &&
      !(
        f === 'pact' &&
        g.team.includes(i) &&
        g.pacts[g.team.indexOf(i)] == null
      ))
  )
    return a
  const opt = (kind: string, label: string, x?: Option['x'], y?: Option['y']) =>
    a.push({ kind, label, x, y })
  const others = g.ps.filter((q) => q !== p)
  const hand = () => p.hand.forEach((x, j) => opt('drop', cards[x], j))
  const eq = () => p.eq.forEach((x, j) => opt('remove', equipName(x), j))
  if (['buy', 'main', 'end'].includes(f)) {
    if (canPlay(g, i))
      p.hand.forEach((id, j) => {
        const self = () => opt('card', cards[id], j)
        if (id < 21 || id === 49) {
          if (id === 20) return
          if (id === 5) return self()
          for (const q of others) {
            if (id <= 2 && (!sum(q.r) || (id === 1 && !loose(p).length)))
              continue
            if (sabotage(id) && q.sabotage) continue
            if ([3, 4].includes(id) && !q.gold) continue
            if ([11, 12, 13].includes(id) && !q.eq.length) continue
            if ([14, 15, 16, 49].includes(id) && !q.hand.length) continue
            if ([17, 18].includes(id)) {
              if (!g.success || q.i !== g.success.partner) continue
              const [a, b] = g.success.pacts
              if (a !== 0 || b !== (id === 18 ? 0 : 1)) continue
            }
            opt('card', cards[id] + ' → ' + q.name, j, q.i)
          }
        } else if (
          [42, 43, 47].includes(id) ||
          (id === 44 && g.success && !g.blockBonus) ||
          (id === 45 && g.bag.length) ||
          (id === 46 && g.bag.length && p.gold >= 5) ||
          (id === 48 && f !== 'end') ||
          (id === 50 && p.s.some((x) => x < 7)) ||
          (id === 51 && f === 'buy')
        )
          self()
      })
    if (p.h === 3 && !g.recycled && p.gold >= 2)
      p.hand.forEach((v, j) =>
        opt('recycle', 'Recycler · ' + actions[v][0] + ' · 2 or', j),
      )
    if (active(p, 22) && !g.compass && f !== 'end')
      lands.forEach((l, t) => opt('peek', 'Boussole · ' + l, t))
    if (!p.used) {
      if (p.h === 1 && g.bag.length) opt('bagPower', 'Instinct mystérieux')
      if (p.h === 2 && loose(p).length)
        others
          .filter((q) => loose(q).length)
          .forEach((q) => opt('inspect', 'Arnaque · ' + q.name, q.i))
      if (p.h === 3 && p.hand.length < 5)
        for (const id of new Set(g.deckOut))
          opt('recover', 'Mémoire · ' + actions[id][0], id)
      if (p.h === 4) opt('treasure', 'Trésor du cyclope · +8 or')
      if (p.h === 5) opt('time', 'Temps des démons · deuxième action')
    }
    p.eq.forEach((v, j) => opt('retire', 'Retirer ' + equipName(v), j))
    for (let q of others) opt('offer', 'Négocier avec ' + q.name, q.i)
  }
  switch (f) {
    case 'grow':
    case 'master':
      p.s.forEach((s, j) => {
        if (s < 7) opt('increase', '+1 ' + stats[j], j)
      })
      break
    case 'exchange':
      for (const t of loose(p)) opt('exchange', gems[t], t)
      break
    case 'mirror':
      g.ps[g.target].hand.forEach((id, j) => opt('mirror', cards[id], j))
      break
    case 'itemTarget':
      g.ps[g.target].eq.forEach((id, j) => opt('targetItem', equipName(id), j))
      break
    case 'memory':
      for (const id of new Set(g.deckOut))
        if (id !== g.firstMemory) opt('memory', cards[id], id)
      break
    case 'buy':
      if (p.gold >= price(g, 'market'))
        g.market.forEach((x, j) => {
          if (x != null)
            opt('buy', equipName(x) + ' · ' + price(g, 'market') + ' or', j)
        })
      if (p.gold >= price(g, 'blind') && (g.shop.length || g.shopOut.length))
        opt('blind', 'À l’aveugle · ' + price(g, 'blind') + ' or')
      if (p.gold >= g.prices.bag && g.bag.length)
        opt('bag', 'Sac mystère · ' + g.prices.bag + ' or')
      opt('skip', 'Passer à l’action')
      break
    case 'main':
      lands.forEach((l, j) => opt('challenge', l, j))
      opt('work', 'Travailler · +' + wage(p) + ' or')
      opt('draw', 'Piocher')
      if (p.gold >= trainingCost(g, p))
        p.s.forEach((v, j) => {
          if (v < 7)
            opt(
              'train',
              '+1 ' + stats[j] + ' · ' + trainingCost(g, p) + ' or',
              j,
            )
        })
      break
    case 'end':
      if (g.extra) opt('second', 'Deuxième action')
      else opt('finish', 'Terminer mon tour')
      break
    case 'install':
      if (p.eq.length < 2) opt('install', 'Équiper', -1)
      else eq()
      opt('reject', 'Défausser le nouvel équipement')
      break
    case 'choose':
      g.selection.forEach((x, j) => opt('select', cards[x], j))
      break
    case 'mystery':
      g.selection.forEach((x, j) => opt('pick', gems[x], j))
      break
    case 'swindle':
      for (const take of loose(g.ps[g.target]))
        for (const give of loose(p))
          opt(
            'swindle',
            'Recevoir ½ ' + gems[take] + ' · Céder ½ ' + gems[give],
            take,
            give,
          )
      break
    case 'invite':
      if (current(g).mode !== 'DUO') opt('solo', 'Tenter seul')
      if (current(g).mode !== 'SOLO')
        invite(g).forEach((q) => opt('invite', 'Inviter ' + q.name, q.i))
      if (current(g).mode === 'DUO' && !invite(g).length)
        opt('refusal', 'Aucun partenaire · +2 or')
      break
    case 'answer':
      opt('yes', 'Accepter')
      opt('no', 'Refuser')
      break
    case 'prepare':
      opt('roll', 'Lancer les dés')
      break
    case 'adjust':
      if (p.h === 0 && !p.used) opt('power', 'Force colossale · +3')
      if (p.h === 1 && current(g).stat === 3 && !g.rerolled)
        for (let j of [0, 1])
          opt(
            'reroll',
            'Dé ' + (j + 1) + ' · ' + dice(g)[g.pos][j],
            j,
            'Chance insolente',
          )
      if (canPlay(g, i) && !g.blockBonus)
        p.hand.forEach((id, j) => {
          if (id === 34 || id === 35 + current(g).stat || id === 40)
            opt('card', cards[id], j)
          if (id === 39 || id === 41)
            for (const d of [0, 1])
              opt('card', 'Dé ' + (d + 1) + ' · ' + dice(g)[g.pos][d], j, d)
        })
      opt('confirm', 'Valider le résultat')
      break
    case 'pact':
      opt('pact', 'Fidélité', 0)
      opt('pact', 'Trahison', 1)
      if (canPlay(g, i) && p.hand.includes(20))
        opt('grudge', 'Fidélité + Rancune éternelle', p.hand.indexOf(20))
      break
    case 'trim':
      hand()
      break
    case 'defend':
      p.hand.forEach((id, j) => {
        if (defends(id, g.attack)) opt('block', cards[id], j)
      })
      opt('accept', 'Subir l’attaque')
      break
    case 'damage':
      g.attack === 15 ? hand() : eq()
      break
    case 'penalty': {
      let k = g.queue[0].type
      if (k === 'stat')
        p.s.forEach((v, j) => {
          if (v > 1) opt('reduce', stats[j] + ' · ' + v + ' → ' + (v - 1), j)
        })
      else if (k === 'eq') eq()
      else if (k === 'hand') hand()
      else loose(p).forEach((t) => opt('lose', gems[t], t))
      break
    }
    case 'give':
      resources(p, true).forEach((r) => opt('give', r.label, r))
      opt('cancel', 'Annuler')
      break
    case 'claim':
      gems.forEach((name, j) => opt('claim', 'Annoncer ' + name, j))
      opt('cancel', 'Annuler')
      break
    case 'ask':
      resources(g.ps[g.target], false).forEach((r) => opt('ask', r.label, r))
      opt('cancel', 'Annuler')
      break
    case 'trade':
      possible(p, required(g.want, 'demande')).forEach((r) =>
        opt('agree', 'Accepter contre ' + r.label, r),
      )
      opt('decline', 'Refuser')
      break
  }
  return a
}

function take(p: Seat, r: Resource) {
  const k = r.type,
    j = required(r.j, 'ressource')
  if (k === 'gold') p.gold -= j
  else if (k === 'eq' || k === 'hand') return p[k].splice(j, 1)[0]
  else p.r[j] -= k === 'pair' ? 2 : 1
}
function put(g: GameState, p: Seat, r: Resource, x: number | undefined) {
  if (r.type === 'gold') p.gold += r.j
  else if (r.type === 'hand') add(p, x)
  else if (r.type === 'eq') p.pending.push(required(x, 'équipement'))
  else for (let j = 0; j < (r.type === 'pair' ? 2 : 1); j++) gain(g, p, r.j)
}
export function step(g: GameState, i: number, index: number) {
  let cmd = choices(g, i)[index]
  if (!cmd || !Number.isInteger(index)) throw Error('Choix indisponible')
  // Un seul envoi scelle la carte et la fidélité. Jusqu’au second pacte,
  // mouvement, quota et taille de main publics restent ceux d'un pacte ordinaire.
  const k = cmd.kind === 'grudge' ? 'pact' : cmd.kind
  const x = typeof cmd.x === 'number' ? cmd.x : -1
  const y = typeof cmd.y === 'number' ? cmd.y : -1
  const resource = () => {
    if (typeof cmd.x !== 'object') throw Error('Ressource invalide')
    return cmd.x
  }
  let p = g.ps[i],
    q = g.ps[g.target],
    f = g.phase
  const previousLog = g.log[0]
  if (g.humans && !g.timeline) observe(g)
  if (g.timeline)
    g.move = publicMove(g, i, k === 'pact' ? { kind: k, label: '' } : cmd)
  const wasUsed = p.used
  g.rev++
  const mainIndex = ['challenge', 'work', 'train', 'draw'].indexOf(k)
  if (f === 'main' && mainIndex >= 0) g.metrics.mainActions[mainIndex]++
  switch (k) {
    case 'retire':
      g.shopOut.push(...p.eq.splice(x, 1))
      break
    case 'skip':
      g.phase = 'main'
      break
    case 'buy':
    case 'blind': {
      let visible = k === 'buy',
        item = visible ? g.market[x] : draw(g, 'shop')
      if (visible) g.market[x] = draw(g, 'shop') ?? null
      p.gold -= visible ? price(g, 'market') : price(g, 'blind')
      g.metrics.buy[visible ? 0 : 1]++
      install(g, p, required(item, 'achat'), 'main')
      break
    }
    case 'bag':
      p.gold -= g.prices.bag
      gain(g, p, g.bag.pop())
      g.metrics.buy[2]++
      log(g, p.name + ' fouille le sac')
      g.phase = 'main'
      break
    case 'install':
    case 'remove':
    case 'reject':
    case 'drop':
    case 'reduce':
    case 'lose':
      if (k === 'reduce') {
        p.s[x]--
        g.metrics.statLoss++
        log(
          g,
          p.name +
            ' · sanction compensatoire · −1 ' +
            stats[x] +
            ' (' +
            p.s[x] +
            ')',
        )
      }
      if (k === 'remove') {
        g.shopOut.push(...p.eq.splice(x, 1))
        if (f !== 'install') g.metrics.loss[2]++
      }
      if (k === 'drop') {
        discard(g, p, x)
        if (f !== 'trim') g.metrics.loss[1]++
      }
      if (k === 'lose') {
        p.r[x]--
        g.stock[x]++
        g.metrics.loss[3]++
      }
      if (f === 'install') {
        if (k === 'reject') g.shopOut.push(required(g.item, 'équipement'))
        else {
          p.eq.push(required(g.item, 'équipement'))
          p.uses?.push(actions.length + g.item!)
        }
        g.phase = g.resume
        delete g.item
        if (p.pending.length) install(g, p, p.pending.shift()!, g.resume)
      } else if (f === 'trim') g.phase = g.afterTrim
      else if (f === 'damage') attackDone(g)
      else {
        g.queue.shift()
        penalty(g)
      }
      break
    case 'work':
      p.gold += wage(p)
      log(g, p.name + ' travaille · +' + wage(p) + ' or')
      g.phase = 'end'
      break
    case 'train':
      g.metrics.training++
      p.gold -= trainingCost(g, p)
      p.s[x]++
      log(g, p.name + ' se perfectionne en ' + stats[x])
      g.phase = 'end'
      break
    case 'draw':
      g.selection = range(2)
        .map(() => draw(g))
        .filter((v) => v != null)
      g.phase = g.selection.length ? 'choose' : 'end'
      break
    case 'select':
      add(p, g.selection.splice(x, 1)[0])
      if (g.keep > 1) {
        g.keep--
        break
      }
      g.deck.unshift(...g.selection.splice(0))
      g.phase = g.keep ? g.back : 'end'
      g.keep = 0
      break
    case 'finish':
      finish(g)
      break
    case 'challenge': {
      if (!g.piles[x].length) g.piles[x] = shuffle(g, g.out[x].splice(0))
      g.c = drawChallenge(
        x,
        required(g.piles[x].pop(), 'pioche Défi'),
        g.variant,
      )
      g.encounters?.push([10 * x + current(g).k, 0, 0])
      for (const q of g.ps) delete q.foreseen[x]
      g.team = [i]
      g.refused = []
      g.phase = 'invite'
      log(g, p.name + ' affronte ' + current(g).name)
      break
    }
    case 'solo':
      g.phase = 'prepare'
      g.pos = 0
      break
    case 'invite':
      g.target = x
      g.phase = 'answer'
      break
    case 'no':
      g.refused.push(i)
      g.metrics.refusals++
      g.phase = 'invite'
      log(g, p.name + ' décline')
      break
    case 'yes':
      p.inv = true
      g.team.push(i)
      g.phase = 'prepare'
      g.pos = 0
      log(g, p.name + ' rejoint le défi')
      break
    case 'refusal':
      p.rebuffs++
      if (p.sabotage?.id === 19) exhaust(g, p)
      g.piles[current(g).t].unshift(current(g).k)
      p.gold += 2
      g.phase = 'end'
      g.c = null
      g.team = []
      break
    case 'roll':
      p.rebuffs = 0
      roll(g)
      break
    case 'power':
      p.used = true
      g.bonus[g.pos] += 3
      break
    case 'reroll':
      g.rerolled = true
      reroll(g, p, x, false, 'Chance insolente')
      break
    case 'confirm':
      if (++g.pos === g.team.length) resolve(g)
      break
    case 'pact':
      if (cmd.kind === 'grudge') g.grudge = x
      g.pacts[g.team.indexOf(i)] = cmd.kind === 'grudge' ? 0 : x
      if (g.pacts[0] != null && g.pacts[1] != null) reward(g)
      else g.pos = g.pacts[0] == null ? 0 : 1
      break
    case 'card':
      useCard(g, p, x, y)
      break
    case 'block': {
      const defense = playAction(g, p, x)
      log(g, p.name + ' joue ' + actions[defense][0])
      attack(g, defense)
      break
    }
    case 'accept':
      attack(g)
      break
    case 'targetItem':
      g.itemId = q.eq[x]
      g.phase = 'defend'
      break
    case 'exchange':
      g.exchange = x
      g.phase = 'defend'
      break
    case 'mirror':
      discard(g, q, x)
      g.metrics.loss[1]++
      attackDone(g)
      break
    case 'peek':
      peek(g, p, [x])
      g.compass = true
      break
    case 'increase':
      p.s[x]++
      log(g, p.name + ' · +1 ' + stats[x])
      if (f === 'grow') {
        g.growth = null
        g.phase = g.growthResume
      } else g.phase = g.back
      break
    case 'recycle':
      p.gold -= 2
      g.metrics.recycled += 2
      g.recycled = true
      discard(g, p, x)
      add(p, draw(g))
      add(p, draw(g))
      log(g, p.name + ' recycle une carte')
      break
    case 'recover':
    case 'memory':
      add(p, g.deckOut.splice(g.deckOut.indexOf(x), 1)[0])
      p.used = true
      if (f === 'memory') g.phase = g.back
      else if (p.hand.length < 5 && g.deckOut.some((id) => id !== x)) {
        g.firstMemory = x
        g.back = f
        g.phase = 'memory'
      }
      break
    case 'treasure':
      p.gold += 8
      p.used = true
      log(g, 'Torgal reçoit 8 or')
      break
    case 'time':
      p.used = true
      g.extra = true
      log(g, 'Samaël obtient une seconde action')
      break
    case 'second':
      g.extra = false
      g.success = null
      g.blockBonus = false
      g.phase = 'main'
      break
    case 'bagPower':
      g.selection = g.bag.splice(-3)
      g.back = f
      g.phase = 'mystery'
      p.used = true
      break
    case 'pick':
      gain(g, p, g.selection.splice(x, 1)[0])
      g.bag.push(...g.selection.splice(0))
      shuffle(g, g.bag)
      g.phase = g.back
      break
    case 'inspect':
      g.target = x
      g.back = f
      g.phase = 'swindle'
      p.used = true
      break
    case 'swindle':
      // Retirer les deux moitiés libres avant d’appliquer les gains et plafonds.
      q.r[x]--
      p.r[y]--
      gain(g, p, x)
      gain(g, q, y)
      g.metrics.trades++
      g.phase = g.back
      log(g, p.name + ' échange une moitié avec ' + q.name)
      break
    case 'offer':
      g.target = x
      g.back = f
      g.phase = 'give'
      break
    case 'give':
      g.give = resource()
      g.claim = g.give.type === 'hand' ? '1 Action' : g.give.label
      g.phase = ['half', 'pair'].includes(g.give.type) ? 'claim' : 'ask'
      break
    case 'claim':
      g.claim =
        required(g.give, 'offre').type === 'half'
          ? '½ ' + gems[x]
          : gems[x] + ' entier'
      g.phase = 'ask'
      break
    case 'ask':
      g.want = resource()
      g.phase = 'trade'
      break
    case 'agree': {
      const offer = required(g.give, 'offre'),
        payment = resource(),
        want = required(g.want, 'demande')
      g.metrics.trades++
      let a = g.ps[g.turn],
        u = take(a, offer),
        v = take(p, payment)
      if (g.profiles) {
        const memory = (g.memory ??= [])
        if (['half', 'pair'].includes(offer.type))
          remember(memory, p.i, a.i, g.claim !== offer.label)
        if (['half', 'pair'].includes(payment.type))
          remember(memory, a.i, p.i, want.j !== payment.j)
      }
      put(g, a, payment, v)
      put(g, p, offer, u)
      log(g, a.name + ' et ' + p.name + ' ont échangé')
      g.phase = g.back
      break
    }
    case 'decline':
      log(g, p.name + ' refuse l’échange')
      g.phase = g.back
      break
    case 'cancel':
      g.phase = g.back
      break
  }
  syncRust(g)
  // La carte jouée est indisponible pendant les choix intermédiaires et les défenses.
  if (
    g.resolving != null &&
    ![
      'defend',
      'damage',
      'mirror',
      'exchange',
      'itemTarget',
      'master',
      'choose',
      'install',
    ].includes(g.phase)
  ) {
    g.deckOut.push(g.resolving)
    g.resolving = null
  }
  if (g.growth != null && g.phase !== 'grow') {
    g.growthResume = g.phase
    g.phase = 'grow'
  }
  checkHand(g)
  if (g.move && g.log[0] !== previousLog) {
    // Ne reprendre que des entrées déjà publiques de la chronique.
    g.move.detail = g.log[0]
    if (g.move.pacts) {
      const count =
        g.playedCard === 20 ? 3 : g.move.pacts.every((x) => x.betrayed) ? 1 : 2
      g.move.detail = g.log.slice(0, count).reverse().join(' · ')
    }
  }
  if (g.timeline) {
    if (g.move && !wasUsed && p.used) g.move.ultimate = p.h
    g.timeline.push(
      frame(
        g,
        g.dice ? { total: total(g), threshold: threshold(g) } : undefined,
      ),
    )
  }
}
export function view(g: GameState, i: number): View {
  const f = g.phase,
    opts = choices(g, i)
  return {
    matchId: g.matchId,
    started: g.started,
    humans: g.humans,
    variant: g.variant,
    played: !canPlay(g, g.turn),
    playedCard: g.playedCard,
    discount: g.discount,
    extra: g.extra,
    blockBonus: g.blockBonus,
    bonus: g.dice ? g.bonus : [],
    rerolled: !!g.dice && g.rerolled,
    move: g.move,
    timeline:
      g.timeline && (i < 0 || i < g.humans)
        ? f === 'won'
          ? g.timeline
          : g.timeline.slice(-60)
        : undefined,
    rev: g.rev,
    round: g.round,
    turn: g.turn,
    first: g.first,
    actor: actor(g),
    phase: f,
    winner: g.winner,
    stock: g.stock,
    bag: g.bag.length,
    market: g.market,
    log: g.log,
    c: g.c,
    team: g.team,
    dice: g.dice,
    total: g.dice ? total(g) : null,
    threshold: g.dice ? threshold(g) : null,
    options: opts,
    me: i,
    ps: g.ps.map((q) => ({
      name: q.name,
      loyal: q.loyal,
      betrayed: q.betrayed,
      rebuffs: q.rebuffs,
      i: q.i,
      h: q.h,
      s: q.s,
      gold: q.gold,
      eq: q.eq,
      disabled: q.disabled,
      sabotage: q.sabotage,
      pending: q.pending,
      inv: q.inv,
      used: q.used,
      count: sum(q.r),
      size: q.hand.length,
      bot: q.i >= g.humans || !!g.substitutes?.includes(q.i),
      ...(g.profiles && (i >= g.humans || g.substitutes?.includes(i))
        ? { grievance: g.memory?.[i]?.[q.i] ?? 0 }
        : {}),
      ...(i === q.i || q.i === g.winner ? { r: q.r } : {}),
      ...(i === q.i
        ? { hand: q.hand, info: q.info, foreseen: q.foreseen }
        : {}),
    })),
    item:
      f === 'install' && opts.length ? required(g.item, 'équipement') : null,
    claim: f === 'trade' && opts.length ? g.claim : undefined,
    prompt:
      f === 'pact' && i === g.turn && g.grudge != null
        ? 'Fidélité et Rancune éternelle scellées. En attente du partenaire.'
        : !opts.length
          ? ''
          : f === 'trade'
            ? g.ps[g.turn].name +
              ' annonce ' +
              g.claim +
              ' contre ' +
              required(g.want, 'demande').label
            : f === 'defend'
              ? cards[g.attack]
              : f === 'install'
                ? equipName(required(g.item, 'équipement'))
                : f === 'penalty'
                  ? g.queue[0].type === 'stat'
                    ? 'Sanction incomplète après réductions. Choisis une statistique permanente à diminuer de 1. Minimum 1.'
                    : penalties[current(g).pen]
                  : '',
    metrics: f === 'won' ? g.metrics : null,
    seed: f === 'won' && i >= 0 ? g.initial : null,
    targetEquipment: f === 'itemTarget' && opts.length ? g.ps[g.target].eq : [],
    keep: g.keep,
    prices: {
      ...g.prices,
      market: price(g, 'market'),
      blind: price(g, 'blind'),
    },
    fixedPact: !!g.fixedPact,
  }
}

export const bot = createBot({ actor, view, rand, equipped, step, gems })
