import { actions } from './catalog.mts'
import type { GameState, Seat, Player, Prices } from './model.mts'
export function syncRust(g: GameState) {
  for (const p of g.ps) p.disabled = p.eq.filter((id) => g.rust[id] != null)
}
export const active = (p: Pick<Player, 'eq' | 'disabled'>, id: number) =>
  p.eq.includes(id) && !p.disabled.includes(id)
export const wage = (p: Seat) => (p.h === 4 ? 6 : 5) + Number(active(p, 20))
export const trainingCost = (g: GameState, p: Seat) =>
  Math.max(0, (g.variant?.training ?? 4) - Number(active(p, 21)))
export const price = (g: GameState, k: keyof Prices) =>
  Math.max(0, g.prices[k] - (g.discount ? 3 : 0))
export function equipped(p: Pick<Player, 's' | 'eq' | 'disabled'>, j: number) {
  let n = p.s[j]
  for (const x of p.eq)
    if (active(p, x)) {
      if (x < 16 && Math.floor(x / 4) === j) n += x % 4 === 3 ? 2 : 1
      if (
        x >= 16 &&
        x < 20 &&
        [
          [0, 1],
          [0, 2],
          [1, 3],
          [2, 3],
        ][x - 16].includes(j)
      )
        n++
    }
  return Math.min(9, n)
}
export function install(g: GameState, p: Seat, x: number, next: string) {
  p.received?.push(actions.length + x)
  g.item = x
  g.phase = 'install'
  g.resume = next
}
