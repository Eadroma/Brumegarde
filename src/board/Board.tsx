import { ReplayButton } from './Chronicle.tsx'
import { Portrait } from '../components/Portrait.tsx'
import { useState } from 'react'
import { Crown, Store, Dices, ScrollText } from 'lucide-react'
import { type Table } from '../session/useTable.ts'
import { download, gameCsv } from '../session/storage.ts'
import { type View } from '../../engine/rules.mts'
import { Card, PreviewProvider } from '../components/Cards.tsx'
import { Players, PlayerMat, Relics } from './Players.tsx'
import { Hand, Choices, Market } from './Decisions.tsx'
import { Dice, Feedback } from './Feedback.tsx'
import { Supplies, Territories } from './Pieces.tsx'
import { useTableMotion } from './useTableMotion.ts'
import { PlayedAction } from './ActionArt.tsx'
import { labels } from './phases.ts'

function Victory({
  v,
  home,
  stats,
}: {
  stats: () => void
  v: View
  home: () => void
}) {
  const winner = v.ps[v.winner!]
  return (
    <section className="victory">
      <div className="coronation">
        <Crown size={44} />
        <Portrait id={winner.h} />
        {Array.from({ length: 16 }, (_, i) => (
          <i
            key={i}
            style={{
              transform: 'rotate(' + i * 22.5 + 'deg) translateY(-76px)',
            }}
          >
            ✦
          </i>
        ))}
      </div>
      <h2>{winner.name} remporte la couronne !</h2>
      <Relics p={winner} />
      {v.metrics && (
        <>
          <div className="laurels">
            <div>
              <b>{v.round}</b>manches
            </div>
            <div>
              <b>
                {Math.floor(v.metrics.elapsedSeconds / 60)} min{' '}
                {v.metrics.elapsedSeconds % 60} s
              </b>
              durée
            </div>
            <div>
              <b>{v.metrics.turns}</b>tours
            </div>
            <div>
              <b>{v.metrics.betrayals}</b>trahisons
            </div>
            <div>
              <b>{v.metrics.trades}</b>échanges
            </div>
            <div>
              <b>{v.metrics.statLoss}</b>points perdus
            </div>
          </div>
          <p>
            {['Défis', 'Travail', 'Entraînement', 'Pioche']
              .map((name, i) => name + ' ' + v.metrics!.mainActions[i])
              .join(' · ')}
          </p>
        </>
      )}
      <div className="row">
        <button
          onClick={() => download('bilan-' + v.seed + '.csv', gameCsv(v))}
        >
          Bilan CSV
        </button>
        <button
          onClick={() =>
            download(
              'brumegarde-' + v.seed + '.json',
              JSON.stringify(v, null, 2),
            )
          }
        >
          Détails JSON
        </button>
        <button className="open-history" onClick={stats}>
          Statistiques
        </button>
        <button className="gold" onClick={home}>
          Nouvelle partie
        </button>
      </div>
      <ReplayButton frames={v.timeline} />
    </section>
  )
}
export function Board({
  table: t,
  v,
  stats,
}: {
  stats: () => void
  table: Table
  v: View
}) {
  const [panel, setPanel] = useState('jeu')
  const speed = t.session ? 1 : t.speed
  const surface = useTableMotion(v, speed)
  const move = v.move?.kind
  const waiting = t.session?.offline,
    locked = waiting || t.paused || t.busy
  const p = v.ps[v.me],
    actor = v.ps[v.actor]
  const mine = !!v.options.length
  const props = {
    v: locked ? { ...v, options: [] } : v,
    choose: (index: number) => {
      setPanel('jeu')
      t.choose(index)
    },
  }
  const title = waiting
    ? 'En attente de reconnexion'
    : t.paused
      ? 'Partie en pause'
      : mine
        ? v.phase === 'choose' && v.keep
          ? 'Garde encore ' + v.keep + ' carte(s)'
          : v.options.some((o) => o.kind === 'reduce')
            ? 'Sanction compensatoire'
            : labels[v.phase]
        : actor?.name + (actor?.bot ? ' réfléchit…' : ' doit jouer')
  return (
    <main
      ref={surface}
      className="table"
      style={
        {
          backgroundImage: "url('./cartes/table/tapis.png')",
          '--pace': 1 / speed,
        } as React.CSSProperties
      }
    >
      <PreviewProvider>
        <Players v={v} />
        {waiting && v.winner == null && (
          <aside className="reconnect box" role="status">
            <b>En attente de reconnexion</b>
            {t.session?.absent?.map((i) => (
              <p key={i}>
                {v.ps[i].name} · hors ligne{' '}
                {t.session?.canReplace && (
                  <button
                    disabled={t.busy}
                    onClick={() => t.send('replace', { index: i })}
                  >
                    Confier au robot
                  </button>
                )}
              </p>
            ))}
            <small>Chaque joueur retrouve son siège à son retour.</small>
          </aside>
        )}
        {v.winner == null && (
          <div
            className="board-switch"
            role="group"
            aria-label="Vue du plateau"
          >
            <button
              aria-pressed={panel === 'jeu'}
              onClick={() => setPanel('jeu')}
            >
              <Dices size={16} />
              Jeu
            </button>
            <button
              aria-pressed={panel === 'marche'}
              onClick={() => setPanel('marche')}
            >
              <Store size={16} />
              Marché
            </button>
            <button
              aria-pressed={panel === 'fiche'}
              onClick={() => setPanel('fiche')}
            >
              <ScrollText size={16} />
              {p ? 'Ma fiche' : 'Table'}
            </button>
          </div>
        )}
        <div className="board" data-panel={v.winner != null ? 'jeu' : panel}>
          {p ? (
            <PlayerMat p={p} />
          ) : (
            <aside className="mat box">
              <h2>Spectateur</h2>
              <p>
                Tu vois uniquement les informations publiques. Ouvre un portrait
                pour consulter ses statistiques et ses pactes révélés.
              </p>
            </aside>
          )}
          <div className="felt" data-phase={v.phase}>
            <Territories {...props} />
            <Feedback v={v} />
            {v.winner != null ? (
              <Victory stats={stats} v={v} home={t.home} />
            ) : (
              <>
                <section className="arena" data-move={v.move?.kind}>
                  {v.c && (
                    <Card
                      key={v.c.name}
                      face={{ type: 'challenge', card: v.c }}
                    />
                  )}
                  {v.item != null && (
                    <Card key={v.item} face={{ type: 'gear', id: v.item }} />
                  )}
                  <div className="decision">
                    {!mine &&
                      !locked &&
                      (move === 'work' ||
                        move === 'train' ||
                        move === 'draw') && (
                        <PlayedAction
                          key={'played-' + v.rev}
                          kind={move}
                          speed={speed}
                        />
                      )}
                    <div className="eyebrow">
                      {mine && !locked ? 'À toi de jouer' : labels[v.phase]}
                    </div>
                    <h2 role="status">{title}</h2>
                    {mine &&
                      v.c &&
                      ['invite', 'answer', 'prepare'].includes(v.phase) && (
                        <small>
                          Échec · sanction incomplète après réductions = −1
                          point permanent au choix, minimum 1.
                        </small>
                      )}
                    {v.prompt && <p>{v.prompt}</p>}
                    {v.extra && (
                      <small>
                        Temps des démons · deuxième action disponible
                      </small>
                    )}
                    {!locked && mine && v.phase === 'main' && (
                      <p>Choisis une pile de défis ou une action.</p>
                    )}
                    {!locked && mine && v.phase === 'buy' && (
                      <p>Choisis un achat ou passe à ton action.</p>
                    )}
                    {mine && v.phase === 'install' && p.eq.length === 2 && (
                      <p>Choisis l’équipement à remplacer.</p>
                    )}
                    {mine && v.phase === 'pact' && (
                      <p>
                        Deux fidèles partagent. Un traître prend tout. Deux
                        traîtres perdent tout.
                      </p>
                    )}
                    {v.options.some((o) => o.kind === 'grudge') && (
                      <p>
                        Rancune éternelle engage ta fidélité et ta carte du
                        tour. Si ton partenaire trahit, il risque de perdre 3
                        or. Sinon, défausse sans effet.
                      </p>
                    )}
                    {mine && v.phase === 'trade' && (
                      <p>Le type annoncé peut être un bluff.</p>
                    )}
                    {v.blockBonus && v.c && (
                      <p>Mauvais présage · aucun Bonus.</p>
                    )}
                    {v.dice && <Dice v={v} />}
                    {mine &&
                      v.options.some(
                        (o) =>
                          o.kind === 'block' ||
                          (o.kind === 'card' && v.phase === 'adjust'),
                      ) && <p>Tu peux jouer une carte de ta main.</p>}
                    {!locked && <Choices key={'options-' + v.rev} {...props} />}
                  </div>
                </section>
                {p?.info && (
                  <details className="secret" open>
                    <summary>Information privée</summary>
                    {p.info}
                  </details>
                )}
                {p && <Hand {...props} />}
              </>
            )}
          </div>
          <aside className="rail box">
            <Market {...props} />
            <Supplies {...props} />
          </aside>
        </div>
      </PreviewProvider>
    </main>
  )
}
