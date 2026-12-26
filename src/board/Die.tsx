import type { CSSProperties } from 'react'
const faces = [
  [0, 0, '4'],
  [0, 90, '08'],
  [90, 0, '048'],
  [-90, 0, '0268'],
  [0, -90, '02468'],
  [0, 180, '023568'],
] as const
export function Die({
  value,
  index,
  roll,
}: {
  value: number
  index: number
  roll: boolean
}) {
  const [x, y] = faces[value - 1]
  return (
    <span
      className={'cube' + (roll ? ' rolling' : '')}
      aria-label={'Dé ' + value}
      style={
        {
          '--rx': -x + 'deg',
          '--ry': -y + 'deg',
          '--tilt': [-9, 7, 12, -5][index] + 'deg',
          '--side': index % 2 ? 1 : -1,
          '--lag': [0, 64, 45, 95][index] + 'ms',
        } as CSSProperties
      }
    >
      <span className="solid">
        {faces.map(([a, b, dots], j) => (
          <span
            key={j}
            className="die-face"
            style={{
              transform:
                'rotateX(' +
                a +
                'deg) rotateY(' +
                b +
                'deg) translateZ(var(--radius))',
            }}
          >
            {Array.from({ length: 9 }, (_, i) => (
              <i key={i} className={dots.includes(String(i)) ? 'pip' : ''} />
            ))}
          </span>
        ))}
      </span>
    </span>
  )
}
