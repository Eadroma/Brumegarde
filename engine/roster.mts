const characters = [0, 1, 2, 3, 4, 5]

export function validateBots(
  n: number,
  host: number,
  humans: number,
  bots: unknown,
): asserts bots is number[] {
  if (
    !Number.isInteger(n) ||
    n < 3 ||
    n > characters.length ||
    !Array.isArray(bots) ||
    bots.length > (n === characters.length ? 0 : n - humans) ||
    new Set(bots).size !== bots.length ||
    bots.some((id) => !characters.includes(id) || id === host)
  )
    throw new Error('Sélection de robots invalide')
}

export function completeRoster(
  n: number,
  humans: number[],
  bots: number[],
  pick: (size: number) => number,
) {
  validateBots(n, humans[0], humans.length, bots)
  if (humans.some((id) => bots.includes(id)))
    throw new Error(
      'Ce personnage est réservé à un robot. Choisis-en un autre.',
    )
  const ids = [...humans, ...bots]
  const pool = characters.filter((id) => !ids.includes(id))
  while (ids.length < n) ids.push(pool.splice(pick(pool.length), 1)[0])
  return ids
}
