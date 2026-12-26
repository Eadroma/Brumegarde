// Each row belongs to one participant. Never include these rows in public history.
export function remember(
  memory: number[][],
  seat: number,
  partner: number,
  broken: boolean,
) {
  const row = (memory[seat] ??= [])
  row[partner] = Math.min(
    4,
    Math.max(0, (row[partner] ?? 0) + (broken ? 2 : -1)),
  )
}
