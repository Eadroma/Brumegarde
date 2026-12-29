import assert from 'node:assert/strict'
// Une donnée facultative du protocole est parfois indispensable au scénario testé.
export function required<T>(value: T | null | undefined): T {
  assert.ok(value !== null && value !== undefined, 'Donnée absente du scénario')
  return value
}
