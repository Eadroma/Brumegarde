import { gameState } from '../engine/validation.mts'
import { Waiting } from './components/Waiting.tsx'
import { Profiles } from './components/Profiles.tsx'
import { defaults as profiles } from '../engine/profiles.mts'
import { Tutorial } from './board/Tutorial.tsx'
import { ReplayButton } from './board/Chronicle.tsx'
import { useState } from 'react'
import { UsersRound, ChevronRight, Settings2, RotateCcw } from 'lucide-react'
import { heroes, stats, base, powers } from '../engine/rules.mts'
import { type Table, network } from './session/useTable.ts'
import { defaults, load, configValue, type Config } from './session/storage.ts'
import { BotPicker } from './components/BotPicker.tsx'
import { Portrait, colors } from './components/Portrait.tsx'
const races = ['Ogre', 'Slime', 'Gobelin', 'Squelette', 'Cyclope', 'Démon']
export function Lobby({ table: t }: { table: Table }) {
  const [hero, setHero] = useState(0),
    [n, setN] = useState(6),
    [code, setCode] = useState(
      () =>
        new URLSearchParams(location.hash.slice(1) || location.search)
          .get('table')
          ?.slice(0, 41)
          .toUpperCase() ?? '',
    ),
    [humans, setHumans] = useState(2)
  const [config, update] = useState<Config>(
    () => load('config', configValue) || defaults,
  )
  const [bots, setBots] = useState<number[]>([])
  const networkBots = bots.slice(0, n - humans)
  const saved = load('solo', gameState)
  if (t.session?.waiting) return <Waiting table={t} />
  return (
    <main className="lobby">
      <div className="ornament">Sans Foi ni Roi</div>
      <h1>Brumegarde</h1>
      <p>
        Un trône vacant. Cinq artefacts à réunir. À qui feras-tu confiance ?
      </p>
      <button
        type="submit"
        form="solo"
        className="gold launch"
        disabled={t.busy}
      >
        Jouer en solo · {heroes[hero]} et {n - 1} IA <ChevronRight size={18} />
      </button>
      <div className="roster">
        {heroes.map((name, id) => (
          <button
            type="button"
            className="hero"
            aria-pressed={id === hero}
            key={id}
            onClick={() => {
              setHero(id)
              setBots(bots.filter((h) => h !== id))
            }}
            style={{ '--tone': colors[id] } as React.CSSProperties}
          >
            <span>{races[id]}</span>
            <Portrait id={id} />
            <b>{name}</b>
          </button>
        ))}
      </div>
      <div className="box setup">
        <div className="profile">
          <div className="line">
            <h2>{heroes[hero]}</h2>
            <i>{races[hero]}</i>
          </div>
          <div className="stats">
            {stats.map((s, i) => (
              <div key={s}>
                {s}
                <b>{base[hero][i]}</b>
              </div>
            ))}
          </div>
          {powers[hero].split('Ultime · ').map((text, j) => (
            <p key={j}>
              {j === 1 && <b>Ultime · </b>}
              {text}
            </p>
          ))}
        </div>
        <form
          id="solo"
          onSubmit={(e) => {
            e.preventDefault()
            if (
              !saved ||
              saved.phase === 'won' ||
              confirm('Remplacer la partie solo enregistrée ?')
            )
              t.start(hero, n, config, bots)
          }}
        >
          <div className="line">
            <b>
              <UsersRound size={17} /> Places à table
            </b>
            <div className="seats">
              {[3, 4, 5, 6].map((k) => (
                <button
                  type="button"
                  key={k}
                  onClick={() => {
                    setN(k)
                    setHumans(Math.min(k, humans))
                    setBots(k === 6 ? [] : bots.slice(0, k - 1))
                  }}
                  aria-pressed={n === k}
                >
                  {k}
                </button>
              ))}
            </div>
          </div>
          {n < 6 && (
            <BotPicker
              hero={hero}
              limit={n - 1}
              bots={bots}
              onChange={setBots}
            />
          )}
          <Profiles
            hero={hero}
            values={config.profiles ?? profiles}
            update={(values) => update({ ...config, profiles: values })}
          />
          <button className="gold fill" disabled={t.busy}>
            Jouer contre {n - 1} IA <ChevronRight size={18} />
          </button>
          {saved && (
            <button type="button" className="fill" onClick={t.resume}>
              <RotateCcw size={15} /> Reprendre le solo
            </button>
          )}
          <details>
            <summary>
              <Settings2 size={15} /> Paramètres de test
            </summary>
            <label>
              Graine
              <input
                type="number"
                min="0"
                max="4294967295"
                placeholder="Aléatoire"
                value={config.seed}
                onChange={(e) => update({ ...config, seed: e.target.value })}
              />
            </label>
            <label>
              Sac
              <select
                value={config.price}
                onChange={(e) => update({ ...config, price: +e.target.value })}
              >
                {[6, 8, 10, 12].map((x) => (
                  <option key={x} value={x}>
                    {x} or
                  </option>
                ))}
              </select>
            </label>
            <label>
              Trahison à 25 %
              <input
                type="checkbox"
                checked={config.fixed}
                onChange={(e) => update({ ...config, fixed: e.target.checked })}
              />
            </label>
          </details>
        </form>
      </div>
      <div className="row watch">
        <button disabled={t.busy} onClick={() => t.watch(n, config)}>
          Observer {n} robots
        </button>
      </div>
      <Tutorial /> <ReplayButton />
      {network ? (
        <div className="row join">
          <div className="network-bots">
            <h2>Table privée</h2>
            <label>
              Joueurs humains{' '}
              <select
                aria-label="Joueurs humains"
                value={humans}
                onChange={(e) => setHumans(+e.target.value)}
              >
                {Array.from({ length: n }, (_, i) => (
                  <option key={i} value={i + 1}>
                    {i + 1}
                  </option>
                ))}
              </select>
            </label>
            <p>
              {n} places · {humans} humain{humans > 1 ? 's' : ''} · {n - humans}{' '}
              IA
            </p>
            {n > humans && (
              <p>
                Robots retenus ·{' '}
                {networkBots.map((id) => heroes[id]).join(', ')}{' '}
                {networkBots.length < n - humans &&
                  n - humans - networkBots.length + ' au hasard'}
              </p>
            )}
            {bots.length > networkBots.length && (
              <p>Les derniers choix laissent leur place aux invités.</p>
            )}
            <button
              className="gold"
              disabled={t.busy}
              onClick={() =>
                t.send('create', {
                  hero,
                  n,
                  humans,
                  bots: networkBots,
                  profiles: config.profiles ?? profiles,
                })
              }
            >
              {humans === 2
                ? 'Créer une table à deux'
                : 'Créer une table à ' + humans}
            </button>
            <p>
              Pour rejoindre, choisis ton personnage en haut puis utilise le
              code de l’hôte.
            </p>
          </div>
          <button
            disabled={t.busy || !code}
            onClick={() => t.send('watch', { code: code.trim() })}
          >
            Observer par code
          </button>
          <input
            value={code}
            aria-label="Code de table"
            maxLength={41}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="Code privé"
          />
          <button
            disabled={t.busy || !code}
            onClick={() => t.send('join', { hero, code: code.trim() })}
          >
            Rejoindre
          </button>
          {t.canRestore && (
            <button onClick={t.restore}>Retrouver ma table</button>
          )}
        </div>
      ) : (
        <p className="muted">
          Pour jouer en réseau, lance scripts/Jouer.sh sur le PC hôte.
        </p>
      )}
      <footer className="row">
        <a href="./LICENSE.txt" target="_blank" rel="noreferrer">
          Licence du jeu
        </a>
        <a href="./THIRD-PARTY.txt" target="_blank" rel="noreferrer">
          Crédits et licences tierces
        </a>
      </footer>
    </main>
  )
}
