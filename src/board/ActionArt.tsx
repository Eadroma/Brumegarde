import { useEffect, useState } from 'react'
type IllustratedAction = 'work' | 'train' | 'draw'

export function PlayedAction({
  kind,
  speed,
}: {
  kind: IllustratedAction
  speed: number
}) {
  const [visible, setVisible] = useState(true)
  useEffect(() => {
    const timer = setTimeout(() => setVisible(false), 1300 / speed)
    return () => clearTimeout(timer)
  }, [speed])
  return visible ? (
    <div className="played-art">
      <ActionArt kind={kind} />
    </div>
  ) : null
}

/** Les dessins et leurs parties mobiles restent indépendants des commandes du moteur. */
export function ActionArt({ kind }: { kind: IllustratedAction }) {
  return (
    <svg
      className="action-art"
      viewBox="0 0 100 68"
      aria-hidden="true"
      fill="none"
      stroke="#432535"
      strokeWidth="2.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <ellipse
        cx="50"
        cy="58"
        rx="39"
        ry="5"
        stroke="none"
        fill="#613418"
        opacity=".23"
      />
      {kind === 'work' ? (
        <>
          <path
            fill="#79617b"
            d="M37 33H82Q79 43 63 44L61 51 71 56V60H35V56L45 51 43 43H36Z"
          />
          <path fill="#c8c0c2" d="M27 29H83V36H41Q33 35 27 29Z" />
          <path stroke="#e0bca7" d="M51 40L53 50" />
          <g className="mallet">
            <path fill="#cb793f" d="M13 44 49 9 54 15 20 51Q12 53 13 44Z" />
            <path
              fill="#a5a1b3"
              d="M30 11 39 2 44 4 46 7 52 5 64 17 51 30 39 19 39 15Z"
            />
            <path fill="#605371" d="M48 25 60 13 65 18 53 31Z" />
            <path stroke="#fff1d2" d="M40 7 43 10M45 18 51 12" />
          </g>
          <path
            className="flecks"
            stroke="#dc7420"
            d="M69 21 75 13M74 25 85 22M62 9 63 5"
          />
        </>
      ) : kind === 'train' ? (
        <>
          <path fill="#b77443" d="M44 38 29 61H37L51 44 63 61H71L56 38Z" />
          <circle cx="50" cy="29" r="26" fill="#ad4338" />
          <circle cx="50" cy="29" r="19" fill="#ffe5ab" />
          <circle cx="50" cy="29" r="11" fill="#bf4336" />
          <circle cx="50" cy="29" r="5" fill="#f3b64c" />
          <g className="arrow-shaft">
            <path fill="#91bb8b" d="M72 16 79 4 90 2 85 10 96 10 84 18Z" />
            <path strokeWidth="5" d="M50 29 85 10" />
            <path stroke="#ffe199" strokeWidth="1.7" d="M50 29 85 10" />
          </g>
        </>
      ) : (
        <>
          {[-28, 0, 28].map((angle, i) => (
            <g key={angle} transform={'rotate(' + angle + ' 50 58)'}>
              <g className={'leaf leaf' + i}>
                <rect
                  x="32"
                  y="7"
                  width="36"
                  height="51"
                  rx="4"
                  fill="#fff2ca"
                />
                <rect
                  x="36"
                  y="11"
                  width="28"
                  height="43"
                  rx="2"
                  fill={['#447470', '#7c3d6c', '#502850'][i]}
                  strokeWidth="1"
                />
                <path
                  fill="#ffdb83"
                  stroke="none"
                  d="M50 17 53 29 62 32 53 36 50 47 47 36 38 32 47 29Z"
                />
              </g>
            </g>
          ))}
        </>
      )}
    </svg>
  )
}
