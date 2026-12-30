import { strings, integers, record } from '../../engine/validation.mts'
import { completeReplay } from './results.mts'
import type { View } from '../../engine/rules.mts'
import { load, save } from '../session/storage.ts'

export function matchId(v: View) {
  return v.matchId ?? [v.started, ...v.ps.map((p) => p.h)].join('-')
}
export function summarize(v: View) {
  const frames = v.timeline ?? []
  let start = 0,
    longest = 0
  const points = frames
    .filter((f) => !f.rev || f.move?.kind === 'finish' || f.winner != null)
    .map((f) => {
      const time = f.seconds ?? start
      const duration = Math.max(0, time - start)
      start = time
      longest = Math.max(longest, duration)
      return [
        f.round,
        duration,
        ...f.party.flatMap((p) => [
          p.gold,
          p.s.reduce((a, b) => a + b, 0),
          p.count,
        ]),
      ]
    })
  const waits = frames
    .slice(1)
    .map((f, i) => ({
      round: f.round,
      h: f.party[f.move?.actor ?? f.turn].h,
      action: f.move?.text,
      seconds: (f.seconds ?? 0) - (frames[i].seconds ?? 0),
    }))
    .filter((w) => w.seconds >= 30)
    .sort((a, b) => b.seconds - a.seconds)
  return {
    id: matchId(v),
    frameCount: frames.length,
    date: v.started!,
    players: v.ps.map((p) => p.h),
    humans: v.humans ?? 1,
    winner: v.ps[v.winner!].h,
    rounds: v.round,
    seconds: v.metrics!.elapsedSeconds,
    turns: v.metrics!.turns,
    longest,
    points,
    waits: waits.slice(0, 5),
    cards: frames.flatMap((f) => {
      const card = f.move?.card ?? f.move?.pactCard
      return card == null ? [] : [card]
    }),
  }
}
export type RecordSummary = ReturnType<typeof summarize>
function summaryValue(x: unknown): x is RecordSummary {
  return (
    record(x) &&
    typeof x.id === 'string' &&
    integers(x.players) &&
    integers(x.cards) &&
    Array.isArray(x.waits) &&
    Array.isArray(x.points) &&
    x.points.every(integers)
  )
}
export function archive(v: View) {
  if (
    !completeReplay(v) ||
    !v.started ||
    v.me < 0 ||
    v.winner == null ||
    !v.metrics
  )
    return true
  const row = summarize(v)
  const index = load('records', strings) ?? []
  const known = index.includes(row.id)
  // Les anciennes fiches sans frameCount ont pu être créées avant pagination.
  if (
    known &&
    load('match-' + row.id, summaryValue)?.frameCount === row.frameCount
  )
    return true
  if (
    !save('match-' + row.id, row) ||
    (!known && !save('records', [row.id, ...index]))
  )
    return false
  window.dispatchEvent(new Event('brume-record'))
  return true
}
export function records() {
  return (load('records', strings) ?? [])
    .map((id) => load('match-' + id, summaryValue))
    .filter((r): r is RecordSummary => !!r)
}
