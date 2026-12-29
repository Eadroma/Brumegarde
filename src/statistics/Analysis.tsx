import { useState } from 'react'
import type { Report } from '../../engine/simulation.mts'
import { heroes, actions, gear, challenge } from '../../engine/rules.mts'
const rate = (a: number, b: number) =>
  b ? ((a * 100) / b).toFixed(1) + ' %' : '—'
export function Analysis({ r }: { r: Report }) {
  const [mode, set] = useState('alerts')
  const [which, choose] = useState('B'),
    [group, filter] = useState('a')
  if (!r.usage) return null
  const a = r.reference
  const metrics = (x: Report) =>
    [
      x.rounds,
      x.turns,
      x.statLoss,
      x.training,
      x.betrayals,
      x.refusals,
      x.firstWins * 100,
      ...x.buy,
      ...x.loss,
    ].map((n) => n / x.done)
  const before = a && metrics(a),
    after = metrics(r)
  const comparison = [
    'Manches',
    'Tours',
    'Points perdus',
    'Entraînements',
    'Trahisons',
    'Refus',
    'Premier joueur (%)',
    'Achats visibles',
    'Achats aveugles',
    'Achats sac',
    'Or perdu',
    'Actions perdues',
    'Objets perdus',
    'Moitiés perdues',
  ]
  const sample = which === 'A' && a ? a : r
  const equipment = group === 'e'
  const rows = sample.usage
    .map(([dealt, used, players, wins], i) => {
      // Borne inférieure de Wilson, indicative car les participations sont corrélées.
      const p = wins / players,
        z = 1.96
      const low =
        (p +
          (z * z) / (2 * players) -
          z * Math.sqrt((p * (1 - p) + (z * z) / (4 * players)) / players)) /
        (1 + (z * z) / players)
      const off = sample.config.variant?.excluded.includes(
        i < actions.length ? 'a' + i : 'e' + (i - actions.length),
      )
      const note = off
        ? 'Retirée'
        : dealt < 30
          ? 'Peu de données'
          : used / dealt < 0.1
            ? 'Peu jouée'
            : players >= 50 && low > 1 / r.config.n
              ? 'Victoires élevées'
              : ''
      return { dealt, used, players, wins, i, note }
    })
    .filter((x) => x.i >= actions.length === equipment)
    .filter(
      (x) =>
        mode === 'all' ||
        (mode === 'alerts' &&
          ['Peu jouée', 'Victoires élevées'].includes(x.note)) ||
        mode === x.note,
    )
  return (
    <>
      <p>
        Le premier joueur tiré aux dés gagne <b>{rate(r.firstWins, r.done)}</b>{' '}
        ({r.firstWins}/{r.done}). La référence à chances égales est de{' '}
        {rate(1, r.config.n)}.
      </p>
      {a && before && (
        <>
          <h3>Comparaison des variantes</h3>
          <p>
            A · {a.done} terminées, {a.failed} inachevées　 B · {r.done}{' '}
            terminées, {r.failed} inachevées
          </p>
          <table>
            <thead>
              <tr>
                <th>Par partie</th>
                <th>A</th>
                <th>B</th>
                <th>B − A</th>
              </tr>
            </thead>
            <tbody>
              {comparison.map((name, i) => (
                <tr key={i}>
                  <td>{name}</td>
                  {[before[i], after[i], after[i] - before[i]].map((x, j) => (
                    <td key={j}>{Number.isFinite(x) ? x.toFixed(2) : '—'}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
      <h3>Victoires par présence</h3>
      <div className="bars">
        {heroes.map((name, i) => (
          <div key={i}>
            <b>{name}</b>
            {(a ? [a, r] : [r]).map((s, j) => (
              <div className="meter" key={j}>
                <span>{a ? (j ? 'B' : 'A') : ''}</span>
                <div>
                  <i
                    style={{
                      width: (100 * s.won[i]) / (s.appear[i] || 1) + '%',
                    }}
                  />
                </div>
                {rate(s.won[i], s.appear[i])}
              </div>
            ))}
          </div>
        ))}
      </div>
      <details open>
        <summary>Cartes à examiner</summary>
        <div className="row">
          {a && (
            <select
              value={which}
              aria-label="Série à examiner"
              onChange={(e) => choose(e.target.value)}
            >
              <option>A</option>
              <option>B</option>
            </select>
          )}
          <select
            value={group}
            aria-label="Catégorie analysée"
            onChange={(e) => filter(e.target.value)}
          >
            <option value="a">Actions</option>
            {r.encounters && (
              <>
                <option value="e">Équipements</option>
                <option value="d">Défis</option>
              </>
            )}
          </select>
        </div>
        {group === 'd' ? (
          <>
            <p>
              Les défis révélés sans lancer sont comptés dans les refus. Un duo
              compte une seule fois.
            </p>
            <table>
              <thead>
                <tr>
                  <th>Défi</th>
                  <th>Tentatives / révélations</th>
                  <th>Réussites</th>
                  <th>Signal</th>
                </tr>
              </thead>
              <tbody>
                {sample.encounters.map(([n, t, s], i) => (
                  <tr key={i}>
                    <td>{challenge(Math.floor(i / 10), i % 10).name}</td>
                    <td>
                      {t} / {n}
                    </td>
                    <td>{rate(s, t)}</td>
                    <td>
                      {sample.config.variant?.excluded.includes('d' + i)
                        ? 'Retiré'
                        : n >= 30 && t / n < 0.5
                          ? 'Souvent refusé'
                          : t >= 30 && s / t < 0.1
                            ? 'Très difficile'
                            : t >= 30 && s / t > 0.9
                              ? 'Très facile'
                              : ''}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        ) : (
          <>
            <p>
              « Peu jouée » sous 10 % après 30 acquisitions. « Victoires élevées
              » si la borne basse de Wilson à 95 % dépasse 1/{r.config.n} après
              50 utilisateurs-parties. Un joueur compte une fois par modèle et
              par partie. Ces signaux dépendent des choix des robots et ne
              prouvent pas la puissance d’une carte.
            </p>
            <select
              aria-label="Filtre des cartes"
              value={mode}
              onChange={(e) => set(e.target.value)}
            >
              <option value="alerts">Signaux à vérifier</option>
              <option value="all">Tous les modèles</option>
              <option>Peu jouée</option>
              <option>Victoires élevées</option>
            </select>
            {rows.length ? (
              <table>
                <thead>
                  <tr>
                    <th>{equipment ? 'Objet' : 'Action'}</th>
                    <th>
                      {equipment
                        ? 'Installations / propositions'
                        : 'Utilisations / acquisitions'}
                    </th>
                    <th>Victoires / utilisateurs</th>
                    <th>Signal</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((x) => (
                    <tr key={x.i}>
                      <td>
                        {equipment
                          ? gear[x.i - actions.length]
                          : actions[x.i][0]}
                      </td>
                      <td>
                        {x.used}/{x.dealt} · {rate(x.used, x.dealt)}
                      </td>
                      <td>
                        {x.wins}/{x.players} · {rate(x.wins, x.players)}
                      </td>
                      <td>{x.note}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p>Aucun signal pour cet échantillon.</p>
            )}
          </>
        )}
      </details>
    </>
  )
}
