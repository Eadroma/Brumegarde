import { gameState, record } from '../engine/validation.mts'
import { required } from './required.mts'
import * as G from '../engine/rules.mts'
import * as S from '../engine/simulation.mts'
import * as fs from 'node:fs'
import * as os from 'node:os'
import * as path from 'node:path'
import assert from 'node:assert/strict'
import test from 'node:test'
import { api, handler, restore } from '../server/local.mts'
import { chance } from '../engine/strategy.mts'
import { createBot } from '../engine/bots.mts'
import { command, createRoom, updateRoom } from '../engine/table.mts'

import { standard, problem } from '../engine/variants.mts'

function act(g: G.GameState, k: string, x?: G.Option['x'], i = G.actor(g)) {
  const a = G.choices(g, i),
    j = a.findIndex((o) => o.kind === k && (x === undefined || o.x === x))
  assert.ok(j >= 0, k + ' indisponible en ' + g.phase)
  G.step(g, i, j)
}
function setup() {
  let g = G.create([0, 1, 2], 2, 123)
  g.turn = g.first = 0
  return g
}
function check(g: G.GameState) {
  let totals = g.stock.slice(),
    actions = g.deck.length + g.deckOut.length,
    equipment =
      g.shop.length +
      g.shopOut.length +
      g.market.filter((x) => x != null).length
  if (g.resolving != null) actions++
  for (const p of g.ps) if (p.sabotage) actions++
  for (let t of g.bag) totals[t]++
  if (g.phase === 'mystery') for (let t of g.selection) totals[t]++
  if (g.phase === 'choose') actions += g.selection.length
  if (g.phase === 'install') equipment++
  for (let p of g.ps) {
    assert.ok(
      p.gold >= 0 &&
        p.eq.length <= 2 &&
        p.hand.length <= (g.phase === 'trim' ? 6 : 5),
    )
    assert.ok(p.s.every((x) => x <= 7 && x >= 1))
    actions += p.hand.length
    equipment += p.eq.length + p.pending.length
    p.r.forEach((v, t) => {
      assert.ok(v >= 0 && v <= 3)
      totals[t] += v
    })
  }
  assert.ok(
    totals.every(
      (v, t) =>
        v === 2 * g.ps.length + 4 + Number(g.ps.length === 6 && t !== 4),
    ),
  )
  assert.equal(actions, 60)
  assert.equal(equipment, 24)
  g.piles.forEach((a, t) =>
    assert.equal(a.length + g.out[t].length + (g.c?.t === t ? 1 : 0), 10),
  )
}
test('Tables de 3 à 6 • invariants à chaque décision', () => {
  for (let n = 3; n <= 6; n++)
    for (let seed = 1; seed <= 50; seed++) {
      let g = G.create(
        Array.from({ length: n }, (_, i) => (i + seed) % 6),
        0,
        seed,
      )
      while (g.phase !== 'won' && g.round <= 200 && g.rev < 20000) {
        check(g)
        G.bot(g)
      }
      check(g)
      assert.equal(g.phase, 'won')
      assert.equal(g.turn, g.first)
      assert.ok(g.ps[required(g.winner)].r.every((v) => v >= 2))
    }
})
test('Égalité au seuil et réduction de Grobalde', () => {
  let g = setup()
  g.piles[0] = [0]
  act(g, 'skip')
  act(g, 'challenge', 0)
  act(g, 'solo')
  act(g, 'roll')
  g.dice = [[3, 3]]
  g.ps[0].gold = 1
  let gold = g.ps[0].gold
  act(g, 'confirm')
  assert.equal(g.ps[0].gold, gold)
  assert.equal(g.ps[0].hand.length, 2)
  assert.equal(g.metrics.gro, 1)
})
function duo() {
  let g = setup()
  g.piles[0] = [6]
  act(g, 'skip')
  act(g, 'challenge', 0)
  act(g, 'invite', 1)
  act(g, 'yes')
  act(g, 'roll')
  g.dice = [
    [6, 6],
    [6, 6],
  ]
  act(g, 'confirm')
  act(g, 'confirm')
  return g
}
test('Quatre pactes, choix confidentiels dans les deux ordres', () => {
  for (let a of [0, 1])
    for (let b of [0, 1]) {
      let g = duo(),
        gold = g.ps.map((p) => p.gold)
      act(g, 'pact', b, 1)
      assert.equal(Reflect.get(G.view(g, 0), 'pacts'), undefined)
      act(g, 'pact', a, 0)
      let result = [1 + a - b, 1 + b - a]
      if (a && b) result = [0, 0]
      for (let j of [0, 1]) {
        assert.equal(g.ps[j].r[0], result[j])
        assert.equal(g.ps[j].gold - gold[j], 2 * result[j])
      }
    }
})
test('Refus, priorité au joueur actif et compensation', () => {
  let g = setup()
  g.piles[0] = [9]
  let gold = g.ps[0].gold
  for (let k of [
    'skip',
    'challenge',
    'invite',
    'no',
    'invite',
    'no',
    'refusal',
  ])
    act(g, k)
  assert.equal(g.ps[0].gold, gold + 2)
  assert.deepEqual(g.piles[0], [9])
  g = duo()
  g.ps[0].r[0] = 3
  g.stock[0] = 1
  g.bag = []
  gold = g.ps[0].gold
  act(g, 'pact', 0)
  act(g, 'pact', 0)
  assert.equal(g.ps[1].r[0], 0)
  assert.equal(g.ps[0].gold, gold + 4)
})
test('Bluff, protection des paires et irréversibilité', () => {
  let g = setup()
  g.ps[0].r[0] = 3
  act(g, 'offer', 1)
  let j = G.choices(g, 0).findIndex(
    (o) => typeof o.x === 'object' && o.x.type === 'half',
  )
  G.step(g, 0, j)
  act(g, 'claim', 2)
  act(g, 'ask')
  assert.match(G.view(g, 1).prompt, /Clé/)
  assert.equal(G.view(g, 1).ps[0].r, undefined)
  act(g, 'agree')
  assert.equal(g.ps[0].r[0], 2)
  assert.equal(g.ps[1].r[0], 1)
  act(g, 'offer', 1)
  assert.ok(
    !G.choices(g, 0).some(
      (o) => typeof o.x === 'object' && o.x.type === 'half',
    ),
  )
})
test('Les deux sessions jouent une partie complète via le salon', () => {
  let now = 1000,
    host = api({ op: 'create', n: 3, hero: 0 }, now)
  assert.throws(() => api({ op: 'join', code: host.code, hero: 0 }, now))
  let guest = api({ op: 'join', code: host.code, hero: 1 }, now)
  assert.throws(() =>
    api({ op: 'poll', code: host.code, key: 'invalide' }, now),
  )
  let seats = [host, guest],
    won = false
  for (let j = 0; j < 8000 && !won; j++) {
    now += 800
    for (let i = 0; i < 2; i++) {
      let { key, code } = seats[i],
        v = api({ key, code, op: 'poll' }, now).view
      assert.ok(v)
      assert.equal(v.ps[1 - i].hand, undefined)
      assert.equal(v.me, i)
      if (v.phase === 'won') {
        won = true
        break
      }
      if (!v.options.length) continue
      let index = v.options.findIndex(
        (o) =>
          o.kind === 'challenge' &&
          o.x === required(v.ps[i].r).findIndex((x) => x < 2),
      )
      if (v.phase === 'main' && v.round % 3 !== 0) {
        const training = v.options
          .filter((o) => o.kind === 'train')
          .sort((a, b) => v.ps[i].s[Number(a.x)] - v.ps[i].s[Number(b.x)])[0]
        if (training) index = v.options.indexOf(training)
        else if (v.ps[i].s.some((x) => x < 7))
          index = v.options.findIndex((o) => o.kind === 'work')
      }
      if (index < 0)
        index = v.options.findIndex((o) =>
          [
            'finish',
            'skip',
            'confirm',
            'decline',
            'yes',
            'pact',
            'roll',
          ].includes(o.kind),
        )
      if (index < 0) index = 0
      api({ op: 'move', index, rev: v.rev, key, code }, now)
    }
  }
  assert.ok(won)
})
test('Serveur HTTP en mémoire • pages et requêtes JSON', async () => {
  for (let url of [
    '/',
    '/index.html',
    '/favicon.svg',
    '/favicon.ico',
    '/apple-touch-icon.png',
    '/LICENSE.txt',
    '/THIRD-PARTY.txt',
    '/dist/app.js',
    '/dist/app.css',
    '/dist/lab.js',
    '/cartes/table/tapis.png',
    '/cartes/table/territoires.png',
    '/cartes/v17/hero-000.png',
    '/cartes/v17/fiche-5.jpg',
    '/cartes/v17/memo.jpg',
    '/cartes/v18/memo.svg',
    '/cartes/v18/fiche-2.svg',
    '/cartes/v18/plateau-4.svg',
    '/Regles.html',
    '/Cartes.html',
    '/cartes/v16/a0.jpg',
    '/cartes/v16/e23.jpg',
    '/cartes/v16/d49.jpg',
    '/table',
  ]) {
    let post = url === '/table',
      status,
      body = ''
    let req = {
      url,
      headers: { 'content-type': 'application/json' },
      method: post ? 'POST' : 'GET',
      socket: { localPort: 8787 },
      async *[Symbol.asyncIterator]() {
        yield JSON.stringify({ op: 'create', hero: 3, n: 4 })
      },
    }
    await handler(req, {
      writeHead(s) {
        status = s
      },
      end(b) {
        body = b.toString()
      },
    })
    assert.equal(status, 200, url)
    assert.ok(body.length)
    if (post) {
      const reply: unknown = JSON.parse(body)
      assert.ok(record(reply) && reply.waiting)
    }
  }
})
test('Les 50 défis et les fréquences des 84 autres cartes', () => {
  let names = new Set()
  for (let t = 0; t < 5; t++) {
    let a = Array.from({ length: 10 }, (_, k) => G.challenge(t, k))
    for (let c of a) {
      names.add(c.name)
      assert.equal(c.gold % 2, 0)
    }
    assert.deepEqual(
      ['SOLO', 'LIBRE', 'DUO'].map((s) => a.filter((c) => c.mode === s).length),
      [1, 6, 3],
    )
    assert.deepEqual(
      G.levels.map((_, j) => a.filter((c) => c.d === j).length),
      [1, 3, 3, 2, 1],
    )
  }
  assert.equal(names.size, 50)
  let g = setup(),
    deck = g.deck.concat(...g.ps.map((p) => p.hand))
  assert.deepEqual(
    G.cards.map((_, i) => deck.filter((x) => x === i).length),
    G.copies,
  )
  assert.ok(
    G.gear.every(
      (_, i) => [...g.shop, ...g.market].filter((x) => x === i).length === 1,
    ),
  )
})
test('Fin de manche, départage par surplus puis relances', () => {
  let g = setup()
  g.ps[0].r = [2, 2, 2, 2, 2]
  g.ps[1].r = [3, 2, 2, 2, 2]
  for (let j = 0; j < 3; j++) {
    assert.equal(g.winner, undefined)
    act(g, 'skip')
    act(g, 'work')
    act(g, 'finish')
  }
  assert.equal(g.winner, 1)
  g = setup()
  for (let p of g.ps) p.r.fill(2)
  for (let j = 0; j < 3; j++) {
    act(g, 'skip')
    act(g, 'work')
    act(g, 'finish')
  }
  assert.ok(g.log.some((s) => s.includes('Départage')))
})
test('Samaël effectue deux actions sans nouveau revenu ni achat ni carte', () => {
  const g = challengeTurn(5, 0, [42, 43])
  const gold = g.ps[0].gold
  act(g, 'card', 0)
  act(g, 'time')
  act(g, 'skip')
  act(g, 'work')
  assert.ok(!has(g, 'finish'))
  act(g, 'second')
  assert.ok(!has(g, 'buy') && !has(g, 'card') && !has(g, 'time'))
  act(g, 'work')
  assert.equal(g.ps[0].gold, gold + 13)
  assert.ok(has(g, 'finish'))
})
test('Ploom, Zikk, Torgal et Valéran • ultimes et limites', () => {
  let g = setup()
  g.turn = 1
  act(g, 'bagPower')
  act(g, 'pick')
  assert.equal(g.bag.length, 19)
  check(g)
  g.turn = 2
  g.ps[0].r[1] = 2
  assert.ok(!has(g, 'inspect'))
  g.ps[2].r[0] = 3
  assert.ok(!G.choices(g, 2).some((o) => o.kind === 'inspect' && o.x === 0))
  assert.equal(g.ps[2].used, false)
  g.ps[0].r[1] = 3
  act(g, 'inspect', 0)
  act(g, 'swindle', 1)
  assert.equal(g.ps[2].r[0], 2)
  assert.equal(g.ps[2].r[1], 1)
  assert.equal(g.ps[0].r[0], 1)
  assert.equal(g.ps[0].r[1], 2)
  assert.ok(g.ps[2].used)
  g = G.create([3, 4, 5], 2, 123)
  g.turn = 0
  g.deckOut.push(0, 1)
  const torgalBefore = g.ps[1].gold
  act(g, 'recover')
  act(g, 'memory')
  assert.equal(g.ps[0].hand.length, 4)
  act(g, 'skip')
  act(g, 'draw')
  assert.equal(g.selection.length, 2)
  act(g, 'select')
  act(g, 'finish')
  assert.equal(g.ps[1].gold, torgalBefore)
  const before = g.ps[1].gold
  act(g, 'treasure')
  act(g, 'skip')
  act(g, 'work')
  assert.equal(g.ps[1].gold, before + 14)
})
test('Une Parade bloque le vol et préserve le quota du tour suivant', () => {
  let g = setup()
  g.ps[0].hand = [0, 3]
  g.ps[1].hand = [21, 43]
  g.ps[1].r[3] = 1
  act(g, 'card', 0)
  act(g, 'block')
  assert.equal(g.ps[1].r[3], 1)
  assert.ok(!G.choices(g, 0).some((o) => o.kind === 'card'))
  act(g, 'skip')
  act(g, 'work')
  act(g, 'finish')
  act(g, 'card')
  assert.ok(g.played)
})
test('Achat visible, travail, transfert différé et conservation des équipements', () => {
  let g = setup()
  g.ps[0].gold = 7
  act(g, 'buy', 0)
  act(g, 'install')
  act(g, 'work')
  assert.equal(g.ps[0].gold, g.ps[0].eq.includes(20) ? 6 : 5)
  act(g, 'offer', 1)
  G.step(
    g,
    0,
    G.choices(g, 0).findIndex(
      (o) => typeof o.x === 'object' && o.x.type === 'eq',
    ),
  )
  act(g, 'ask')
  act(g, 'agree')
  assert.equal(g.ps[1].eq.length, 0)
  assert.equal(g.ps[1].pending.length, 1)
  check(g)
  act(g, 'finish')
  act(g, 'install')
  assert.equal(g.ps[1].eq.length, 1)
  check(g)
})
test('Déconnexion, reprise du siège et rejet des commandes anciennes', () => {
  let host = api({ op: 'create', hero: 0, n: 4 }, 1000),
    guest = api({ op: 'join', hero: 5, code: host.code }, 1000)
  const poll = (s: ReturnType<typeof api>, t: number) =>
    api({ key: s.key, code: s.code, op: 'poll' }, t)
  assert.ok(poll(host, 20000).offline)
  assert.ok(!poll(guest, 20100).offline)
  let v = poll(host, 20200)
  assert.ok(!v.offline)
  assert.equal(required(v.view).ps[0].h, 0)
  assert.throws(
    () => api({ ...host, op: 'move', index: 0, rev: -3 }, 20500),
    /évolué/,
  )
})
test('La sauvegarde réseau survit au redémarrage sans exposer de fichier par HTTP', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'brumegarde-'))
  try {
    restore(dir)
    let h = api({ op: 'create', hero: 3, n: 5 }),
      s = api({ op: 'join', hero: 2, code: h.code })
    restore(dir)
    let h2 = api({ op: 'poll', code: h.code, key: h.key })
    assert.ok(h2.offline)
    let s2 = api({ op: 'poll', code: s.code, key: s.key })
    assert.deepEqual(required(s2.view).ps[1].hand, required(s.view).ps[1].hand)
    assert.equal(s2.offline, false)
    let status
    await handler(
      { method: 'GET', url: '/.parties/' + h.code + '.json' },
      {
        writeHead(n) {
          status = n
        },
        end() {},
      },
    )
    assert.equal(status, 404)
  } finally {
    restore(null)
    fs.rmSync(dir, { recursive: true })
  }
})
function challengeTurn(h: number, stat: number, hand: number[]) {
  const ids = [h, ...[0, 1, 2, 3, 4, 5].filter((x) => x !== h).slice(0, 2)]
  const g = G.create(ids, 2, 199)
  g.turn = g.first = 0
  g.ps[0].hand = [...hand]
  g.piles[stat] = [0]
  return g
}
function toDice(g: G.GameState, stat = 0) {
  if (g.phase === 'buy') act(g, 'skip')
  act(g, 'challenge', stat)
  act(g, 'solo')
  act(g, 'roll')
}
const has = (g: G.GameState, kind: string) =>
  G.choices(g, G.actor(g)).some((o) => o.kind === kind)
