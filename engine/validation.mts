import type { Frame } from './history.mts'
import type { GameState, View } from './model.mts'
import type { Report } from './simulation.mts'

export function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
export function integers(value: unknown): value is number[] {
  return Array.isArray(value) && value.every(Number.isSafeInteger)
}
export function strings(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((x) => typeof x === 'string')
}
function seat(index: unknown, size: number) {
  return (
    typeof index === 'number' &&
    Number.isInteger(index) &&
    index >= 0 &&
    index < size
  )
}
export function frameValue(x: unknown): x is Frame {
  return (
    record(x) &&
    Number.isSafeInteger(x.rev) &&
    Number.isSafeInteger(x.turn) &&
    Array.isArray(x.party) &&
    x.party.length >= 3 &&
    x.party.length <= 6 &&
    seat(x.turn, x.party.length) &&
    (x.winner === undefined || seat(x.winner, x.party.length)) &&
    (x.move === undefined ||
      (record(x.move) &&
        seat(x.move.actor, x.party.length) &&
        (x.move.target === undefined ||
          seat(x.move.target, x.party.length)))) &&
    x.party.every(
      (p: unknown) =>
        record(p) && Number.isInteger(p.h) && integers(p.s) && integers(p.eq),
    ) &&
    integers(x.stock) &&
    Array.isArray(x.market)
  )
}
export function replay(value: unknown): value is Frame[] {
  return Array.isArray(value) && value.every(frameValue)
}
// Les anciennes parties V18 peuvent précéder la chronique et les profils.
function board(x: Record<string, unknown>) {
  return (
    typeof x.phase === 'string' &&
    Number.isSafeInteger(x.rev) &&
    Number.isSafeInteger(x.turn) &&
    integers(x.stock) &&
    strings(x.log) &&
    Array.isArray(x.market) &&
    Array.isArray(x.ps) &&
    x.ps.length >= 3 &&
    x.ps.length <= 6 &&
    seat(x.turn, x.ps.length) &&
    (x.winner === undefined || seat(x.winner, x.ps.length)) &&
    x.ps.every(
      (p: unknown) =>
        record(p) && Number.isInteger(p.h) && integers(p.eq) && integers(p.s),
    ) &&
    (x.timeline === undefined || replay(x.timeline))
  )
}
export function gameState(x: unknown): x is GameState {
  return (
    record(x) &&
    x.version === 18 &&
    board(x) &&
    integers(x.deck) &&
    integers(x.shop) &&
    integers(x.bag) &&
    Array.isArray(x.piles) &&
    x.piles.every(integers) &&
    record(x.metrics) &&
    Array.isArray(x.ps) &&
    x.ps.every(
      (p: unknown) =>
        record(p) &&
        integers(p.hand) &&
        integers(p.r) &&
        p.r.length === 5 &&
        integers(p.disabled) &&
        integers(p.pending) &&
        typeof p.name === 'string' &&
        Number.isInteger(p.gold),
    ) &&
    (x.profiles === undefined || integers(x.profiles))
  )
}
export function visibleBoard(x: unknown): x is View {
  return (
    record(x) &&
    board(x) &&
    Number.isInteger(x.me) &&
    Array.isArray(x.options) &&
    x.options.every(
      (o: unknown) =>
        record(o) && typeof o.kind === 'string' && typeof o.label === 'string',
    )
  )
}
export function reportValue(x: unknown): x is Report {
  return (
    record(x) &&
    record(x.config) &&
    typeof x.config.plan === 'string' &&
    Number.isInteger(x.config.runs) &&
    Number.isInteger(x.config.n) &&
    record(x.config.prices) &&
    Number.isInteger(x.attempts) &&
    integers(x.won) &&
    integers(x.appear) &&
    integers(x.mainActions) &&
    record(x.tests) &&
    Array.isArray(x.encounters) &&
    x.encounters.every(integers) &&
    Array.isArray(x.usage) &&
    x.usage.every(integers) &&
    (x.reference === undefined || reportValue(x.reference))
  )
}
