import { heroes } from '../../engine/rules.mts'
export const colors = [
  '#fa8052',
  '#9ccd76',
  '#be99e4',
  '#e4a95c',
  '#8ecdeb',
  '#f1819a',
]
export function Portrait({ id }: { id: number }) {
  return (
    <img
      className="portrait"
      src={'cartes/v17/hero-00' + id + '.png'}
      alt={heroes[id]}
    />
  )
}
