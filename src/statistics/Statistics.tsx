import { Notebook } from './Notebook.tsx'
import { Editor, fresh } from './Editor.tsx'
import { Analysis } from './Analysis.tsx'
import { standard, problem } from '../../engine/variants.mts'
import { useState } from 'react'
import { heroes, levels } from '../../engine/rules.mts'
import {
  csv,
  difficulty,
  type Report,
  type Config,
} from '../../engine/simulation.mts'
import { download } from '../session/storage.ts'
import { useSimulations } from './useSimulations.ts'
const plans = [
  'mixte',
  'table découverte',
  'table normale',
  'table experte',
  'pacte fixe',
  'uniforme',
  'sac',
  'entraînement',
  'équipement',
  'solo',
  'alliance',
  'échec',
]
const pct = (x: number, n: number) =>
  n ? ((100 * x) / n).toFixed(1) + ' %' : '—'
const avg = (x: number, n: number) => (n ? (x / n).toFixed(2) : '—')
const initial: Config = {
  n: 4,
  runs: 300,
  seed: 1001,
  prices: { bag: 8, market: 7, blind: 6 },
  plan: 'mixte',
}
function Results({ r }: { r: Report }) {
  const [hero, filter] = useState('')
  const stats = [
    'Manches',
    'Tours',
    'Refus',
    'Trahisons',
    'Égalités',
    'Excédents',
    'Pénuries',
    'Économies Grobalde',
    'Or de recyclage',
    'Points permanents perdus',
    'Entraînements',
    'Achats visibles',
    'À l’aveugle',
    'Sac',
    'Or perdu',
    'Actions perdues',
    'Objets perdus',
    'Moitiés perdues',
  ]
  const totals = [
    r.rounds,
    r.turns,
    r.refusals,
    r.betrayals,
    r.ties,
    r.excess,
    r.shortage,
    r.gro,
    r.recycled,
    r.statLoss,
    r.training,
    ...r.buy,
    ...r.loss,
  ]
  return (
    <section className="box">
      <div className="line">
        <h2>
          {r.reference ? 'B · ' : ''}
          {r.done} parties terminées · {r.config.n} joueurs · {r.config.plan}
        </h2>
        <button
          onClick={() =>
            download(
              'simulation-' + r.config.seed + '.csv',
              csv(r).replace(/^\ufeff/, ''),
            )
          }
        >
          Exporter CSV
        </button>
      </div>
      <p>
        {r.attempts} / {r.config.runs} simulées · {r.failed} sans vainqueur
        exclues · Siège 1 gagne {pct(r.seatWins, r.done)}{' '}
        {r.stopped && ' · Série arrêtée'}
      </p>
      <progress value={r.attempts} max={r.config.runs} />
      <Analysis r={r} />
      <h3>Moyennes par partie {r.reference ? '· B' : ''}</h3>
      <div className="stats">
        {stats.map((s, i) => (
          <div key={s}>
            {s}
            <b>{avg(totals[i], r.done)}</b>
          </div>
        ))}
      </div>
      <h3>Actions principales</h3>
      <div className="stats">
        {['Défi', 'Travail', 'Entraînement', 'Pioche'].map((name, i) => {
          const total = r.mainActions.reduce((a, b) => a + b, 0)
          return (
            <div key={name}>
              {name}
              <b>
                {r.mainActions[i]} ·{' '}
                {total ? ((100 * r.mainActions[i]) / total).toFixed(1) : '0'} %
              </b>
            </div>
          )
        })}
      </div>
      <div className="breakdown">
        <table>
          <thead>
            <tr>
              <th>Monstre</th>
              <th>Victoires / parties</th>
              <th>Taux</th>
            </tr>
          </thead>
          <tbody>
            {heroes.map((h, i) => (
              <tr key={h}>
                <td>{h}</td>
                <td>
                  {r.won[i]} / {r.appear[i]}
                </td>
                <td>{pct(r.won[i], r.appear[i])}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <table>
          <thead>
            <tr>
              <th>
                <select
                  aria-label="Défis par monstre"
                  value={hero}
                  onChange={(e) => filter(e.target.value)}
                >
                  <option value="">Tous</option>
                  {heroes.map((h) => (
                    <option key={h}>{h}</option>
                  ))}
                </select>
              </th>
              <th>Solo</th>
              <th>Duo</th>
            </tr>
          </thead>
          <tbody>
            {difficulty(r, hero).map((pair, i) => (
              <tr key={i}>
                <td>{levels[i]}</td>
                {pair.map(([n, x], j) => (
                  <td key={j}>
                    {pct(x, n)} ({n})
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
export function Statistics() {
  const sim = useSimulations()
  const [c, update] = useState(initial)
  const issue =
    problem(c.variant ?? standard(), c.n) ||
    (c.compare && problem(c.compare.variant, c.n))
  const idle = sim.status === 'idle'
  return (
    <main className="lab">
      <h1>Laboratoire d’équilibrage</h1>
      <Notebook report={sim.report} />
      <p>
        Les robots jouent sans délai. À graine identique, varie un seul réglage
        pour comparer les résultats. Le scénario « échec » place Grobalde au
        premier siège.
      </p>
      <form
        className="box"
        onSubmit={(e) => {
          e.preventDefault()
          if (!issue) sim.start(c)
        }}
      >
        <fieldset disabled={!idle} className="row">
          <label>
            Joueurs
            <select
              value={c.n}
              onChange={(e) => update({ ...c, n: +e.target.value })}
            >
              {[3, 4, 5, 6].map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>
          <label>
            Stratégie
            <select
              value={c.plan}
              onChange={(e) => update({ ...c, plan: e.target.value })}
            >
              {plans.map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
          <label>
            Parties par version
            <input
              required
              type="number"
              min="1"
              max="10000"
              value={c.runs}
              onChange={(e) => update({ ...c, runs: +e.target.value })}
            />
          </label>
          <label>
            Graine
            <input
              required
              type="number"
              min="0"
              max="4294967295"
              value={c.seed}
              onChange={(e) => update({ ...c, seed: +e.target.value })}
            />
          </label>
          <label className="compare">
            <input
              type="checkbox"
              checked={!!c.compare}
              onChange={(e) =>
                update({
                  ...c,
                  compare: e.target.checked ? fresh() : undefined,
                })
              }
            />{' '}
            Comparer A et B
          </label>
        </fieldset>
        <fieldset disabled={!idle}>
          {c.compare && (
            <details>
              <summary>A · Référence personnalisable</summary>
              <Editor
                data={c.compare}
                change={(compare) => update({ ...c, compare })}
              />
            </details>
          )}
          <h3>{c.compare ? 'B · Variante' : 'Réglages expérimentaux'}</h3>
          <Editor
            data={{ prices: c.prices, variant: c.variant ?? standard() }}
            change={(data) => update({ ...c, ...data })}
          />
          {issue && <p role="status">{issue}</p>}
          <button disabled={!!issue} className="gold">
            Simuler
          </button>
        </fieldset>
        {!idle && (
          <div className="row">
            <button type="button" onClick={sim.toggle}>
              {sim.status === 'running' ? 'Suspendre' : 'Continuer'}
            </button>
            <button type="button" onClick={sim.finish}>
              Arrêter
            </button>
          </div>
        )}
      </form>
      {sim.error && <p role="status">{sim.error}</p>}
      {sim.report && <Results r={sim.report} />}
      {sim.history.length > 0 && (
        <section className="box">
          <h2>Dernières séries</h2>
          {sim.history.map((r, i) => (
            <button
              className="fill"
              disabled={!idle}
              key={i}
              onClick={() => {
                sim.display(r)
                update(r.config)
              }}
            >
              {r.reference ? 'A/B · ' : ''}
              {r.config.n} joueurs · {r.config.plan} · graine {r.config.seed} ·
              sac / visible / aveugle{' '}
              {Object.values(r.config.prices).join(' / ')} · {r.done} parties ·{' '}
              {avg(r.rounds, r.done)} manches · siège 1{' '}
              {pct(r.seatWins, r.done)}
            </button>
          ))}
        </section>
      )}
    </main>
  )
}