test('Une seule carte de l’achat à la fin du tour, y compris après rechargement', () => {
  const g = challengeTurn(2, 0, [43, 34, 39, 45])
  act(g, 'card', 0)
  assert.equal(g.playedCard, 43)
  assert.ok(!has(g, 'card'))
  act(g, 'skip')
  assert.ok(!has(g, 'card'))
  const saved: unknown = JSON.parse(JSON.stringify(g))
  assert.ok(gameState(saved))
  toDice(saved)
  for (let kind of ['boost', 'reroll', 'roll', 'card'])
    assert.ok(!has(saved, kind))
  act(saved, 'confirm')
  assert.ok(!has(saved, 'card'))
  assert.deepEqual(saved.ps[0].hand, [34, 39, 45])
  act(saved, 'finish')
  assert.equal(saved.played, false)
})
test('Trèfle dépense la carte du tour, le pouvoir de Grobalde reste distinct', () => {
  const g = challengeTurn(0, 0, [38, 38, 39, 43])
  toDice(g)
  act(g, 'card', 0)
  assert.ok(!has(g, 'boost') && !has(g, 'reroll'))
  act(g, 'power')
  assert.equal(g.bonus[0], 6)
  assert.equal(g.playedCard, 38)
  act(g, 'confirm')
  assert.ok(!has(g, 'card'))
})
test('Dés verrouillés pour chacun des six monstres sur les quatre statistiques sauf Chance de Ploom', () => {
  for (let h = 0; h < 6; h++)
    for (let stat = 0; stat < 4; stat++) {
      const g = challengeTurn(h, stat, [5, 4])
      toDice(g, stat)
      assert.ok(!has(g, 'roll'))
      assert.equal(has(g, 'reroll'), h === 1 && required(g.c).stat === 3)
      if (has(g, 'reroll')) {
        const first = required(g.dice)[0][0]
        act(g, 'reroll', 1)
        assert.equal(required(g.dice)[0][0], first)
        assert.equal(g.played, false)
        assert.ok(!has(g, 'reroll'))
        assert.match(g.log[0], /Chance insolente/)
      }
    }
})
test('Seconde chance remplace le dé choisi une fois et consomme la carte et le quota', () => {
  const g = challengeTurn(4, 3, [39, 39, 34, 43])
  toDice(g, 3)
  const first = required(g.dice)[0][0],
    before = g.seed
  G.step(
    g,
    0,
    G.choices(g, 0).findIndex((o) => o.kind === 'card' && o.y === 1),
  )
  assert.equal(required(g.dice)[0][0], first)
  assert.notEqual(g.seed, before)
  assert.deepEqual(g.ps[0].hand, [39, 34, 43])
  assert.deepEqual(g.deckOut, [39])
  assert.equal(g.playedCard, 39)
  assert.ok(!has(g, 'reroll') && !has(g, 'boost'))
  assert.match(g.log[0], /seconde chance/)
  act(g, 'confirm')
  assert.ok(!has(g, 'card'))
})
test('Un invité ne peut pas jouer sa carte de relance ou Trèfle hors tour', () => {
  const g = setup()
  g.piles[0] = [6]
  g.ps[1].hand = [39, 34]
  act(g, 'skip')
  act(g, 'challenge', 0)
  act(g, 'invite', 1)
  act(g, 'yes')
  act(g, 'roll')
  act(g, 'confirm')
  assert.equal(G.actor(g), 1)
  assert.deepEqual(
    G.choices(g, 1).map((o) => o.kind),
    ['confirm'],
  )
})

