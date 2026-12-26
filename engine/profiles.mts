export const levels = ['Découverte', 'Normal', 'Expert']
export const plans = [
  'mixte',
  'solo',
  'alliance',
  'sac',
  'équipement',
  'entraînement',
  'bluff',
]
export const defaults = [1, 1, 1, 1, 1, 1]
// Indexed by hero, so changing seats or randomizing the roster keeps the personality.
export function profile(code: number) {
  return {
    level: code % levels.length,
    plan: plans[Math.floor(code / levels.length)],
  }
}
export function checkProfiles(input: unknown): asserts input is number[] {
  if (
    !Array.isArray(input) ||
    input.length !== 6 ||
    input.some(
      (x) => !Number.isInteger(x) || x < 0 || x >= levels.length * plans.length,
    )
  )
    throw Error('Profils invalides')
}
