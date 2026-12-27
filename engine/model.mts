import type { Variant } from './variants.mts'
export type Prices = { bag: number; market: number; blind: number }
export interface Player {
  name: string
  i: number
  h: number
  s: number[]
  gold: number
  eq: number[]
  disabled: number[]
  sabotage: { id: number; left: number } | null
  pending: number[]
  inv: boolean
  used: boolean
  count: number
  size: number
  bot: boolean
  r?: number[]
  hand?: number[]
  info?: string
  rebuffs: number
  grievance?: number
  loyal: number
  betrayed: number
  foreseen?: Record<number, Challenge>
}
export interface Challenge {
  t: number
  k: number
  name: string
  d: number
  stat: number
  mode: 'LIBRE' | 'DUO' | 'SOLO'
  solo: number | null
  duo: number | null
  gold: number
  pen: number
}
export type Resource =
  | { type: 'gold' | 'eq' | 'half' | 'pair'; j: number; label: string }
  | { type: 'hand'; j?: number; label: string }
export interface Option {
  kind: string
  label: string
  x?: number | Resource
  y?: number | string
}
export interface Move {
  die?: number
  pactCard?: number
  pacts?: { h: number; betrayed: boolean }[]
  ultimate?: number
  detail?: string
  actor: number
  kind: string
  text: string
  card?: number
  item?: number
  territory?: number
  target?: number
}
export interface Metrics {
  mainActions: number[]
  turns: number
  betrayals: number
  refusals: number
  gro: number
  recycled: number
  statLoss: number
  training: number
  shortage: number
  excess: number
  ties: number
  buy: number[]
  loss: number[]
  tests: Record<string, [number, number]>
}

export interface View {
  matchId?: string
  started?: number | null
  humans?: number
  timeline?: import('./history.mts').Frame[]
  rev: number
  variant?: Variant
  round: number
  turn: number
  first: number
  actor: number
  phase: string
  winner?: number
  ps: Player[]
  me: number
  played: boolean
  playedCard?: number | null
  discount: boolean
  extra: boolean
  blockBonus: boolean
  rerolled: boolean
  stock: number[]
  bag: number
  market: (number | null)[]
  log: string[]
  c: Challenge | null
  team: number[]
  dice: number[][] | null
  bonus: number[]
  total: number | null
  threshold: number | null
  options: Option[]
  item: number | null
  claim?: string
  prompt: string
  metrics:
    | (Metrics & { elapsedSeconds: number; trades: number; stolen: number })
    | null
  seed: number | null
  targetEquipment: number[]
  keep?: number
  prices: Prices
  fixedPact: boolean
  move?: Move
}

export type Seat = Omit<Player, 'bot' | 'size' | 'count' | 'grievance'> & {
  r: number[]
  hand: number[]
  completed: number[]
  foreseen: Record<number, Challenge>
  received?: number[]
  uses?: number[]
}
export interface GameState {
  version: 18
  humans: number
  styles: string[]
  profiles?: number[]
  substitutes?: number[]
  memory?: number[][]
  encounters?: number[][]
  ps: Seat[]
  matchId?: string
  started: number | null
  variant?: Variant
  neutral?: boolean
  fixedPact: boolean
  prices: Prices
  seed: number
  initial: number
  metrics: Metrics & { elapsedSeconds: number; trades: number; stolen: number }
  timeline?: import('./history.mts').Frame[]
  move?: Move
  log: string[]
  rev: number
  turn: number
  first: number
  round: number
  phase: string
  winner?: number
  deck: number[]
  shop: number[]
  shopOut: number[]
  deckOut: number[]
  market: (number | null)[]
  piles: number[][]
  out: number[][]
  bag: number[]
  stock: number[]
  rust: Record<number, number>
  item?: number
  itemId: number
  played: boolean
  playedCard: number | null
  extra: boolean
  recycled: boolean
  compass: boolean
  discount: boolean
  blockBonus: boolean
  rerolled: boolean
  c: Challenge | null
  dice: number[][] | null
  bonus: number[]
  team: number[]
  refused: number[]
  pos: number
  pacts: number[]
  grudge?: number
  success: { partner: number; pacts: number[]; share: number } | null
  queue: ReturnType<typeof import('./penalties.mts').challengePenalty>['queue']
  growth: number | null
  growthResume: string
  back: string
  resume: string
  afterTrim: string
  selection: number[]
  keep: number
  firstMemory: number
  target: number
  tax: number[]
  attack: number
  exchange: number
  resolving: number | null
  give?: Resource
  want?: Resource
  claim?: string
}
