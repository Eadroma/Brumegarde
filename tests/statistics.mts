import assert from 'node:assert/strict'
import * as G from '../engine/rules.mts'
import { finalResult, totals } from '../src/statistics/results.mts'

const rows = []
for (let seed = 1; seed <= 20; seed++) {
  const g = G.create([0, 1, 2, 3], 0, seed)
  G.observe(g)
  while (g.phase !== 'won' && g.rev < 5000) G.bot(g)
  g.humans = 1
  g.metrics.elapsedSeconds = seed * 10
  const v = G.view(g, 0)
  const row = finalResult(v, 'Solo')
  assert.ok(row && g.winner !== undefined && g.encounters && v.timeline)
  assert.equal(row.winner, g.ps[g.winner].h)
  assert.deepEqual(row.main, g.metrics.mainActions)
  for (let id = 0; id < 50; id++) {
    const attempts: number[][] = g.encounters.filter(
      ([k, played]) => id === k && played,
    )
    assert.equal(row.attempts[id], attempts.length)
    assert.equal(row.successes[id], attempts.filter((a) => a[2]).length)
  }
  assert.deepEqual(finalResult(JSON.parse(JSON.stringify(v)), 'Solo'), row)
  assert.equal(finalResult({ ...v, me: -1 }, 'Solo'), undefined)
  assert.equal(
    finalResult({ ...v, phase: 'end', winner: undefined }, 'Solo'),
    undefined,
  )
  assert.equal(
    finalResult({ ...v, timeline: v.timeline.slice(-60) }, 'Réseau'),
    undefined,
  )
  rows.push(row)
}
assert.equal(totals([]).mean, null)
assert.equal(totals(rows).mean, 105)
assert.equal(
  totals(rows).wins.reduce((a, b) => a + b),
  20,
)
console.log('20 parties déterministes vérifiées')

// Les indices sont des sièges, pas des identifiants de héros.
import { replay } from '../engine/validation.mts'
import { completeReplay } from '../src/statistics/results.mts'
import { archive } from '../src/statistics/records.ts'
const game = G.create([5, 2, 4], 1, 21)
G.observe(game)
const view = G.view(game, 0)
const first = view.timeline?.[0]
assert.ok(first)
const move = { kind: 'invite', text: 'invite', actor: 2, target: 0 }
const end = { ...first, rev: 1, turn: 2, winner: 0, move }
const finished = {
  ...view,
  phase: 'won',
  rev: 1,
  winner: 0,
  started: 1,
  metrics: game.metrics,
  timeline: [first, end],
}
assert.ok(completeReplay(finished))
assert.ok(
  replay([
    { ...end, turn: 0, winner: 2, move: { ...move, actor: 0, target: 2 } },
  ]),
)
for (const bad of [3, -1, 1.5]) {
  for (const frame of [
    { ...end, turn: bad, move: undefined },
    { ...end, winner: bad },
    { ...end, move: { ...move, actor: bad } },
    { ...end, move: { ...move, target: bad } },
  ]) {
    const invalid: G.View = {
      ...finished,
      winner: frame.winner,
      timeline: [first, frame],
    }
    assert.equal(replay(invalid.timeline), false)
    assert.equal(completeReplay(invalid), false)
    assert.equal(archive(invalid), true)
  }
}
