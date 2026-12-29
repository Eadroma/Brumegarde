import { TableTools } from './board/TableTools.tsx'
import { Sound } from './components/Sound.tsx'
import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { ChartColumn, BookOpen, Crown, Layers, House } from 'lucide-react'
import { Lobby } from './Lobby.tsx'
import { Board } from './board/Board.tsx'
import { History } from './statistics/History.tsx'
import { Statistics } from './statistics/Statistics.tsx'
import { useTable } from './session/useTable.ts'
import './styles/base.css'
import './styles/board.css'
import './styles/cards.css'
import './styles/rancune.css'
import './styles/lab.css'
import './styles/motion.css'
import './styles/experience.css'
import './styles/table.css'
import './styles/pieces.css'
import './styles/profile.css'
import './styles/council.css'
import './styles/engraving.css'

function App() {
  const table = useTable()
  const [lab, setLab] = useState(false)
  const [simulation, simulate] = useState(false)
  function show(value: boolean) {
    simulate(false)
    setLab(value)
    window.scrollTo?.(0, 0)
  }
  const playing = !!table.view || !!table.session
  return (
    <>
      <header className={table.view && !lab ? 'game-tools' : ''}>
        <nav>
          {table.view && !lab ? (
            <TableTools v={table.view} t={table} lab={() => show(true)} />
          ) : (
            <>
              <b>
                <Crown /> Brumegarde <small>V18</small>
              </b>
              {playing && (
                <button
                  onClick={() => {
                    show(false)
                    table.home()
                  }}
                >
                  <House size={16} /> Accueil
                </button>
              )}
              <button aria-pressed={!lab} onClick={() => show(false)}>
                {playing ? 'Ma table' : 'Salon'}
              </button>
              <button
                className="open-history"
                aria-pressed={lab && !simulation}
                onClick={() => show(true)}
              >
                <ChartColumn size={16} /> Statistiques
              </button>
              <a href="./Cartes.html" target="_blank" rel="noreferrer">
                <Layers size={16} /> Cartes
              </a>
              <a href="./Regles.html" target="_blank" rel="noreferrer">
                <BookOpen size={16} /> Règles
              </a>
            </>
          )}
          <Sound view={table.view} speed={table.session ? 1 : table.speed} />
        </nav>
      </header>
      {table.error && (
        <button role="alert" onClick={() => table.setError('')}>
          {table.error} ×
        </button>
      )}
      <div hidden={lab}>
        {table.view ? (
          <Board stats={() => show(true)} table={table} v={table.view} />
        ) : (
          <Lobby table={table} />
        )}
      </div>
      {lab && !simulation && (
        <History
          initial={!table.isSolo && playing ? 'Réseau' : 'Solo'}
          back={() => show(false)}
          playing={playing}
          lab={() => simulate(true)}
        />
      )}
      <div hidden={!lab || !simulation}>
        <Statistics />
      </div>
    </>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
