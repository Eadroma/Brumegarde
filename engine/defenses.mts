import type { GameState, Seat } from './model.mts'
// Un sabotage reste hors de la défausse jusqu’à son dernier déclenchement.
export const sabotage = (id: number) => [6, 7, 8, 9, 10, 19].includes(id)
export const money = (id: number) => [3, 4, 5, 17, 18, 20].includes(id)
export function defends(d: number, id: number) {
  if (id === 49) return d === 31
  if (!(id >= 0 && id <= 20)) return false
  switch (d) {
    case 21:
      return id === 0
    case 22:
      return id === 1
    case 23:
      return id === 2
    case 24:
    case 25:
      return money(id)
    case 26:
    case 27:
      return sabotage(id)
    case 28:
      return id === 11 || id === 12
    case 29:
      return id === 13
    case 30:
      return id === 15 || id === 16
    case 31:
      return id === 14 || id === 16
    case 32:
      return id !== 5
    case 33:
      return true
    default:
      return false
  }
}
export function exhaust(g: GameState, p: Seat) {
  if (!p.sabotage) throw Error('Sabotage absent')
  if (--p.sabotage.left === 0) {
    g.deckOut.push(p.sabotage.id)
    p.sabotage = null
  }
}
