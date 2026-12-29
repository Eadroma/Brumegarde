import {
  createContext,
  useContext,
  useState,
  useEffect,
  useRef,
  useCallback,
  useLayoutEffect,
  type ReactNode,
} from 'react'
import { createPortal } from 'react-dom'
import { ZoomIn, X } from 'lucide-react'
import {
  actions,
  equipName,
  stats,
  levels,
  penalties,
  type Challenge,
} from '../../engine/rules.mts'

export type Face =
  | { type: 'memo'; id: number }
  | { type: 'action' | 'gear'; id: number }
  | { type: 'challenge'; card: Challenge }
export const artPath = (id: string) => 'cartes/v16/' + id + '.jpg'
function description(f: Face) {
  if (f.type === 'memo')
    return f.id < 0 ? 'Mon tour de jeu' : 'Fiche personnage'
  return f.type === 'challenge'
    ? f.card.name
    : f.type === 'gear'
      ? equipName(f.id)
      : actions[f.id].join(' · ').split(' · ').slice(0, 2).join(' · ')
}
export function Illustration({ face: f }: { face: Face }) {
  if (f.type === 'memo')
    return (
      <img
        draggable={false}
        src={
          f.id < 0
            ? 'cartes/v18/memo.svg'
            : [2, 4].includes(f.id)
              ? 'cartes/v18/fiche-' + f.id + '.svg'
              : 'cartes/v17/fiche-' + f.id + '.jpg'
        }
        alt={description(f)}
      />
    )
  if (f.type === 'gear' && (f.id === 20 || f.id === 21))
    return (
      <span className="gear-update">
        <img draggable={false} src={artPath('e' + f.id)} alt={description(f)} />
        <span>{equipName(f.id).split(' · ')[1]}</span>
      </span>
    )
  if (f.type === 'action' && f.id === 20)
    return (
      <span className="rancune">
        <img draggable={false} src={artPath('a20')} alt={actions[20][0]} />
        <span>AVANT LA RÉVÉLATION</span>
        <span>{actions[20][1]}</span>
      </span>
    )
  if (f.type !== 'challenge')
    return (
      <img
        draggable={false}
        src={artPath((f.type === 'action' ? 'a' : 'e') + f.id)}
        alt={description(f)}
      />
    )
  const c = f.card
  return (
    <span className={'quest zone' + c.t}>
      <b className={'difficulty d' + c.d}>{levels[c.d]}</b>
      <strong>{c.name}</strong>
      <img src={artPath('d' + (10 * c.t + c.k))} alt="" />
      <b>{stats[c.stat]}</b>
      <small>{c.mode}</small>
      <span>
        {c.mode !== 'DUO' && 'Solo > ' + c.solo}　
        {c.mode !== 'SOLO' && 'Duo > ' + c.duo}
      </span>
      <span>2 moitiés + {c.gold} or</span>
      <em>Échec · −{penalties[c.pen]}</em>
    </span>
  )
}
interface Peek {
  anchor: HTMLElement
  face: Face
  box: DOMRect
  locked: boolean
}
const Preview = createContext<(peek: Peek | null) => void>(() => {})
export function previewPosition(
  box: Pick<DOMRect, 'left' | 'right' | 'top' | 'height'>,
  w: number,
  h: number,
) {
  const width = Math.min(395, w - 24, (h - 40) / 1.46)
  const left =
    box.right + width + 28 <= w
      ? box.right + 16
      : box.left - width - 16 >= 12
        ? box.left - width - 16
        : (w - width) / 2
  const top = Math.max(
    10,
    Math.min(h - width * 1.46 - 12, box.top + box.height / 2 - width * 0.73),
  )
  return { left, top, width }
}
export function PreviewProvider({ children }: { children: ReactNode }) {
  const [peek, set] = useState<Peek | null>(null)
  const change = useCallback(
    (next: Peek | null) => set((prev) => (prev?.locked ? prev : next)),
    [],
  )
  // Une carte inchangée reste lisible quand les robots jouent.
  useLayoutEffect(() => {
    if (peek && !peek.anchor.isConnected) set(null)
  })
  const closer = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!peek) return
    const before = document.activeElement
    if (peek.locked) closer.current?.focus()
    const dismiss = () => {
      if (!peek.locked) set(null)
    }
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') set(null)
    }
    window.addEventListener('keydown', escape)
    window.addEventListener('scroll', dismiss, true)
    window.addEventListener('resize', dismiss)
    return () => {
      window.removeEventListener('keydown', escape)
      window.removeEventListener('scroll', dismiss, true)
      window.removeEventListener('resize', dismiss)
      if (peek.locked && before instanceof HTMLElement)
        before.focus({ preventScroll: true })
    }
  }, [peek])
  return (
    <Preview.Provider value={change}>
      {children}
      {peek &&
        createPortal(
          <div
            className={peek.locked ? 'shade' : 'hover-layer'}
            onClick={() => set(null)}
          >
            <div
              className="preview"
              role={peek.locked ? 'dialog' : 'tooltip'}
              style={
                peek.locked
                  ? {}
                  : previewPosition(
                      peek.box,
                      window.innerWidth,
                      window.innerHeight,
                    )
              }
            >
              {peek.locked && (
                <button
                  ref={closer}
                  className="close"
                  aria-label="Fermer"
                  onClick={() => set(null)}
                >
                  <X />
                </button>
              )}
              <Illustration face={peek.face} />
            </div>
          </div>,
          document.body,
        )}
    </Preview.Provider>
  )
}
export function Card({
  face,
  caption,
  onPlay,
}: {
  face: Face
  caption?: string
  onPlay?: () => void
}) {
  const open = useContext(Preview),
    ref = useRef<HTMLDivElement>(null)
  function inspect(locked = false) {
    if (ref.current)
      open({
        anchor: ref.current,
        face,
        box: ref.current.getBoundingClientRect(),
        locked,
      })
  }
  return (
    <div
      ref={ref}
      className={'card ' + (onPlay ? 'available' : '')}
      onPointerEnter={(e) => {
        if (e.pointerType === 'mouse') inspect()
      }}
      onPointerLeave={(e) => {
        if (e.pointerType === 'mouse') open(null)
      }}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) open(null)
      }}
    >
      <button
        className="face"
        aria-label={description(face) + (caption ? ' · ' + caption : '')}
        onFocus={(e) => {
          if (e.target.matches(':focus-visible')) inspect()
        }}
        onClick={() => {
          if (onPlay) {
            open(null)
            onPlay()
          } else inspect(true)
        }}
      >
        <Illustration face={face} />
        {caption && <span className="legend">{caption}</span>}
      </button>
      {onPlay && (
        <button
          type="button"
          className="zoom"
          aria-label={'Agrandir ' + description(face)}
          onClick={() => inspect(true)}
        >
          <ZoomIn size={16} />
        </button>
      )}
    </div>
  )
}
