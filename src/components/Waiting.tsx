import { Crown } from 'lucide-react'
import { heroes } from '../../engine/rules.mts'
import type { Table } from '../session/useTable.ts'
import { Portrait } from './Portrait.tsx'

export function Waiting({ table: t }: { table: Table }) {
  const s = t.session!
  const origins =
    location.hostname === 'localhost' || location.hostname === '127.0.0.1'
      ? s.urls?.length
        ? s.urls
        : [location.origin]
      : [location.origin]
  const link = s.watchCode ? '/#table=' : '/?table='
  const url = origins[0] + link + s.code
  const mine = s.me ?? 0
  const ready = s.ready?.[mine]
  const seats = s.seats ?? []
  const free = heroes.filter(
    (_, h) => !seats.includes(h) && !s.bots?.includes(h),
  )
  return (
    <main className="waiting box">
      <Crown size={40} />
      <h1>Conseil des prétendants</h1>
      <p>Code privé de la table</p>
      <strong>{s.code}</strong>
      <p>
        Partage ce lien avec tes invités
        {s.watchCode ? '.' : ' sur le même réseau.'}
      </p>
      {origins.map((origin) => (
        <p key={origin}>
          <code>
            {origin}
            {link}
            {s.code}
          </code>
        </p>
      ))}
      <button
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(url)
          } catch {
            window.prompt('Copie ce lien', url)
          }
        }}
      >
        Copier le lien
      </button>
      <p>
        {s.n} places · {s.humans} humain{(s.humans ?? 2) > 1 ? 's' : ''} ·{' '}
        {(s.n ?? 6) - (s.humans ?? 2)} IA
      </p>
      {s.watchCode && (
        <p>
          Code spectateur après le départ · <code>{s.watchCode}</code>
        </p>
      )}
      <h2>
        {seats.length} / {s.humans} places humaines occupées
      </h2>
      <div className="seat-list">
        {Array.from({ length: s.humans ?? 2 }, (_, i) => {
          const h = seats[i]
          return (
            <div key={i}>
              {h != null ? (
                <>
                  <Portrait id={h} />
                  <b>
                    {heroes[h]}
                    {i === mine ? ' · Moi' : ''}
                  </b>
                  <small>
                    {s.absent?.includes(i)
                      ? 'Hors ligne'
                      : s.ready?.[i]
                        ? 'Prêt'
                        : 'En préparation'}
                  </small>
                  {mine === 0 && s.absent?.includes(i) && (
                    <button
                      disabled={t.busy}
                      onClick={() => t.send('release', { index: i })}
                    >
                      Libérer
                    </button>
                  )}
                </>
              ) : (
                <>Place {i + 1} · libre</>
              )}
            </div>
          )
        })}
      </div>
      {!!s.bots?.length && (
        <p>Réservés aux robots · {s.bots.map((id) => heroes[id]).join(', ')}</p>
      )}
      {seats.length < (s.humans ?? 2) && (
        <p>Personnages disponibles · {free.join(', ')}</p>
      )}
      <p>La partie commence dès que tout le monde est présent et prêt.</p>
      <div className="row">
        {s.ready && (
          <button
            className="gold"
            disabled={t.busy}
            onClick={() => t.send('ready')}
          >
            {ready ? 'Annuler ma confirmation' : 'Je suis prêt'}
          </button>
        )}
        {mine > 0 && (
          <button disabled={t.busy} onClick={() => t.send('leave')}>
            Libérer ma place
          </button>
        )}
        <button onClick={t.home}>Accueil</button>
      </div>
    </main>
  )
}
