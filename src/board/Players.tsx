import { PlayerProfile, useProfiles } from './PlayerProfile.tsx'
import { Coin, Relic } from './Pieces.tsx'
import { Crown, Layers, Gem } from 'lucide-react'
import {
  gems,
  stats,
  equipped,
  powers,
  actions,
  equipName,
  type Player,
  type View,
} from '../../engine/rules.mts'
import { Portrait } from '../components/Portrait.tsx'
import { Card } from '../components/Cards.tsx'
export function Relics({ p }: { p: Player }) {
  return (
    <div className="relics">
      {p.r?.map((x, i) => (
        <div
          key={i}
          title={gems[i] + ' · ' + x + ' moitié(s)'}
          className={
            'zone' + i + (x >= 2 ? ' full' : x === 1 ? ' half' : ' vacant')
          }
        >
          <div>
            <Relic id={i} />
          </div>
          <small>{gems[i]}</small>
          <b>{x === 3 ? '◆ + ½' : x === 2 ? '◆' : x ? '½' : '–'}</b>
        </div>
      ))}
    </div>
  )
}
export function Players({ v }: { v: View }) {
  const profiles = useProfiles()
  return (
    <section ref={profiles.seats} className="players">
      {v.ps.map((p) => (
        <details
          key={p.i}
          data-seat={p.i}
          open={profiles.open === p.i}
          onPointerEnter={(e) => {
            if (e.pointerType === 'mouse' && p.i !== v.me) profiles.hover(p.i)
          }}
          onPointerLeave={(e) => {
            if (e.pointerType === 'mouse') profiles.hover(null)
          }}
          className={
            (v.turn === p.i ? 'active ' : '') +
            (p.i === v.actor ? 'deciding' : '')
          }
        >
          <summary
            aria-expanded={profiles.open === p.i}
            onClick={(e) => {
              e.preventDefault()
              profiles.toggle(p.i)
            }}
          >
            {p.i === v.turn && (
              <i className="turn-seal" aria-label="Tour en cours">
                ◆
              </i>
            )}
            <Portrait id={p.h} />
            {p.i === v.first && (
              <Crown
                className="first-crown"
                aria-label="Premier joueur"
                size={18}
              />
            )}
            <i aria-hidden="true" className="hidden-hand">
              {Array.from({ length: p.size }, (_, j) => (
                <i
                  key={j}
                  style={{ rotate: (j - (p.size - 1) / 2) * 10 + 'deg' }}
                />
              ))}
            </i>
            <span>
              <b>{p.name}</b>{' '}
              <small>{p.i === v.me ? 'Moi' : p.bot ? 'IA' : 'Joueur'}</small>
              <span className="counts">
                <Coin />
                <b key={p.gold}>{p.gold}</b>
                <Gem size={14} />
                {p.count}
                <Layers size={14} />
                {p.size}
              </span>
            </span>
          </summary>
          {profiles.open === p.i && (
            <PlayerProfile p={p} close={profiles.close} />
          )}
          {p.sabotage && (
            <small className="curse">
              {actions[p.sabotage.id][0]} ×{p.sabotage.left}
            </small>
          )}
        </details>
      ))}
    </section>
  )
}
export function PlayerMat({ p }: { p: Player }) {
  return (
    <aside className="mat box">
      <div className="line owner">
        <Portrait id={p.h} />
        <h2>{p.name}</h2>
        <strong className="coins">
          <Coin />
          {p.gold}
        </strong>
      </div>
      <Relics p={p} />
      <div className="attributes">
        {stats.map((s, j) => (
          <div key={j} className="line">
            <span>{s}</span>
            <span className={'track track' + j} aria-hidden="true">
              {Array.from({ length: 7 }, (_, step) => (
                <i className={step + 1 === p.s[j] ? 'peg' : ''} key={step} />
              ))}
            </span>
            <span>
              {p.s[j] !== equipped(p, j) && (
                <small>
                  {p.s[j]} + {equipped(p, j) - p.s[j]}　
                </small>
              )}
              <b>{equipped(p, j)}</b>
            </span>
          </div>
        ))}
      </div>
      <details>
        <summary>
          Pouvoirs · {p.used ? 'ultime utilisé' : 'ultime prêt'}
        </summary>
        <p>{powers[p.h]}</p>
        <small>Ultime {p.used ? 'utilisé' : 'disponible'}</small>
      </details>
      <details className="aids">
        <summary>Fiche et mémo</summary>
        <div className="row">
          <Card face={{ type: 'memo', id: p.h }} />
          <Card face={{ type: 'memo', id: -1 }} />
        </div>
        <small>
          Tarifs de référence. Les remises et réglages de test figurent au
          marché.
        </small>
      </details>
      <h3>Équipement</h3>
      <div className="row">
        {[0, 1].map((i) =>
          p.eq[i] != null ? (
            <Card
              key={'eq' + p.eq[i]}
              face={{ type: 'gear', id: p.eq[i] }}
              caption={p.disabled.includes(p.eq[i]) ? 'Désactivé' : undefined}
            />
          ) : (
            <div className="slot" key={i}>
              Vide
            </div>
          ),
        )}
      </div>
      {p.pending.map((x) => (
        <small key={x}>En attente · {equipName(x)}</small>
      ))}
    </aside>
  )
}
