import { trackReplay } from './database.ts'
import { useState, useEffect } from 'react'
import { heroes, actions, type View } from '../../engine/rules.mts'
import type { Report } from '../../engine/simulation.mts'
import { download, load, save, textValue } from '../session/storage.ts'
import { colors } from '../components/Portrait.tsx'
import { records, matchId, type RecordSummary } from './records.ts'

export function Notes({ id, round }: { id: string; round: number }) {
  const key = 'notes-' + id
  const [value, set] = useState(() => load(key, textValue) ?? '')
  const [error, warn] = useState(false)
  function write(text: string) {
    set(text)
    warn(!save(key, text))
  }
  return (
    <div className="notes">
      <label>
        Notes privées · sur cet appareil
        <textarea
          rows={3}
          value={value}
          onChange={(e) => write(e.target.value)}
        />
      </label>
      <button onClick={() => write(value + '\nManche ' + round + ' · ')}>
        Ajouter la manche
      </button>
      {error && (
        <p role="alert">Stockage plein. Copie tes notes avant de fermer.</p>
      )}
    </div>
  )
}
export function LiveNotes({ v }: { v: View }) {
  useEffect(() => {
    trackReplay(
      v.me >= 0 && v.phase === 'won' && !v.timeline && v.started
        ? (v.matchId ?? v.started)
        : undefined,
    )
  }, [v])
  return v.me >= 0 && v.started ? (
    <Notes key={matchId(v)} id={matchId(v)} round={v.round} />
  ) : null
}
const duration = (s: number) => Math.floor(s / 60) + ' min ' + (s % 60) + ' s'
function Trend({ r }: { r: RecordSummary }) {
  const [metric, choose] = useState(0)
  const series = r.players.map((_, j) =>
    r.points.map((row) => row[2 + j * 3 + metric]),
  )
  const max = series.reduce(
    (acc, s) => s.reduce((a, b) => Math.max(a, b), acc),
    1,
  )
  const units = [
    'Or',
    'Somme des statistiques',
    'Demi-artefacts',
    'Durée des tours (s)',
  ]
  return (
    <>
      <div className="row">
        {units.map((label, j) => (
          <button key={j} aria-pressed={metric === j} onClick={() => choose(j)}>
            {label}
          </button>
        ))}
      </div>
      <svg
        className="trend"
        viewBox="0 0 640 164"
        role="img"
        aria-label={units[metric] + ' par tour'}
      >
        {[0, 0.5, 1].map((t) => (
          <g key={t}>
            <text x="0" y={152 - t * 136} fill="currentColor">
              {max * t}
            </text>
            <path d={'M40 ' + (148 - t * 136) + 'h590'} stroke="#ffffff30" />
          </g>
        ))}
        {series.map(
          (values, j) =>
            (metric !== 3 || !j) && (
              <polyline
                key={j}
                stroke={metric === 3 ? '#edc473' : colors[r.players[j]]}
                fill="none"
                strokeWidth="2"
                points={values
                  .map(
                    (y, i) =>
                      40 +
                      (590 * i) / Math.max(1, values.length - 1) +
                      ',' +
                      (148 - (136 * y) / max),
                  )
                  .join(' ')}
              />
            ),
        )}
      </svg>
      <div className="line">
        <small>Départ</small>
        <small>Tour {r.turns}</small>
      </div>
      {metric !== 3 && (
        <div className="row">
          {r.players.map((h, j) => (
            <b key={h} style={{ color: colors[h] }}>
              {heroes[h]} · {series[j].at(-1)}
            </b>
          ))}
        </div>
      )}
    </>
  )
}
export function Notebook({ report }: { report?: Report }) {
  const [all, set] = useState(records)
  const [id, select] = useState('')
  useEffect(() => {
    const refresh = () => {
      set(records())
      select('')
    }
    window.addEventListener('brume-record', refresh)
    return () => window.removeEventListener('brume-record', refresh)
  }, [])
  const r = all.find((x) => x.id === id) ?? all[0]
  if (!r)
    return (
      <p>
        Ton carnet se remplira après ta première partie terminée en solo ou en
        réseau.
      </p>
    )
  const same = all.filter((x) => x.players.length === r.players.length)
  const comparable =
    report?.done && report.config.n === r.players.length ? report : null
  const uses = new Map<number, number>()
  for (const x of same)
    for (const card of x.cards) uses.set(card, (uses.get(card) ?? 0) + 1)
  return (
    <details className="box notebook">
      <summary>Mon carnet de parties · {all.length}</summary>
      <p>Parties avec au moins un humain, enregistrées dans ce navigateur.</p>
      <select
        aria-label="Partie enregistrée"
        value={r.id}
        onChange={(e) => select(e.target.value)}
      >
        {all.map((x) => (
          <option key={x.id} value={x.id}>
            {new Date(x.date).toLocaleString('fr')} · {heroes[x.winner]} ·{' '}
            {x.players.length} places
          </option>
        ))}
      </select>
      <h2>
        {heroes[r.winner]} · {r.rounds} manches · {duration(r.seconds)}
      </h2>
      <p>
        {r.humans} humain(s) · Tour moyen{' '}
        {Math.round(r.seconds / Math.max(1, r.turns))} s · Plus long{' '}
        {duration(r.longest)} · Pauses comprises
      </p>
      <Trend r={r} />
      <h3>Décisions de 30 secondes ou plus · les cinq plus longues</h3>
      {r.waits.length ? (
        r.waits.map((w, i) => (
          <p key={i}>
            Manche {w.round} · {heroes[w.h]} {w.action} · {duration(w.seconds)}
          </p>
        ))
      ) : (
        <p>Aucune attente relevée.</p>
      )}
      <Notes key={r.id} id={r.id} round={r.rounds} />
      <h3>Comparaison à {r.players.length} places</h3>
      <p>
        {same.length} parties jouées ·{' '}
        {(same.reduce((a, b) => a + b.rounds, 0) / same.length).toFixed(1)}{' '}
        manches en moyenne.{' '}
        {comparable
          ? comparable.done +
            ' simulations · ' +
            (comparable.rounds / comparable.done).toFixed(1) +
            ' manches en moyenne.'
          : 'Lance une simulation de même taille pour comparer les résultats.'}
      </p>
      <table>
        <thead>
          <tr>
            <th>Personnage</th>
            <th>Victoires / présences jouées</th>
            <th>Simulées</th>
          </tr>
        </thead>
        <tbody>
          {heroes.map((name, h) => (
            <tr key={name}>
              <td>{name}</td>
              <td>
                {same.filter((x) => x.winner === h).length} /{' '}
                {same.filter((x) => x.players.includes(h)).length}
              </td>
              <td>
                {comparable
                  ? comparable.won[h] + ' / ' + comparable.appear[h]
                  : '—'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p>
        Actions les plus jouées ·{' '}
        {[...uses]
          .sort((a, b) => b[1] - a[1])
          .slice(0, 5)
          .map(([id, n]) => actions[id][0] + ' × ' + n)
          .join(' · ') || 'Aucune'}
      </p>
      <button
        onClick={() =>
          download(
            'carnet-v18.json',
            JSON.stringify(
              all.map((x) => ({
                ...x,
                notes: load('notes-' + x.id, textValue),
              })),
            ),
          )
        }
      >
        Exporter mon carnet avec mes notes
      </button>
    </details>
  )
}
