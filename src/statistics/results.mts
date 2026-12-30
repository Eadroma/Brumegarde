import { replay } from '../../engine/validation.mts'
import { actions, creatures, heroes } from '../../engine/catalog.mts'
import type { View } from '../../engine/rules.mts'

export type Mode = 'Solo' | 'Réseau'
export const mainLabels = ['Défier', 'Travailler', 'S’entraîner', 'Piocher']
const zeros = (n: number) => Array<number>(n).fill(0)
function counters() {
  return {
    main: zeros(4),
    cards: zeros(actions.length),
    attempts: zeros(creatures.flat().length),
    successes: zeros(creatures.flat().length),
  }
}

export function completeReplay(
  v: View,
): v is View & { timeline: NonNullable<View['timeline']> } {
  const { timeline, winner } = v
  return (
    v.phase === 'won' &&
    winner != null &&
    replay(timeline) &&
    timeline.length > 0 &&
    timeline.length === v.rev + 1 &&
    timeline.every((f, i) => f.rev === i && f.party.length === v.ps.length) &&
    timeline.at(-1)?.winner === winner
  )
}
export function finalResult(v: View, mode: Mode) {
  if (!completeReplay(v)) return
  const { started, metrics, winner, timeline } = v
  if (winner == null || v.me < 0 || !started || !metrics) return
  const seconds = metrics.elapsedSeconds
  if (!Number.isSafeInteger(seconds) || seconds < 0) return
  const counts = counters()
  counts.main = [...metrics.mainActions]
  let remaining = 0
  for (const [i, f] of timeline.entries()) {
    const move = f.move
    const card = move?.card ?? move?.pactCard
    if (card != null && actions[card]) counts.cards[card]++
    if (move?.kind === 'roll') remaining = f.dice?.length ?? 0
    // resolve() utilise le total juste avant la dernière validation.
    if (move?.kind !== 'confirm' || --remaining !== 0) continue
    const { result, challenge } = timeline[i - 1]
    if (!result || challenge == null || counts.attempts[challenge] == null)
      return
    counts.attempts[challenge]++
    if (result.total > result.threshold) counts.successes[challenge]++
  }
  if (remaining !== 0) return
  return {
    id: v.matchId ?? started,
    mode,
    started,
    seconds,
    winner: v.ps[winner].h,
    ...counts,
  }
}
export type Result = NonNullable<ReturnType<typeof finalResult>>
export function totals(rows: Result[]) {
  const counts = counters(),
    wins = zeros(heroes.length)
  let seconds = 0
  for (const row of rows) {
    seconds += row.seconds
    wins[row.winner]++
    for (const key of ['main', 'cards', 'attempts', 'successes'] as const)
      counts[key].forEach((_, i) => (counts[key][i] += row[key][i]))
  }
  return {
    ...counts,
    wins,
    mean: rows.length ? Math.round(seconds / rows.length) : null,
  }
}
