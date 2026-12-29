import { cards, gems, equipName } from './catalog.mts'
import type { Resource } from './rules.mts'
interface Inventory {
  gold: number
  hand: number[]
  eq: number[]
  r: number[]
}
// For a request, only public quantities may affect the choices.
export function resources(p: Inventory, own: boolean) {
  const list: Resource[] = []
  for (let j = 1; j <= p.gold; j++)
    list.push({ type: 'gold', j, label: j + ' or' })
  if (own) {
    p.hand.forEach((x, j) => list.push({ type: 'hand', j, label: cards[x] }))
    p.eq.forEach((x, j) => list.push({ type: 'eq', j, label: equipName(x) }))
  } else if (p.hand.length) list.push({ type: 'hand', label: '1 Action' })
  const count = p.r.reduce((a, b) => a + b, 0)
  p.r.forEach((v, j) => {
    if (own ? v % 2 : count > 0)
      list.push({ type: 'half', j, label: '½ ' + gems[j] })
    if (own ? v >= 2 : count >= 2)
      list.push({ type: 'pair', j, label: gems[j] + ' entier' })
  })
  return list
}
export function possible(p: Inventory, w: Resource) {
  return resources(p, true).filter(
    (r) => r.type === w.type && (r.type !== 'gold' || r.j === w.j),
  )
}
