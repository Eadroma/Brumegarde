import { LiveNotes } from '../statistics/Notebook.tsx'
import { useEffect, useRef, useState } from 'react'
import {
  Maximize,
  Minimize,
  ScrollText,
  Pause,
  Play,
  Crown,
  Menu,
  House,
  ChartColumn,
  Layers,
  BookOpen,
} from 'lucide-react'
import type { Table } from '../session/useTable.ts'
import type { View } from '../../engine/rules.mts'
import { Chronicle } from './Chronicle.tsx'

function Fullscreen() {
  const [full, set] = useState(false)
  useEffect(() => {
    const update = () => set(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', update)
    return () => document.removeEventListener('fullscreenchange', update)
  }, [])
  if (typeof document === 'undefined' || !document.fullscreenEnabled)
    return null
  const title = full ? 'Quitter le plein écran' : 'Plein écran'
  return (
    <button
      title={title}
      aria-label={title}
      onClick={() =>
        void (
          full
            ? document.exitFullscreen()
            : document.documentElement.requestFullscreen()
        ).catch(() => set(!!document.fullscreenElement))
      }
    >
      {full ? <Minimize size={17} /> : <Maximize size={17} />}
    </button>
  )
}

export function TableTools({
  t,
  v,
  lab,
}: {
  t: Table
  v: View
  lab: () => void
}) {
  const menu = useRef<HTMLDetailsElement>(null)
  const journal = useRef<HTMLDetailsElement>(null)
  useEffect(() => {
    const close = (e: Event) => {
      for (const ref of [menu, journal])
        if (
          ref.current &&
          (e.type === 'keydown'
            ? (e as KeyboardEvent).key === 'Escape'
            : !ref.current.contains(e.target as Node))
        )
          ref.current.open = false
    }
    document.addEventListener('pointerdown', close)
    document.addEventListener('keydown', close)
    return () => {
      document.removeEventListener('pointerdown', close)
      document.removeEventListener('keydown', close)
    }
  }, [])
  return (
    <>
      <details className="table-menu" ref={menu}>
        <summary>
          <Menu size={18} />
          <b>Brumegarde</b>
        </summary>
        <div className="box">
          <small>
            V18 · {t.session ? 'Table ' + t.session.code : 'Graine ' + t.seed}
          </small>
          {t.session?.watchCode && (
            <small>
              Code spectateur <code>{t.session.watchCode}</code>
            </small>
          )}
          <button onClick={t.home}>
            <House size={16} /> Accueil
          </button>
          <button className="open-history" onClick={lab}>
            <ChartColumn size={16} /> Statistiques
          </button>
          <a href="./Cartes.html" target="_blank" rel="noreferrer">
            <Layers size={16} /> Cartes
          </a>
          <a href="./Regles.html" target="_blank" rel="noreferrer">
            <BookOpen size={16} /> Règles
          </a>
        </div>
      </details>
      <div className="round" role="status" aria-atomic="true">
        <h3>
          <Crown size={18} /> Manche {v.round}{' '}
          <small> · Tour de {v.ps[v.turn].name}</small>
        </h3>
      </div>
      {!t.session && v.phase !== 'won' && (
        <>
          <select
            aria-label="Vitesse des robots"
            value={t.speed}
            onChange={(e) => t.setSpeed(+e.target.value)}
          >
            <option value="0.65">Robots · Lent</option>
            <option value="1">Robots · Normal</option>
            <option value="2">Robots · Rapide</option>
          </select>
          <button onClick={() => t.setPaused(!t.paused)}>
            {t.paused ? (
              <>
                <Play size={14} /> Reprendre
              </>
            ) : (
              <>
                <Pause size={14} /> Pause
              </>
            )}
          </button>
        </>
      )}
      <details ref={journal} className="journal">
        <summary title="Chronique" aria-label="Chronique">
          <ScrollText size={17} />
        </summary>
        <div className="box rail">
          <LiveNotes v={v} />
          <Chronicle v={v} />
        </div>
      </details>
      <Fullscreen />
    </>
  )
}