function benchConfig(n = 4, runs = 300) {
  return {
    n,
    runs,
    plan: 'mixte',
    prices: { market: 7, blind: 6, bag: 8 },
    seed: 1001,
  }
}
test('Les bilans reproduisent les 1 200 parties de référence après correction de la Rancune', () => {
  const baseline: unknown = JSON.parse(
    fs.readFileSync('tests/rancune.json', 'utf8'),
  )
  assert.ok(
    Array.isArray(baseline) &&
      baseline.every(
        (r: unknown): r is { config: { n: number } } =>
          record(r) && record(r.config) && typeof r.config.n === 'number',
      ),
  )
  assert.deepEqual(
    baseline.map((r) => r.config.n),
    [3, 4, 5, 6],
  )
  for (const row of baseline) {
    const r = S.blank(benchConfig(row.config.n))
    for (let i = 0; i < 300; i++) S.next(r)
    for (const [key, value] of Object.entries(row))
      assert.deepEqual(Reflect.get(r, key), value, key)
    assert.equal(r.done, 300)
    assert.ok(r.appear.every((x) => x === 50 * r.config.n))
    assert.match(S.csv(r), /Solo;Facile;Tous/)
  }
})
test('Agrégation des défis en duo et exclusion des parties inachevées', () => {
  const r = S.blank(benchConfig())
  S.record(r, { ...S.run(4, 0), winner: -1 })
  assert.equal(r.failed, 1)
  assert.equal(r.done, 0)
  const game = S.run(4, 0)
  game.tests = {
    '2/3/Grobalde': [3, 2],
    '2/3/Ploom': [3, 2],
    '1/0/Zikk': [4, 3],
  }
  S.record(r, game)
  assert.equal(r.done, 1)
  assert.deepEqual(S.difficulty(r)[3][1], [3, 2])
  assert.deepEqual(S.difficulty(r, 'Ploom')[3][1], [3, 2])
  assert.deepEqual(S.difficulty(r, 'Ploom')[0][0], [0, 0])
  assert.deepEqual(S.difficulty(r)[0][0], [4, 3])
})
test('Six places • 84 moitiés, six monstres et quatre robots en réseau', () => {
  const g = G.create([0, 1, 2, 3, 4, 5], 1, 1001)
  assert.deepEqual(g.stock, [12, 12, 12, 12, 12])
  assert.deepEqual(
    G.lands.map((_, t) => g.bag.filter((x) => x === t).length),
    [5, 5, 5, 5, 4],
  )
  const h = api({ op: 'create', hero: 3, n: 6 })
  const v = api({ op: 'join', code: h.code, hero: 0 }).view
  assert.equal(required(v).ps.filter((p) => p.bot).length, 4)
  assert.equal(new Set(required(v).ps.map((p) => p.h)).size, 6)
  assert.equal(required(v).bag, 24)
  assert.throws(() => api({ op: 'create', hero: 1, n: 7 }))
  assert.throws(() => S.run(7, 0))
})
test('V18 • seuils et planches importées', () => {
  for (let t = 0; t < 5; t++)
    for (let k = 0; k < 10; k++) {
      const c = G.challenge(t, k)
      assert.equal(
        c.mode,
        [
          'SOLO',
          'LIBRE',
          'LIBRE',
          'LIBRE',
          'LIBRE',
          'LIBRE',
          'DUO',
          'LIBRE',
          'DUO',
          'DUO',
        ][k],
      )
      assert.equal(c.gold, [2, 2, 2, 2, 4, 4, 4, 6, 6, 8][k])
      assert.equal(c.solo, [11, 13, 13, 13, 15, 15, null, 17, null, null][k])
      assert.equal(c.duo, [null, 20, 20, 20, 23, 23, 23, 26, 26, 29][k])
      assert.ok(
        fs.existsSync(
          import.meta.dirname +
            '/..' +
            '/pages/cartes/v16/d' +
            (10 * t + k) +
            '.jpg',
        ),
      )
    }
  assert.deepEqual(
    [
      [0, 21],
      [21, 34],
      [34, 52],
    ].map(([a, b]) => G.copies.slice(a, b).reduce((x, y) => x + y)),
    [24, 16, 20],
  )
  for (let [type, rows] of [
    ['a', G.actions],
    ['e', G.items],
  ] as const)
    rows.forEach((_v, i) =>
      assert.ok(
        fs.statSync(
          import.meta.dirname +
            '/..' +
            '/pages/cartes/v16/' +
            type +
            i +
            '.jpg',
        ).size > 1000,
      ),
    )
})
test('V16 • les 24 équipements et les deux plafonds', () => {
  const g = setup(),
    p = g.ps[0]
  for (let x = 0; x < 20; x++) {
    p.eq = [x]
    const s = p.s.map((v, j) => G.equipped(p, j) - v)
    assert.equal(
      s.reduce((a, b) => a + b),
      x >= 16 || x % 4 === 3 ? 2 : 1,
    )
  }
  p.eq = [0, 3]
  p.s[0] = 7
  assert.equal(G.equipped(p, 0), 9)
  p.eq = [20, 21]
  p.gold = 4
  act(g, 'skip')
  assert.ok(has(g, 'train'))
  act(g, 'work')
  assert.equal(p.gold, 10)
  p.eq = [21, 22]
  g.phase = 'main'
  let top = g.piles[2].at(-1)
  act(g, 'peek', 2)
  assert.equal(g.piles[2].at(-1), top)
  assert.ok(!has(g, 'peek'))
  act(g, 'train', 1)
  assert.equal(p.gold, 7)
  p.eq = [23]
  g.phase = 'main'
  g.piles[0] = [4]
  toDice(g)
  g.dice = [[1, 1]]
  act(g, 'confirm')
  assert.equal(p.gold, 7)
  assert.equal(g.metrics.gro, 2)
})
test('V16 • les 21 attaques et les 13 défenses distinctes ont une fenêtre de jeu', () => {
  const defenses = new Set()
  for (let id of [...Array(21).keys(), 49]) {
    const g = setup(),
      [p, q] = g.ps
    p.hand = [id]
    p.r[1] = 1
    q.r[0] = 3
    q.eq = [1, 3]
    q.hand = [42]
    if ([17, 18].includes(id)) {
      assert.ok(!has(g, 'card'))
      g.phase = 'end'
      g.success = { partner: 1, pacts: [0, id === 18 ? 0 : 1], share: 6 }
    }
    if (id === 20) {
      g.phase = 'pact'
      g.c = G.challenge(0, 1)
      g.team = [0, 1]
      g.pos = 0
      act(g, 'grudge')
      act(g, 'pact', 1)
    } else act(g, 'card')
    if (g.phase === 'exchange') act(g, 'exchange')
    if (g.phase === 'itemTarget') act(g, 'targetItem', 0)
    assert.equal(g.phase, 'defend')
    for (let d = 21; d <= 33; d++) {
      const copy = structuredClone(g)
      copy.ps[1].hand = [d]
      if (has(copy, 'block')) {
        defenses.add(d)
        act(copy, 'block')
        assert.equal(copy.ps[1].hand.length, 0)
      }
    }
    act(g, 'accept')
    while (['damage', 'defend', 'install', 'mirror'].includes(g.phase))
      act(
        g,
        {
          damage: id === 11 ? 'remove' : 'drop',
          defend: 'accept',
          install: 'install',
          mirror: 'mirror',
        }[g.phase],
      )
    assert.ok(g.played)
    assert.equal(q.r[0] >= 2, true)
    assert.equal(g.resolving, null)
  }
  assert.equal(defenses.size, 13)
  assert.ok(G.defends(30, 16) && G.defends(31, 16) && G.defends(31, 49))
  assert.ok(!G.defends(32, 5) && !G.defends(33, 49))
})
test('V16 • impôt, bouclier, renvoi et protection du secret', () => {
  let g = setup()
  let [p, q, r] = g.ps
  p.gold = q.gold = r.gold = 5
  p.hand = [5]
  q.hand = [24]
  r.hand = [33]
  act(g, 'card')
  act(g, 'block')
  assert.equal(G.actor(g), 2)
  act(g, 'block')
  assert.deepEqual(
    g.ps.map((x) => x.gold),
    [3, 5, 5],
  )
  g = setup()
  g.ps[0].hand = [3]
  g.ps[1].hand = [32]
  g.ps[0].gold = 3
  const before = g.ps[0].gold
  act(g, 'card')
  act(g, 'block')
  assert.equal(g.ps[0].gold, before - 3)
  g = setup()
  g.ps[0].hand = [16]
  g.ps[1].hand = [31, 43]
  act(g, 'card')
  act(g, 'block')
  assert.equal(g.phase, 'buy')
  assert.equal(g.ps[0].info, '')
  assert.deepEqual(g.ps[1].hand, [43])
})
test('V16 • le boulet dure deux défis, la vipère annule une invitation forcée', () => {
  const g = setup()
  g.ps[0].hand = [10]
  act(g, 'card')
  act(g, 'accept')
  assert.equal(required(g.ps[1].sabotage).left, 2)
  g.turn = 1
  g.played = false
  g.playedCard = null
  for (let k = 1; k >= 0; k--) {
    g.phase = 'main'
    g.piles[0] = [0]
    toDice(g)
    assert.equal(g.bonus[0], -1)
    act(g, 'confirm')
    assert.equal(g.ps[1].sabotage?.left || 0, k)
  }
  g.ps[1].sabotage = { id: 19, left: 1 }
  g.phase = 'main'
  g.piles[0] = [9]
  act(g, 'challenge', 0)
  assert.ok(!has(g, 'invite'))
  act(g, 'refusal')
  assert.equal(g.ps[1].sabotage, null)
})
test('V16 • la rouille suit l’objet puis expire au tour du propriétaire initial', () => {
  const g = setup(),
    [p, q, r] = g.ps
  p.hand = [12]
  q.eq = [3]
  act(g, 'card')
  act(g, 'targetItem')
  act(g, 'accept')
  assert.equal(G.equipped(q, 0), q.s[0])
  act(g, 'skip')
  act(g, 'work')
  act(g, 'finish')
  act(g, 'offer', 2)
  G.step(
    g,
    1,
    G.choices(g, 1).findIndex(
      (o) => typeof o.x === 'object' && o.x.type === 'eq',
    ),
  )
  act(g, 'ask')
  act(g, 'agree')
  assert.deepEqual(r.pending, [3])
  assert.equal(g.rust[3], 1)
  act(g, 'skip')
  act(g, 'work')
  act(g, 'finish')
  act(g, 'install')
  assert.equal(G.equipped(r, 0), r.s[0] + 2)
})
test('V16 • Ploom cumule le passif et les Bonus dans les deux ordres', () => {
  for (const card of [39, 40, 41])
    for (const first of [true, false]) {
      const g = challengeTurn(1, 0, [card])
      toDice(g)
      if (first) act(g, 'reroll', 0)
      const d = required(g.dice)[0][0]
      act(g, 'card')
      assert.equal(required(g.move).die, card === 40 ? undefined : 0)
      if (card === 41) assert.ok(required(g.dice)[0][0] >= d)
      if (!first) {
        act(g, 'reroll', 1)
        assert.equal(required(g.move).die, 1)
      }
      assert.ok(!has(g, 'card') && !has(g, 'reroll'))
    }
})
test('V16 • 18 modèles de Bonus, grimoire et achat réduit', () => {
  for (let id = 34; id <= 51; id++) {
    const g = challengeTurn(4, 0, [id])
    const p = g.ps[0]
    if (id <= 41) {
      toDice(g)
      if (id >= 35 && id <= 38) required(g.c).stat = id - 35
    }
    if (id === 46 || id === 51) p.gold = 5
    if (id === 44) g.success = { pacts: [1, 1], partner: 1, share: 0 }
    act(g, 'card')
    if (id === 47) {
      assert.ok(!g.selection.includes(47))
      act(g, 'select')
      act(g, 'select')
      assert.equal(p.hand.length, 2)
    }
    if (id === 49) act(g, 'accept')
    if (id === 50) act(g, 'increase', 0)
    if (id === 51) {
      const before = p.gold
      act(g, 'blind')
      assert.equal(p.gold, before - 3)
    }
    assert.equal(g.playedCard, id)
    assert.ok(g.deckOut.includes(id))
  }
})
test('V16 • Samaël ne compte chaque type de paire qu’une fois et s’arrête à trois', () => {
  const g = challengeTurn(5, 0, []),
    p = g.ps[0]
  for (const t of [0, 0, 1, 2, 3]) {
    p.r[t] = 1
    g.bag.push(t)
    g.phase = 'buy'
    p.gold = 10
    const count = p.completed.length
    act(g, 'bag')
    if (count !== p.completed.length) act(g, 'increase', 0)
    else assert.equal(g.phase, 'main')
  }
  assert.deepEqual(p.completed, [0, 1, 2])
  assert.equal(p.s[0], 6)
})
test('V16 • recyclage payant une seule fois et sans consommer le quota', () => {
  const g = challengeTurn(3, 0, [42, 43])
  g.ps[0].gold = 2
  const p = g.ps[0],
    gold = p.gold
  act(g, 'recycle', 0)
  assert.equal(p.gold, gold - 2)
  assert.equal(p.hand.length, 3)
  assert.equal(g.metrics.recycled, 2)
  assert.ok(!has(g, 'recycle') && has(g, 'card'))
  act(g, 'card', 0)
  assert.equal(g.phase, 'buy')
})
test('Les événements gardent les pioches et les pactes secrets', () => {
  const g = setup()
  act(g, 'skip')
  const quick = G.delay(g)
  act(g, 'draw')
  act(g, 'select')
  assert.deepEqual(G.view(g, 1).move, {
    actor: 0,
    kind: 'select',
    text: 'conserve une carte',
  })
  const a = duo(),
    b = duo()
  act(a, 'pact', 0)
  act(b, 'pact', 1)
  assert.deepEqual(G.view(a, 1).move, G.view(b, 1).move)
  assert.ok(G.delay(a) > quick)
  act(a, 'pact', 1)
  assert.match(required(G.view(a, 1).move?.detail), /Fidélité.*Trahison/)
})
test('Le robot prépare son offre en quatre décisions observables', () => {
  const g = G.create([1, 0, 3], 1, 100)
  g.turn = 1
  g.phase = 'end'
  g.ps[1].hand = []
  g.ps[1].r = [1, 3, 0, 0, 0]
  g.ps[0].r[0] = 1
  for (const kind of ['offer', 'give', 'claim', 'ask']) {
    const rev = g.rev
    G.bot(g)
    assert.equal(g.rev, rev + 1)
    const m = G.view(g, 0).move
    assert.equal(required(m).kind, kind)
    assert.equal(required(m).card, undefined)
    assert.equal(required(m).territory, undefined)
  }
  assert.equal(g.phase, 'trade')
  assert.match(G.view(g, 0).prompt, /Fiole.*Rubis/)
})
function failChallenge(
  pen: number,
  configure: (p: G.GameState['ps'][number]) => void,
  h = 2,
) {
  const g = challengeTurn(h, 0, [])
  configure(g.ps[0])
  toDice(g)
  required(g.c).pen = pen
  g.dice = [[1, 1]]
  act(g, 'confirm')
  return g
}
test('V17 • or partiel puis choix permanent, sans toucher aux bonus', () => {
  const g = failChallenge(3, (p) => {
    p.gold = 1
    p.s = [1, 4, 4, 3]
    p.eq = [3]
  })
  assert.equal(g.ps[0].gold, 0)
  assert.deepEqual(
    G.choices(g, 0).map((o) => o.x),
    [1, 2, 3],
  )
  assert.deepEqual(G.view(g, 1).options, [])
  act(g, 'reduce', 2)
  assert.equal(g.metrics.statLoss, 1)
  assert.equal(g.phase, 'end')
  assert.deepEqual(g.ps[0].s, [1, 4, 3, 3])
})
test('V17 • les réductions précèdent la compensation et les attaques restent exclues', () => {
  const g = failChallenge(
    3,
    (p) => {
      p.eq = [23]
      p.gold = 0
    },
    0,
  )
  assert.equal(g.phase, 'end')
  assert.equal(g.metrics.statLoss, 0)
  const a = challengeTurn(1, 0, [3])
  a.ps[1].gold = 1
  act(a, 'card', 0)
  act(a, 'accept')
  assert.equal(a.ps[1].gold, 0)
  assert.equal(a.metrics.statLoss, 0)
})
test('V17 • cumul de manques, plancher, paires protégées et paiement partiel', () => {
  const both = failChallenge(9, () => {})
  assert.equal(both.queue.length, 1)
  act(both, 'reduce')
  assert.equal(both.phase, 'end')
  assert.equal(failChallenge(7, (p) => p.s.fill(1)).phase, 'end')
  const pair = failChallenge(10, (p) => {
    p.r[3] = 2
  })
  assert.ok(has(pair, 'reduce'))
  assert.equal(pair.ps[0].r[3], 2)
  const partial = failChallenge(6, (p) => (p.hand = [0]))
  assert.ok(has(partial, 'drop'))
  act(partial, 'drop')
  assert.ok(has(partial, 'reduce'))
  assert.equal(partial.ps[0].hand.length, 0)
})
test('V17 • la sanction est individuelle même en alliance', () => {
  const g = setup()
  g.piles[0] = [9]
  g.ps[0].gold = 0
  g.ps[1].gold = 1
  act(g, 'skip')
  act(g, 'challenge', 0)
  act(g, 'invite', 1)
  act(g, 'yes')
  act(g, 'roll')
  g.dice = [
    [1, 1],
    [1, 1],
  ]
  required(g.c).pen = 8
  act(g, 'confirm')
  act(g, 'confirm')
  assert.equal(G.actor(g), 0)
  act(g, 'reduce')
  assert.equal(G.actor(g), 1)
  act(g, 'reduce')
  assert.equal(g.metrics.statLoss, 2)
  assert.equal(g.phase, 'end')
})
test('IA • probabilités strictes et bonus conservé si le seuil est inaccessible', () => {
  assert.equal(chance(12, 0), 0)
  assert.equal(chance(11, 0), 1 / 36)
  assert.equal(chance(23, 0, true), 1 / 1296)
  const g = challengeTurn(0, 0, [34, 39])
  toDice(g)
  g.dice = [[1, 1]]
  required(g.c).solo = 16
  G.bot(g)
  assert.deepEqual(g.ps[0].hand, [34, 39])
  assert.equal(g.ps[0].used, false)
})
test('IA • le robot améliore son équipement et conserve les objets utiles', () => {
  const g = challengeTurn(0, 0, [])
  g.market = [3, 12]
  g.ps[0].gold = 7
  G.bot(g)
  assert.equal(g.item, 3)
  g.ps[0].eq = [3, 7]
  g.item = 20
  G.bot(g)
  assert.deepEqual(g.ps[0].eq, [3, 7])
})
test('IA • les choix cachés ne modifient pas la confiance avant révélation', () => {
  const g = duo()
  act(g, 'pact', 1, 1)
  assert.equal(G.view(g, 0).ps[1].betrayed, 0)
  act(g, 'pact', 0, 0)
  assert.equal(G.view(g, 0).ps[1].betrayed, 1)
  assert.equal(G.view(g, 1).ps[0].loyal, 1)
})
test('IA • la boussole ne révèle rien aux autres sièges', () => {
  const g = challengeTurn(1, 0, [])
  g.ps[0].eq = [22]
  act(g, 'peek', 2)
  assert.ok(required(G.view(g, 0).ps[0].foreseen)[2])
  assert.equal(G.view(g, 1).ps[0].foreseen, undefined)
  act(g, 'skip')
  act(g, 'challenge', 2)
  assert.equal(required(G.view(g, 0).ps[0].foreseen)[2], undefined)
})
test('Laboratoire • règles isolées et filtrage sans décaler le premier joueur', () => {
  const v = standard()
  v.excluded = ['a3', 'e2', 'd0']
  v.start[0][1] = 7
  v.training = 2
  v.tiers[1] = { solo: 5, duo: 8, gold: 14 }
  v.sanctions[1] = 7
  const a = G.create([0, 1, 2], 1, 100),
    b = G.create([0, 1, 2], 1, 100, {}, [], v)
  assert.equal(a.first, b.first)
  assert.equal(a.ps[0].s[1], 1)
  assert.equal(b.ps[0].s[1], 7)
  assert.ok(![...b.deck, ...b.ps.flatMap((p) => p.hand)].includes(3))
  assert.ok(![...b.shop, ...b.market].includes(2))
  assert.ok(!b.piles[0].includes(0))
  b.turn = 0
  b.piles[0] = [1]
  act(b, 'skip')
  act(b, 'challenge', 0)
  assert.deepEqual(
    [
      required(b.c).solo,
      required(b.c).duo,
      required(b.c).gold,
      required(b.c).pen,
    ],
    [5, 8, 14, 7],
  )
  const c = G.create([0, 1, 2], 1, 100, {}, [], v)
  c.ps[c.turn].gold = 2
  act(c, 'skip')
  const gold = c.ps[c.turn].gold
  act(c, 'train')
  assert.equal(c.ps[c.turn].gold, gold - 2)
  v.tiers[1].gold = 3
  assert.ok(problem(v, 3))
})
test('Laboratoire • variantes identiques, télémétrie et sièges', () => {
  const c = benchConfig(4)
  const r = S.blank({
    ...c,
    variant: standard(),
    compare: { prices: c.prices, variant: standard() },
  })
  for (let i = 0; i < 30; i++) S.next(r)
  assert.deepEqual(required(r.reference).usage, r.usage)
  assert.equal(required(r.reference).rounds, r.rounds)
  assert.ok(r.firstWins > 0 && r.firstWins < r.done)
  assert.ok(r.usage.some(([a, u]) => a >= u && u > 0))
  assert.match(S.csv(r), /Référence A/)
})
test('Spectateur réseau • aucun secret, aucune commande ni progression du serveur', () => {
  const host = api({ op: 'create', hero: 3, n: 4 }, 1000)
  const code = host.code
  const guest = api({ op: 'join', code, hero: 0 }, 1000)
  const watch = api({ op: 'watch', code }, 5500)
  assert.equal(watch.key, undefined)
  assert.equal(required(watch.view).rev, required(guest.view).rev)
  assert.equal(required(watch.view).me, -1)
  assert.equal(required(watch.view).seed, null)
  assert.deepEqual(required(watch.view).options, [])
  for (const p of required(watch.view).ps)
    for (const k of ['hand', 'r', 'info', 'foreseen']) assert.ok(!(k in p))
  assert.throws(() => api({ op: 'move', code, index: 0, rev: 0 }, 5500))
})
test('Relecture • pacte simultané, chronologie indépendante et publique', () => {
  const g = duo()
  act(g, 'pact', 0, 1)
  const last = G.view(g, -1).timeline?.at(-1)
  assert.ok(last?.move)
  assert.equal(last.move.pacts, undefined)
  act(g, 'pact', 1, 0)
  const frames = G.view(g, -1).timeline
  assert.ok(frames)
  const end = frames.at(-1)
  assert.ok(end?.move?.pacts)
  assert.equal(last.move.pacts, undefined)
  assert.equal(end.move.pacts.length, 2)
  assert.deepEqual(
    end.move.pacts.map((x) => x.betrayed),
    [true, false],
  )
  assert.equal(frames[0].party[0].count, 0)
  assert.equal(end.party[0].count, 2)
  assert.doesNotMatch(
    JSON.stringify(frames),
    /"(hand|r|seed|options|claim|info|foreseen|key)":/,
  )
})
test('Observation locale • robots autonomes et relecture intégrale', () => {
  const g = G.create([0, 1, 2], 0, 123)
  G.observe(g)
  for (let i = 0; i < 5000 && g.phase !== 'won'; i++) G.bot(g)
  const v = G.view(g, -1)
  assert.equal(v.phase, 'won')
  assert.equal(required(v.timeline).length, v.rev + 1)
  assert.equal(required(required(v.timeline).at(-1)).winner, v.winner)
})
test('V18 • deux pièces sans revenu, de trois à six places', () => {
  for (let n = 3; n <= 6; n++)
    for (const humans of [0, 1, 2])
      for (let offset = 0; offset < 6; offset++) {
        const ids = Array.from({ length: n }, (_, i) => (i + offset) % 6)
        const g = G.create(ids, humans, 123)
        if (humans)
          assert.deepEqual(
            required(g.timeline)[0].party.map((p) => p.gold),
            Array(n).fill(2),
          )
        for (const p of g.ps) {
          assert.equal(p.gold, 2)
          assert.equal(p.hand.length, 2)
        }
      }
})
test('V18 • 50 défis, égalité, réussite stricte et partage dans tous les modes autorisés', () => {
  for (let t = 0; t < 5; t++)
    for (let k = 0; k < 10; k++) {
      const c = G.challenge(t, k)
      for (const duo of [false, true]) {
        const threshold = duo ? c.duo : c.solo
        if (threshold == null) continue
        for (const surplus of [0, 1]) {
          const g = setup()
          g.piles[t] = [k]
          act(g, 'skip')
          act(g, 'challenge', t)
          if (duo) {
            act(g, 'invite', 1)
            act(g, 'yes')
          } else act(g, 'solo')
          act(g, 'roll')
          // Valeurs de dés réalisables pour atteindre précisément le seuil ou le dépasser de 1.
          const n = duo ? 2 : 1
          const stat = Math.max(1, Math.ceil((threshold + 1) / n) - 12)
          let rest: number = threshold + surplus - n * stat - 2 * n
          g.dice = g.team.map((i) => {
            g.ps[i].s[c.stat] = stat
            return [0, 1].map(() => {
              const add = Math.min(5, rest)
              rest -= add
              return 1 + add
            })
          })
          assert.equal(rest, 0)
          assert.equal(G.view(g, 0).total, threshold + surplus)
          act(g, 'confirm')
          if (duo) act(g, 'confirm')
          if (!surplus) {
            assert.equal(g.success, null)
            assert.equal(g.stock[t], 6)
            continue
          }
          if (duo) {
            act(g, 'pact', 0, 0)
            act(g, 'pact', 0, 1)
          }
          assert.equal(g.stock[t], 4)
          for (const p of g.ps.slice(0, n)) {
            assert.equal(p.gold, 2 + c.gold / n)
            assert.equal(p.r[t], 2 / n)
          }
        }
      }
    }
})
test('V18 • économie, absence de revenu et cumuls de Torgal', () => {
  for (const h of [0, 4])
    for (const miner of [false, true]) {
      const g = challengeTurn(h, 0, []),
        p = g.ps[0]
      assert.deepEqual(g.prices, { market: 7, blind: 6, bag: 8 })
      assert.ok(!has(g, 'buy') && !has(g, 'blind') && !has(g, 'bag'))
      if (miner) p.eq = [20]
      if (h === 4) {
        act(g, 'treasure')
        assert.equal(p.gold, 10)
        assert.ok(!has(g, 'treasure'))
      }
      const before = p.gold
      act(g, 'skip')
      act(g, 'work')
      assert.equal(p.gold, before + 5 + Number(h === 4) + Number(miner))
      const next = g.ps[1].gold
      act(g, 'finish')
      assert.equal(g.ps[1].gold, next)
    }
  for (const [kind, cost] of [
    ['buy', 7],
    ['blind', 6],
    ['bag', 8],
  ] as const) {
    const g = setup()
    g.ps[0].gold = cost
    act(g, kind)
    assert.equal(g.ps[0].gold, 0)
  }
  for (const kind of ['buy', 'blind']) {
    const g = challengeTurn(0, 0, [51])
    g.ps[0].gold = 4
    act(g, 'card')
    assert.deepEqual(G.view(g, 0).prices, { market: 4, blind: 3, bag: 8 })
    act(g, kind)
    assert.equal(g.ps[0].gold, kind === 'buy' ? 0 : 1)
  }
  const g = challengeTurn(0, 0, [46])
  g.ps[0].gold = 5
  act(g, 'card')
  assert.equal(g.ps[0].gold, 0)
  assert.equal(g.bag.length, 19)
})
test('V18 • Zikk protège les paires et ne divulgue pas les moitiés échangées', () => {
  const g = challengeTurn(2, 0, [])
  const [z, q] = g.ps
  q.r = [2, 3, 1, 0, 0]
  assert.ok(!has(g, 'inspect'))
  z.r = [3, 0, 0, 1, 2]
  q.hand = [21, 22, 23]
  act(g, 'inspect', 1)
  assert.equal(G.view(g, 1).options.length, 0)
  assert.equal(G.view(g, 2).ps[1].r, undefined)
  const options = G.choices(g, 0)
  assert.deepEqual(
    options.map((o) => [o.x, o.y]),
    [
      [1, 0],
      [1, 3],
      [2, 0],
      [2, 3],
    ],
  )
  G.step(g, 0, 1)
  assert.deepEqual(z.r, [3, 1, 0, 0, 2])
  assert.deepEqual(q.r, [2, 2, 1, 1, 0])
  assert.equal(g.phase, 'buy')
  assert.ok(z.used && !has(g, 'inspect'))
  assert.doesNotMatch(JSON.stringify(G.view(g, 2).move), /Fiole|Œil/)
  assert.equal(g.played, false)
})
test('Robots réservés en réseau et invitation après conflit', () => {
  for (const n of [3, 4, 5]) {
    const bots = [5, 3, 4].slice(0, n - 2)
    const { code } = api({ op: 'create', n, hero: 0, bots })
    assert.throws(() => api({ op: 'join', code, hero: 5 }), /réservé/)
    const { view } = api({ op: 'join', code, hero: 1 })
    assert.deepEqual(
      required(view).ps.map((p) => p.h),
      [0, 1, ...bots],
    )
  }
  for (const bots of [[0], [1, 1], [6], [-1], [1, 2, 3], ['1'], null])
    assert.throws(() => api({ op: 'create', hero: 0, n: 4, bots }), /invalide/)
})
test('Salon complet à six humains, confirmation, remplacement et retour', () => {
  const now = 1000
  const host = api({ op: 'create', hero: 0, n: 6, humans: 6 }, now)
  const { code } = host
  const seats = [
    host,
    ...[1, 2, 3, 4, 5].map((hero) => api({ op: 'join', code, hero }, now)),
  ]
  function send(i: number, op: string, t = now, extra = {}) {
    return api({ op, key: seats[i].key, code, ...extra }, t)
  }
  assert.equal(new Set(seats.map((s) => s.key)).size, 6)
  assert.throws(() => api({ op: 'join', code, hero: 2 }, now))
  for (let i = 0; i < 5; i++) assert.equal(send(i, 'ready').waiting, true)
  assert.equal(required(send(5, 'poll').ready)[5], false)
  const v = send(5, 'ready').view
  assert.equal(required(v).ps.filter((p) => p.bot).length, 0)
  for (let i = 0; i < 6; i++) {
    const snapshot = send(i, 'poll')
    assert.deepEqual(
      required(snapshot.view)
        .ps.filter((p) => p.hand)
        .map((p) => p.i),
      [i],
    )
    assert.equal(required(snapshot.view).me, i)
    assert.ok(
      !JSON.stringify(snapshot).includes(required(seats[(i + 1) % 6].key)),
    )
  }
  assert.throws(() => send(0, 'replace', now, { index: 1 }))
  const away = required(v).actor,
    leader = away === 0 ? 1 : 0
  for (let i = 0; i < 6; i++) if (i !== away) send(i, 'poll', 18000)
  assert.deepEqual(send(leader, 'poll', 18000).absent, [away])
  assert.throws(() => send(leader, 'move', 18000, { rev: 0, index: 0 }))
  const replacement = send(leader, 'replace', 18000, { index: away })
  assert.equal(replacement.offline, false)
  assert.ok(replacement.view.ps[away].bot)
  assert.equal(required(send(leader, 'poll', 21000).view).rev, 1)
  const restored = send(away, 'poll', 21100).view
  assert.equal(required(restored).ps[away].bot, false)
  assert.ok(required(restored).ps[away].hand)
  assert.ok(
    !required(api({ op: 'watch', code }, 21100).view).ps.some((p) => p.hand),
  )
})
test('Salon mixte, libération de place et validation des réglages', () => {
  const opts = { op: 'create', hero: 0, n: 5, humans: 3, bots: [5, 4] }
  for (const humans of [0, -1, 2.1, 4, 6])
    assert.throws(() => api({ ...opts, humans }))
  for (const profiles of [null, [1], Array(6).fill(21)])
    assert.throws(() => api({ ...opts, profiles }))
  const host = api(opts),
    { code } = host
  const second = api({ op: 'join', code, hero: 1 })
  const third = api({ op: 'join', code, hero: 2 })
  assert.ok(api({ op: 'leave', code, key: second.key }).left)
  assert.throws(() => api({ op: 'poll', code, key: second.key }))
  const last = api({ op: 'join', code, hero: 3 })
  for (const { key } of [host, third, last]) api({ op: 'ready', key, code })
  const v = api({ op: 'poll', code, key: third.key }).view
  assert.equal(required(v).me, 1)
  assert.deepEqual(
    required(v).ps.map((p) => p.h),
    [0, 2, 3, 5, 4],
  )
  assert.deepEqual(
    required(v)
      .ps.filter((p) => p.bot)
      .map((p) => p.h),
    [5, 4],
  )
})
test('Seul le robot lésé se souvient du mensonge', () => {
  const g = G.create([0, 1, 2], 1, 21)
  g.turn = 0
  g.profiles = [1, 1, 1, 1, 1, 1]
  g.ps[0].r[0] = 3
  act(g, 'offer', 1)
  G.step(
    g,
    0,
    G.choices(g, 0).findIndex(
      (o) => typeof o.x === 'object' && o.x.type === 'half',
    ),
  )
  act(g, 'claim', 2)
  act(g, 'ask')
  act(g, 'agree')
  assert.equal(G.view(g, 1).ps[0].grievance, 2)
  assert.equal(G.view(g, 2).ps[0].grievance, 0)
  for (const i of [0, -1])
    assert.doesNotMatch(JSON.stringify(G.view(g, i)), /grievance|memory":\[/)
})
test('Partie complète et reproductible avec six sessions humaines indépendantes', () => {
  const room = createRoom({ n: 6, hero: 0, humans: 6 }, 1000, 'seat0')
  let next = 1
  const random = { token: () => 'seat' + next++, pick: () => 234 }
  const send = (
    i: number,
    op: import('../engine/table.mts').Command['op'],
    extra = {},
  ) =>
    updateRoom(
      room,
      command({ key: 'seat' + i, code: '12345678', ...extra }, op),
      1000,
      random,
    )
  for (let i = 1; i < 6; i++) send(i, 'join', { hero: i })
  for (let i = 0; i < 6; i++) send(i, 'ready')
  // Generate a legal move on an independent copy. The actual table advances only via authenticated move.
  assert.ok(room.g)
  let offered: number | undefined
  for (let j = 0; j < 8000 && room.g.phase !== 'won'; j++) {
    const i = G.actor(room.g),
      v = send(i, 'poll').view
    assert.ok(required(v).options.length)
    const copy = { ...room.g, offered }

    let index
    const decide = createBot({
      ...G,
      rand: (_g, n) => (j * 7) % n,
      step: (_, who, k) => {
        assert.equal(who, i)
        index = k
      },
    })
    decide(copy)
    offered = copy.offered
    send(i, 'move', { index, rev: required(v).rev })
  }
  assert.equal(room.g.phase, 'won')
  const winners = new Set(
    room.keys.map((_, i) => required(send(i, 'poll').view).winner),
  )
  assert.equal(winners.size, 1)
  check(room.g)
})
test('Salon avant départ • libérer un invité déconnecté exige le siège hôte', () => {
  const { key, code } = api({ op: 'create', hero: 0, n: 3, humans: 3 }, 1000)
  const guest = api({ op: 'join', hero: 1, code }, 1000)
  const release = { op: 'release', key, code, index: 1 }
  assert.throws(() => api(release, 14000))
  assert.throws(() => api({ ...release, key: guest.key }, 18000))
  assert.deepEqual(api(release, 35000).seats, [0])
  assert.throws(() => api({ op: 'poll', code, key: guest.key }, 35000))
})
test('Rancune éternelle • active avant révélation seulement, protégée dans les deux ordres', () => {
  for (const first of [true, false])
    for (const betray of [0, 1]) {
      const g = duo()
      g.ps[0].hand = [20, 42]
      g.ps[1].hand = [20, 24]
      assert.equal(
        G.choices(g, 1).some((o) => o.kind === 'grudge'),
        false,
      )
      const gold = g.ps[1].gold
      if (!first) act(g, 'pact', betray, 1)
      act(g, 'grudge', 0, 0)
      if (first) {
        assert.equal(g.phase, 'pact')
        assert.match(G.view(g, 0).prompt, /scellées/)
        assert.equal(G.choices(g, 0).length, 0)
        for (const i of [1, 2, -1]) {
          const v = G.view(g, i)
          assert.equal(v.ps[0].size, 2)
          assert.equal(v.played, false)
          assert.equal(required(v.move).kind, 'pact')
          assert.equal(required(v.move).card, undefined)
          assert.equal(required(v.move).pacts, undefined)
          assert.doesNotMatch(JSON.stringify(v), /grudge|rancune/i)
        }
        const restored: unknown = JSON.parse(JSON.stringify(g))
        assert.ok(gameState(restored))
        act(restored, 'pact', betray, 1)
        act(g, 'pact', betray, 1)
        assert.deepEqual(restored.ps, g.ps)
      }
      assert.equal(g.playedCard, 20)
      assert.equal(required(g.move).pactCard, 20)
      assert.deepEqual(g.ps[0].hand, [42])
      assert.equal(required(required(g.move).pacts).length, 2)
      assert.equal(g.ps[1].gold, gold + (betray ? 4 : 2))
      if (betray) {
        assert.equal(g.phase, 'defend')
        assert.equal(G.actor(g), 1)
        const blocked = structuredClone(g)
        act(blocked, 'block')
        assert.equal(blocked.ps[1].gold, gold + 4)
        act(g, 'accept')
        assert.equal(g.ps[1].gold, gold + 1)
      } else assert.match(g.log[0], /sans effet/)
      assert.equal(g.phase, 'end')
      assert.equal(g.deckOut.filter((id) => id === 20).length, 1)
      assert.ok(!has(g, 'card'))
    }
  const g = duo()
  g.ps[0].hand = [20]
  g.played = true
  assert.ok(!has(g, 'grudge'))
  g.played = false
  act(g, 'pact', 0)
  act(g, 'pact', 1)
  assert.ok(!has(g, 'card'))
  assert.deepEqual(g.ps[0].hand, [20])
})
test('50 défis × 24 équipements • cumul avec les bonus de statistique et plafond', () => {
  for (let t = 0; t < 5; t++)
    for (let k = 0; k < 10; k++)
      for (let item = 0; item < 24; item++) {
        const g = setup()
        const c = G.challenge(t, k),
          p = g.ps[0],
          pair = k === 6 || k >= 8
        p.s.fill(7)
        p.eq = [item]
        p.hand = [35 + c.stat, 39]
        g.piles[t] = [k]
        act(g, 'skip')
        act(g, 'challenge', t)
        if (pair) {
          act(g, 'invite', 1)
          act(g, 'yes')
        } else act(g, 'solo')
        act(g, 'roll')
        act(g, 'card', 0)
        assert.equal(g.bonus[0], 3)
        assert.equal(has(g, 'card'), false)
        const dice = required(g.dice)
          .flat()
          .reduce((a, b) => required(a) + required(b), 0)
        const expected =
          G.equipped(p, c.stat) +
          (pair ? g.ps[1].s[c.stat] : 0) +
          required(dice) +
          3
        assert.ok(G.equipped(p, c.stat) <= 9)
        assert.equal(G.view(g, 0).total, expected)
        const threshold = pair ? c.duo : c.solo
        act(g, 'confirm')
        if (pair) act(g, 'confirm')
        assert.equal(
          g.phase === 'pact' || !!g.success,
          expected > required(threshold),
        )
      }
})
test('Six places • coupure de 5 heures, récupération après redémarrage, expiration à 12 heures', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'brumelong-'))
  const now = 100000,
    hour = 3600000
  try {
    restore(dir, now)
    const host = api({ op: 'create', hero: 0, n: 6, humans: 6 }, now)
    const { code } = host
    const players = [
      host,
      ...[1, 2, 3, 4, 5].map((hero) => api({ op: 'join', hero, code }, now)),
    ]
    const request = (i: number, op: string, at: number) =>
      api({ op, code, key: players[i].key }, at)
    for (let i = 0; i < 6; i++) request(i, 'ready', now)
    const before = players.map((_, i) => request(i, 'poll', now).view)
    restore(dir, now + 5 * hour)
    for (let i = 0; i < 6; i++) {
      const after = request(i, 'poll', now + 5 * hour)
      assert.equal(after.offline, i !== 5)
      assert.equal(after.view.rev, required(before[i]).rev)
      assert.deepEqual(after.view.ps[i].hand, required(before[i]).ps[i].hand)
    }
    restore(dir, now + 18 * hour)
    assert.throws(() => request(0, 'poll', now + 18 * hour), /introuvable/)
  } finally {
    restore(null)
    fs.rmSync(dir, { recursive: true })
  }
})
test('Pactes simultanés • la Rancune ne fuit pas et une commande périmée ne choisit pas le pacte', () => {
  for (const first of [0, 1]) {
    const g = duo()
    g.ps[0].hand = [20]
    g.ps[1].hand = [24]
    const room = {
      g,
      n: 3,
      humans: 2,
      keys: ['a', 'b'],
      seen: [200, 200],
      last: 200,
      next: 500,
      ids: [0, 1, 2],
    }
    const rev = g.rev
    const cmds = room.keys.map((key, i) =>
      command(
        {
          key,
          op: 'move',
          code: 'ABCD',
          rev,
          index: G.choices(g, i).findIndex((o) =>
            i === 0 ? o.kind === 'grudge' : o.kind === 'pact' && o.x === 1,
          ),
        },
        'move',
      ),
    )
    const random = { token: () => '', pick: () => 0 }
    assert.throws(
      () => updateRoom(room, { ...cmds[0], rev: rev - 1 }, 210, random),
      /évolué/,
    )
    updateRoom(room, cmds[first], 211, random)
    const observer = updateRoom(room, command({}, 'watch'), 212, random)
    assert.doesNotMatch(JSON.stringify(observer), /grudge|rancune/i)
    assert.throws(() => updateRoom(room, cmds[first], 213, random))
    updateRoom(room, cmds[1 - first], 214, random)
    assert.equal(g.phase, 'defend')
    assert.ok(has(g, 'block'))
  }
})
test('Le serveur local refuse les traversées et les chemins internes', async () => {
  for (const url of [
    '/../LICENSE.txt',
    '/cartes/../server/local.mts',
    '/pages/index.html',
    '/%2e%2e/package.json',
  ]) {
    let status = 0
    await handler(
      { method: 'GET', url },
      {
        writeHead(n) {
          status = n
        },
        end() {},
      },
    )
    assert.equal(status, 404, url)
  }
  assert.throws(() => api({ op: 'create', hero: '0', n: 3 }))
  assert.throws(() => api({ op: 'create', hero: 0, n: 3, bots: [{}] }))
})
test('Les gardes reconnaissent les sauvegardes V18 et refusent les structures corrompues', async () => {
  const { gameState, visibleBoard, replay, reportValue } =
    await import('../engine/validation.mts')
  const g = setup()
  assert.ok(gameState({ ...g, timeline: undefined, profiles: undefined }))
  assert.ok(!gameState({ ...g, ps: [null, null, null] }))
  const v = G.view(g, 0)
  assert.ok(visibleBoard(v))
  assert.ok(!visibleBoard({ ...v, options: [{}] }))
  assert.ok(!replay([{ party: [], rev: 0 }]))
  assert.ok(reportValue(S.blank(benchConfig())))
  assert.ok(!reportValue({ config: {} }))
})
test('Depuis le dossier parent, le serveur reprend le salon de 0f09b47 et refuse les données corrompues', async () => {
  const root = process.cwd()
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'brume-legacy-'))
  try {
    const raw = fs.readFileSync('tests/legacy-room.json', 'utf8')
    const old: unknown = JSON.parse(raw)
    assert.ok(record(old))
    fs.writeFileSync(path.join(dir, '12345678.json'), raw)
    fs.writeFileSync(
      path.join(dir, 'ABCDEF12.json'),
      JSON.stringify({ ...old, bots: {} }),
    )
    const invalid = [[0], [2, 2], [2, 3]]
    for (const [i, bots] of invalid.entries())
      fs.writeFileSync(
        path.join(dir, '1111111' + i + '.json'),
        JSON.stringify({ ...old, bots }),
      )
    const code = '22222222'
    fs.writeFileSync(
      path.join(dir, code + '.json'),
      JSON.stringify({ ...old, bots: [2] }),
    )
    process.chdir(path.dirname(root))
    restore(dir, 1001)
    for (const i of invalid.keys())
      assert.throws(() =>
        api({ op: 'poll', code: '1111111' + i, key: 'legacy-seat' }, 1002),
      )
    const guest = api({ op: 'join', code, hero: 1 }, 1002)
    api({ op: 'ready', code, key: 'legacy-seat' }, 1003)
    const started = api({ op: 'ready', code, key: guest.key }, 1004)
    assert.equal(started.view?.ps[2].h, 2)
    restore(dir, 1005)
    assert.equal(
      api({ op: 'poll', code, key: 'legacy-seat' }, 1006).view?.ps[2].h,
      2,
    )
    assert.throws(() => api({ op: 'join', code: 'ABCDEF12', hero: 1 }, 1002))
    assert.ok(
      api({ op: 'poll', code: '12345678', key: 'legacy-seat' }, 1002).waiting,
    )
    assert.ok(api({ op: 'join', code: '12345678', hero: 1 }, 1003).waiting)
    for (const url of ['/', '/Regles.html', '/favicon.ico', '/dist/app.js']) {
      let status = 0
      await handler(
        { method: 'GET', url },
        {
          writeHead(n) {
            status = n
          },
          end() {},
        },
      )
      assert.equal(status, 200, url)
    }
  } finally {
    process.chdir(root)
    restore(null)
    fs.rmSync(dir, { recursive: true, force: true })
  }
})
