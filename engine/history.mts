import type { Move, Challenge } from './rules.mts'
interface State {
  started?: number | null
  rev: number
  round: number
  turn: number
  move?: Move
  ps: {
    h: number
    gold: number
    r: number[]
    hand: number[]
    eq: number[]
    s: number[]
  }[]
  market: (number | null)[]
  stock: number[]
  bag: number[]
  c?: Challenge | null
  dice?: number[][] | null
  winner?: number
}
// Liste blanche des données publiques. Aucune commande, graine ou main privée.
export function frame(g: State, result?: { total: number; threshold: number }) {
  return {
    seconds: g.started
      ? Math.max(0, Math.round((Date.now() - g.started) / 1000))
      : 0,
    result,
    rev: g.rev,
    round: g.round,
    turn: g.turn,
    move: g.move && { ...g.move },
    winner: g.winner,
    party: g.ps.map((p) => ({
      h: p.h,
      gold: p.gold,
      count: p.r.reduce((a, b) => a + b, 0),
      size: p.hand.length,
      eq: [...p.eq],
      s: [...p.s],
    })),
    market: [...g.market],
    stock: [...g.stock],
    bag: g.bag.length,
    challenge: g.c ? g.c.t * 10 + g.c.k : undefined,
    dice: g.dice?.map((pair) => [...pair]),
  }
}
export type Frame = ReturnType<typeof frame>
