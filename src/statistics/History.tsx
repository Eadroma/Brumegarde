import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import {
  actions,
  heroes,
  creatures,
  lands,
  challenge,
} from '../../engine/rules.mts'
import { mainLabels, totals, type Mode, type Result } from './results.mts'
import {
  readResults,
  clearResults,
  subscribe,
  subscribeReplay,
  waitingForReplay,
} from './database.ts'
import '../styles/history.css'

const duration = (s: number) => Math.floor(s / 60) + ' min ' + (s % 60) + ' s'
const date = new Intl.DateTimeFormat('fr-FR', {
  dateStyle: 'short',
  timeStyle: 'short',
})
const foes = creatures.flatMap((names, t) =>
  names.map((name, k) => ({
    id: t * 10 + k,
    name,
    t,
    boss: challenge(t, k).d === 4,
  })),
)
function Breakdown({ rows, pending }: { rows: Result[]; pending: boolean }) {
  const [all, expand] = useState(false)
  const stats = totals(rows)
  function encounter({ id, name }: (typeof foes)[number]) {
    const n = stats.attempts[id],
      won = stats.successes[id]
    const rate = n ? (won * 100) / n : 0
    return (
      <div key={id} className="encounter">
        <div>
          <span>{name}</span>
          <strong>
            {won}/{n} ·{' '}
            {n
              ? rate.toLocaleString('fr-FR', { maximumFractionDigits: 1 }) +
                ' %'
              : 'Non tenté'}
          </strong>
        </div>
        <div aria-hidden="true">
          <i style={{ width: rate + '%' }} />
        </div>
      </div>
    )
  }
  return (
    <>
      <section className="box ledger">
        <div className="averages">
          <div>
            Durée moyenne
            <b>{stats.mean === null ? '—' : duration(stats.mean)}</b>
          </div>
          <div>
            Parties terminées<b>{rows.length}</b>
          </div>
        </div>
        <p>
          Du début à la victoire, pauses et interruptions comprises. Abandons
          exclus.
        </p>
        {rows.length ? (
          <>
            <h2>{all ? 'Toutes les parties' : 'Dernières parties'}</h2>
            <table>
              <thead>
                <tr>
                  <th>Début</th>
                  <th>Vainqueur</th>
                  <th>Durée</th>
                </tr>
              </thead>
              <tbody>
                {rows.slice(0, all ? rows.length : 3).map((r) => (
                  <tr key={r.id ?? r.started}>
                    <td>{date.format(r.started)}</td>
                    <td>{heroes[r.winner]}</td>
                    <td>{duration(r.seconds)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {rows.length > 3 && (
              <button aria-expanded={all} onClick={() => expand(!all)}>
                {all ? 'Voir les trois dernières' : 'Voir toutes les parties'}
              </button>
            )}
          </>
        ) : pending ? null : (
          <p>Aucune partie terminée enregistrée dans ce mode.</p>
        )}
      </section>
      <div className="columns">
        <section className="box">
          <h2>Victoires par personnage</h2>
          {heroes
            .map((name, id) => ({ name, count: stats.wins[id] }))
            .sort((a, b) => b.count - a.count)
            .map(({ name, count }) => (
              <div className="tally" key={name}>
                {name}
                <strong>{count}</strong>
              </div>
            ))}
        </section>
        <section className="box">
          <h2>Actions principales</h2>
          <p>
            Toute la table, robots inclus. Chaque défi révélé compte, même sans
            lancer.
          </p>
          {mainLabels.map((name, i) => (
            <div className="tally" key={name}>
              {name}
              <strong>{stats.main[i]}</strong>
            </div>
          ))}
          <details>
            <summary>Cartes Action jouées</summary>
            {actions.map(([name], i) => (
              <div className="tally" key={i}>
                {name}
                <strong>{stats.cards[i]}</strong>
              </div>
            ))}
          </details>
        </section>
        <section className="box">
          <h2>Boss · défis légendaires</h2>
          <p>Réussites / tentatives · taux</p>
          {foes.filter((f) => f.boss).map(encounter)}
        </section>
        <section className="box">
          <h2>Autres défis</h2>
          <p>Réussites / tentatives · taux</p>
          {lands.map((land, t) => (
            <details key={land}>
              <summary>{land}</summary>
              {foes.filter((f) => !f.boss && f.t === t).map(encounter)}
            </details>
          ))}
        </section>
      </div>
      <p>
        Une tentative par lancer validé, même en duo. Le total final doit
        dépasser le seuil. Relances et refus ne créent aucune tentative
        supplémentaire.
      </p>
    </>
  )
}

export function History({
  initial,
  back,
  playing,
  lab,
}: {
  initial: Mode
  back: () => void
  playing: boolean
  lab: () => void
}) {
  const waiting = useSyncExternalStore(subscribeReplay, waitingForReplay)
  const [mode, select] = useState(initial)
  const pending =
    waiting && playing && initial === 'Réseau' && mode === 'Réseau'
  const [data, set] = useState<Result[] | null>()
  const title = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    title.current?.focus()
    let active = true
    function refresh() {
      void readResults()
        .then((rows) => {
          if (active) set(rows.sort((a, b) => b.started - a.started))
        })
        .catch(() => {
          if (active) set(null)
        })
    }
    refresh()
    const unsubscribe = subscribe(refresh)
    window.addEventListener('focus', refresh)
    return () => {
      active = false
      unsubscribe()
      window.removeEventListener('focus', refresh)
    }
  }, [])
  return (
    <main className="history">
      <div className="row">
        <button onClick={back}>
          ← {playing ? 'Retour à la table' : 'Retour au salon'}
        </button>
        <button onClick={lab}>Laboratoire et carnet</button>
      </div>
      <h1 ref={title} tabIndex={-1}>
        Statistiques
      </h1>
      <p>
        Historique personnel de ce navigateur. Seulement les parties jouées avec
        une relecture complète, hors simulations et spectateurs.
      </p>
      <div className="row" role="group" aria-label="Mode de jeu">
        {(['Solo', 'Réseau'] as const).map((m) => (
          <button
            key={m}
            className={m === mode ? 'gold' : ''}
            aria-pressed={m === mode}
            onClick={() => select(m)}
          >
            {m}
          </button>
        ))}
      </div>
      {pending && (
        <p className="box" role="status">
          Synchronisation en attente. La dernière victoire sera comptée après
          réception de la relecture complète. En cas de coupure, la reprise est
          automatique au retour de la connexion.
        </p>
      )}
      {data === null ? (
        <p role="status">
          Stockage indisponible. Impossible de consulter l’historique.
        </p>
      ) : data ? (
        <Breakdown
          pending={pending}
          key={mode}
          rows={data.filter((r) => r.mode === mode)}
        />
      ) : (
        <p>Lecture en cours…</p>
      )}
      {!!data?.length && (
        <button
          onClick={async () => {
            if (
              confirm(
                'Effacer les statistiques Solo et Réseau de ce navigateur ? Le carnet, les notes, les relectures et les sauvegardes seront conservés. Une clé par partie effacée empêchera son retour à la reprise.',
              )
            )
              try {
                await clearResults()
              } catch {
                set(null)
              }
          }}
        >
          Effacer les statistiques des deux modes
        </button>
      )}
    </main>
  )
}
