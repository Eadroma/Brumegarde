import { Pouch, Relic } from './Pieces.tsx'
import { ActionArt } from './ActionArt.tsx'
import { useState } from 'react'
import {
  Swords,
  Dices,
  Heart,
  ArrowRight,
  Handshake,
  Sparkles,
  Shield,
} from 'lucide-react'
import {
  gems,
  cards,
  actions,
  type View,
  type Option,
} from '../../engine/rules.mts'
import { Card } from '../components/Cards.tsx'
export type Decisions = { v: View; choose: (index: number) => void }
type Indexed = Option & { index: number }
const sideOptions = ['recover', 'peek', 'recycle', 'offer', 'retire']
const special = ['card', 'block', 'challenge', 'buy', ...sideOptions]
const symbols = {
  pact: Heart,
  roll: Dices,
  invite: Handshake,
  solo: Swords,
  finish: ArrowRight,
  skip: ArrowRight,
}
const indexed = (v: View) => v.options.map((o, index) => ({ ...o, index }))
function Decision({ v, choose, option: o }: Decisions & { option: Indexed }) {
  const play = () => choose(o.index)
  const k = o.kind
  if (k === 'remove' || k === 'targetItem') {
    const id = (k === 'remove' ? v.ps[v.me].eq : v.targetEquipment)[Number(o.x)]
    return (
      <Card
        face={{ type: 'gear', id }}
        caption={k === 'remove' ? 'Défausser' : 'Cibler'}
        onPlay={play}
      />
    )
  }
  const label = {
    select: 'Garder',
    drop: 'Défausser',
    mirror: 'Défausser',
    memory: 'Récupérer',
    recover: 'Récupérer',
  }[k]
  if (label)
    return (
      <Card
        face={{
          type: 'action',
          id:
            k === 'memory' || k === 'recover'
              ? Number(o.x)
              : cards.indexOf(o.label),
        }}
        caption={label}
        onPlay={play}
      />
    )
  const Icon =
    k === 'pact' && o.x === 1
      ? Swords
      : symbols[k as keyof typeof symbols] || Sparkles
  const primary = [
    'roll',
    'skip',
    'finish',
    'confirm',
    'second',
    'install',
    'yes',
  ].includes(k)
  const [title, ...detail] = (
    k === 'reroll' ? 'Chance insolente · ' + o.label : o.label
  ).split(' · ')
  return (
    <button className={'choice ' + (primary ? 'gold ' : '') + k} onClick={play}>
      {k === 'bag' ? (
        <Pouch paint="purchase" />
      ) : k === 'blind' ? (
        <i className="mystery-deck" aria-hidden="true">
          <Shield />
        </i>
      ) : k === 'work' || k === 'draw' ? (
        <ActionArt kind={k} />
      ) : (
        <Icon size={20} />
      )}
      <span>
        {title}
        {detail.length > 0 && <small>{detail.join(' · ')}</small>}
        {k === 'draw' && <small>Garde 1 sur 2</small>}
      </span>
    </button>
  )
}
function Swindle({ v, choose }: Decisions) {
  const [take, select] = useState<number>()
  const opts = indexed(v).filter((o) => o.kind === 'swindle')
  return (
    <>
      <p>Choisis la moitié à recevoir.</p>
      <div className="choices">
        {Array.from(new Set(opts.map((o) => Number(o.x)))).map((id) => (
          <button
            className="choice"
            key={id}
            aria-pressed={id === take}
            onClick={() => select(id)}
          >
            <Relic id={id} />
            {gems[id]}
          </button>
        ))}
      </div>
      {take !== undefined && (
        <>
          <p>Choisis celle à céder pour conclure l’échange.</p>
          <div className="choices">
            {opts
              .filter((o) => o.x === take)
              .map((o) => (
                <button
                  key={o.index}
                  className="choice"
                  onClick={() => choose(o.index)}
                >
                  <Relic id={Number(o.y)} />
                  {gems[Number(o.y)]}
                </button>
              ))}
          </div>
        </>
      )}
    </>
  )
}
export function Choices({ v, choose }: Decisions) {
  const [training, toggle] = useState(false)
  if (v.phase === 'swindle' && v.options.length)
    return <Swindle v={v} choose={choose} />
  const choices = indexed(v)
  const train = choices.filter((o) => o.kind === 'train')
  const other = choices.filter(
    (o) => o.kind !== 'train' && !special.includes(o.kind),
  )
  return (
    <>
      <div className="choices">
        {other.map((o) => (
          <Decision key={o.index} option={o} v={v} choose={choose} />
        ))}
        {train.length > 0 && (
          <button
            className="choice train"
            aria-expanded={training}
            onClick={() => toggle(!training)}
          >
            <ActionArt kind="train" />
            <span>
              S’entraîner<small>{train[0].label.split(' · ')[1]}</small>
            </span>
          </button>
        )}
      </div>
      {training && (
        <div className="choices">
          {train.map((o) => (
            <button
              className="choice"
              key={o.index}
              onClick={() => choose(o.index)}
            >
              {o.label.split(' · ')[0]}
            </button>
          ))}
        </div>
      )}
      {sideOptions.map((kind) => {
        const group = choices.filter((o) => o.kind === kind)
        if (!group.length) return null
        return (
          <details key={kind}>
            <summary>
              {
                {
                  offer: 'Proposer un échange',
                  retire: 'Retirer un équipement',
                  peek: 'Boussole enchantée',
                  recycle: 'Recyclage de Valéran',
                  recover: 'Mémoire des morts',
                }[kind]
              }
            </summary>
            <div className="choices extra">
              {group.map((o) => (
                <Decision key={o.index} option={o} v={v} choose={choose} />
              ))}
            </div>
          </details>
        )
      })}
    </>
  )
}
export function Market({ v, choose }: Decisions) {
  return (
    <section className="market">
      <h3>
        Marché <small>{v.prices.market} or par carte</small>
      </h3>
      <div className="row">
        {v.market.map((id, j) => {
          const index = v.options.findIndex(
            (o) => o.kind === 'buy' && o.x === j,
          )
          return id == null ? (
            <span key={j} className="slot">
              Épuisé
            </span>
          ) : (
            <Card
              key={id}
              face={{ type: 'gear', id }}
              caption={
                index !== -1
                  ? 'Acheter · ' + v.prices.market + ' or'
                  : undefined
              }
              onPlay={index !== -1 ? () => choose(index) : undefined}
            />
          )
        })}
      </div>
    </section>
  )
}
export function Hand({ v, choose }: Decisions) {
  const [selection, select] = useState<{ rev: number; slot: number } | null>(
    null,
  )
  const selected = selection?.rev === v.rev ? selection.slot : null
  const p = v.ps[v.me],
    own = v.me === v.turn,
    spent = own && v.played
  const hand = p.hand || []
  const options = indexed(v).filter((o) =>
    ['card', 'block', 'grudge'].includes(o.kind),
  )
  return (
    <section className="hand" data-count={hand.length}>
      <div className="line">
        <h3>
          Ma main <small>{hand.length}/5</small>
        </h3>
        <small>
          {spent
            ? 'Carte jouée · ' + actions[v.playedCard!][0]
            : own
              ? '1 carte par tour'
              : 'Défense uniquement'}
        </small>
      </div>
      {selected != null && (
        <div className="row targets">
          <b>{actions[hand[selected]][0]}</b>
          {options
            .filter((o) => o.x === selected)
            .map((o) => (
              <button
                key={o.index}
                className="gold"
                onClick={() => choose(o.index)}
              >
                {[39, 41].includes(hand[selected])
                  ? o.label
                  : v.ps[Number(o.y)].name}
              </button>
            ))}
          <button onClick={() => select(null)}>Annuler</button>
        </div>
      )}
      <div className="fan">
        {hand.map((id, slot) => {
          const matches = options.filter((o) => o.x === slot)
          const first = matches[0]
          const caption = !first
            ? spent
              ? 'Quota atteint'
              : id === 20
                ? 'Avant le pacte'
                : id >= 21 && id <= 33
                  ? 'En réaction'
                  : id >= 34 && id <= 41
                    ? 'Après les dés'
                    : 'Indisponible'
            : first.kind === 'grudge'
              ? 'Jouer avec Fidélité'
              : first.y != null
                ? [39, 41].includes(id)
                  ? 'Choisir le dé'
                  : 'Choisir la cible'
                : first.kind === 'block'
                  ? 'Défendre'
                  : 'Jouer'
          return (
            <Card
              key={slot + '-' + id}
              face={{ type: 'action', id }}
              caption={caption}
              onPlay={
                !first
                  ? undefined
                  : first.y != null
                    ? () => select({ rev: v.rev, slot })
                    : () => choose(first.index)
              }
            />
          )
        })}
        {!hand.length && <p>Choisis « Piocher » pour remplir ta main.</p>}
      </div>
    </section>
  )
}
