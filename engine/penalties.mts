import type { Player } from './rules.mts'

// L’ordre des sanctions suit le catalogue. Le cas des attaques est traité séparément.
const gold = [1, 2, 0, 3, 1, 4, 0, 0, 5, 0, 0]
const cards = [0, 0, 1, 0, 1, 0, 2, 0, 0, 1, 0]
export function challengePenalty(
  p: Pick<Player, 'gold' | 'hand' | 'eq' | 'h' | 's' | 'i'> & {
    hand: number[]
  },
  k: number,
  armour: boolean,
  hasLoose: boolean,
) {
  const due = Math.max(0, gold[k] - Number(armour))
  const payable = Math.max(0, due - (p.h === 0 ? 2 : 0))
  const paid = Math.min(p.gold, payable)
  const savings = Math.min(p.gold, due) - paid
  const equipment = k === 7 || k === 9
  const half = k === 10
  const queue: { i: number; type: 'eq' | 'hand' | 'r' | 'stat' }[] = []
  const i = p.i
  if (equipment && p.eq.length) queue.push({ i, type: 'eq' })
  for (let j = 0; j < Math.min(p.hand.length, cards[k]); j++)
    queue.push({ i, type: 'hand' })
  if (half && hasLoose) queue.push({ i, type: 'r' })
  const short =
    paid < payable ||
    p.hand.length < cards[k] ||
    (equipment && !p.eq.length) ||
    (half && !hasLoose)
  if (short && p.s.some((x) => x > 1)) queue.push({ i, type: 'stat' })
  return { paid, savings, queue }
}
