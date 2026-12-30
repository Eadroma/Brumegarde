import { replay } from '../../engine/validation.mts'
import { useEffect, useState } from 'react'
import { Crown, Pause, Play } from 'lucide-react'
import type { Frame } from '../../engine/history.mts'
import {
  actions,
  challenge,
  gear,
  heroes,
  lands,
  type View,
} from '../../engine/rules.mts'
import { Portrait } from '../components/Portrait.tsx'
import { Card, PreviewProvider } from '../components/Cards.tsx'
import { load } from '../session/storage.ts'

function describe(f: Frame) {
  const m = f.move
  if (!m) return 'Ouverture de la table'
  const subject =
    m.card != null
      ? actions[m.card][0]
      : m.item != null
        ? gear[m.item]
        : m.target != null
          ? heroes[f.party[m.target].h]
          : m.territory != null
            ? lands[m.territory]
            : ''
  return [heroes[f.party[m.actor].h], m.text, subject].filter(Boolean).join(' ')
}
export function Chronicle({ v }: { v: View }) {
  const [full, set] = useState(true)
  return (
    <>
      <div className="line">
        <h3>Chronique</h3>
        <button onClick={() => set(!full)}>
          {full ? 'Journal' : 'Décisions'}
        </button>
      </div>
      <ol>
        {full && v.timeline
          ? [...v.timeline].reverse().map((f) => (
              <li key={f.rev}>
                <b>M{f.round}</b>{' '}
                {f.move && v.ps[f.move.actor]?.bot && <strong>IA · </strong>}
                {describe(f)}
                {f.move?.detail && <small>{f.move.detail}</small>}
                {f.move?.kind === 'roll' && (
                  <small>{f.dice?.map((d) => d.join(' + ')).join(' / ')}</small>
                )}
              </li>
            ))
          : v.log.map((msg, i) => <li key={i}>{msg}</li>)}
      </ol>
    </>
  )
}
export function Replay({ frames }: { frames: Frame[] }) {
  const [index, seek] = useState(0),
    [speed, rate] = useState(1),
    [playing, play] = useState(false)
  const f = frames[index],
    m = f.move
  useEffect(() => {
    if (!playing) return
    if (index >= frames.length - 1) {
      play(false)
      return
    }
    const id = setTimeout(() => seek(index + 1), 1400 / speed)
    return () => clearTimeout(id)
  }, [index, speed, playing, frames.length])
  function go(i: number) {
    play(false)
    seek(i)
  }
  return (
    <section className="replay box">
      <div className="line">
        <h2>
          Manche {f.round} · {heroes[f.party[f.turn].h]}
        </h2>
        <small>
          Décision {index + 1} / {frames.length}
        </small>
      </div>
      <input
        aria-label="Position de lecture"
        type="range"
        min={0}
        max={frames.length - 1}
        value={index}
        onChange={(e) => go(+e.target.value)}
      />
      <div className="row">
        <button disabled={!index} onClick={() => go(index - 1)}>
          Précédente
        </button>
        <button
          className="gold"
          onClick={() => {
            if (index === frames.length - 1) seek(0)
            play(!playing)
          }}
        >
          {playing ? (
            <>
              <Pause size={16} /> Suspendre
            </>
          ) : (
            <>
              <Play size={16} /> Lire
            </>
          )}
        </button>
        <button
          disabled={index === frames.length - 1}
          onClick={() => go(index + 1)}
        >
          Suivante
        </button>
        <select
          aria-label="Vitesse de lecture"
          value={speed}
          onChange={(e) => rate(+e.target.value)}
        >
          {[0.5, 1, 2, 4, 8].map((x) => (
            <option key={x} value={x}>
              × {x}
            </option>
          ))}
        </select>
        <select
          aria-label="Aller à la manche"
          value={f.round}
          onChange={(e) =>
            go(frames.findIndex((x) => x.round === +e.target.value))
          }
        >
          {[...new Set(frames.map((x) => x.round))].map((x) => (
            <option key={x} value={x}>
              Manche {x}
            </option>
          ))}
        </select>
      </div>
      <div className="memory" key={index}>
        {f.winner != null ? (
          <h2>
            <Crown /> {heroes[f.party[f.winner].h]} remporte la couronne
          </h2>
        ) : (
          <h3>{describe(f)}</h3>
        )}
        <p>{m?.detail}</p>
        {f.result && (
          <b className={f.result.total > f.result.threshold ? 'win' : 'loss'}>
            {f.result.total} {f.result.total > f.result.threshold ? '>' : '≤'}{' '}
            {f.result.threshold}
          </b>
        )}
        {m?.pacts && (
          <div className="row">
            {m.pacts.map((x) => (
              <b key={x.h}>
                {heroes[x.h]} · {x.betrayed ? 'Trahison' : 'Fidélité'}
              </b>
            ))}
          </div>
        )}
        <div className="row">
          {f.challenge != null && (
            <Card
              face={{
                type: 'challenge',
                card: challenge(Math.floor(f.challenge / 10), f.challenge % 10),
              }}
            />
          )}
          {m?.card != null && <Card face={{ type: 'action', id: m.card }} />}
          {m?.pactCard != null && (
            <Card face={{ type: 'action', id: m.pactCard }} />
          )}
          {m?.item != null && <Card face={{ type: 'gear', id: m.item }} />}
          {f.dice && (
            <b>Dés · {f.dice.map((d) => d.join(' + ')).join(' / ')}</b>
          )}
        </div>
      </div>
      <div className="row">
        {f.party.map((p, i) => (
          <div key={i} className={m?.actor === i ? 'focus' : ''}>
            <Portrait id={p.h} />
            <b>{heroes[p.h]}</b>
            <small>
              {p.gold} or · {p.count} ½ · {p.size} cartes
            </small>
            <small>{p.s.join(' / ')}</small>
            {p.eq.map((id) => (
              <small key={id}>{gear[id]}</small>
            ))}
          </div>
        ))}
      </div>
      <small>
        Marché ·{' '}
        {f.market.map((id) => (id == null ? 'Épuisé' : gear[id])).join(' / ')}
      </small>
      <p>
        {lands.map((name, i) => name + ' ' + f.stock[i]).join(' · ')} · Sac{' '}
        {f.bag}
      </p>
    </section>
  )
}
export function ReplayButton({ frames }: { frames?: Frame[] }) {
  const [open, toggle] = useState(false)
  const [saved] = useState(() => (frames ? null : load('replay', replay)))
  const list = frames ?? saved
  if (!list?.length) return null
  return (
    <>
      <button onClick={() => toggle(!open)}>
        {open
          ? 'Fermer la lecture'
          : frames
            ? 'Revoir la partie'
            : 'Revoir la dernière partie'}
      </button>
      {open && (
        <PreviewProvider>
          <Replay frames={list} />
        </PreviewProvider>
      )}
    </>
  )
}
