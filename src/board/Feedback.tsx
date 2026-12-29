import {
  Coins,
  Mountain,
  Droplet,
  Spade,
  Skull,
  Hourglass,
  Shield,
  Swords,
  Handshake,
  Sparkles,
  BookOpen,
  Hammer,
  ShoppingBag,
  Scroll,
  ArrowRight,
  Dices,
  Backpack,
  Eye,
  ArrowLeftRight,
} from 'lucide-react'
import {
  heroes,
  actions,
  equipName,
  lands,
  type View,
} from '../../engine/rules.mts'
import { Card } from '../components/Cards.tsx'
import { Die } from './Die.tsx'
import { Portrait } from '../components/Portrait.tsx'
const icons = {
  roll: Dices,
  reroll: Dices,
  blind: ShoppingBag,
  install: ShoppingBag,
  bag: Backpack,
  peek: Eye,
  inspect: Eye,
  swindle: ArrowLeftRight,
  offer: ArrowLeftRight,
  agree: Handshake,
  give: ArrowLeftRight,
  ask: ArrowLeftRight,
  claim: ArrowLeftRight,
  yes: Handshake,
  select: Scroll,
  work: Coins,
  treasure: Coins,
  train: Hammer,
  card: Swords,
  block: Shield,
  pact: Handshake,
  invite: Handshake,
  draw: Scroll,
  challenge: BookOpen,
  buy: ShoppingBag,
  finish: ArrowRight,
}
export function Feedback({ v }: { v: View }) {
  const m = v.move
  if (!m) return <div className="story">{v.log[0]}</div>
  const Icon = icons[m.kind as keyof typeof icons] || Sparkles
  const Sigil = [Mountain, Droplet, Spade, Skull, Coins, Hourglass][
    m.ultimate ?? 0
  ]
  const subject =
    m.card != null
      ? actions[m.card][0]
      : m.item != null
        ? equipName(m.item).split(' · ')[0]
        : m.target != null
          ? v.ps[m.target].name
          : m.territory != null
            ? lands[m.territory]
            : ''
  return (
    <div
      className={
        'story event-' +
        m.kind +
        ([39, 40, 41].includes(m.card ?? -1) ? ' event-dice' : '')
      }
      role="status"
    >
      <Portrait id={v.ps[m.actor].h} />
      {m.card != null && (
        <Card key={m.card} face={{ type: 'action', id: m.card }} />
      )}
      <div>
        <b>{v.ps[m.actor].name}</b> {m.text}{' '}
        {subject && <strong>{subject}</strong>}
        {m.detail && (
          <small className={m.pacts ? 'pact-detail' : ''}>{m.detail}</small>
        )}
      </div>
      {m.ultimate != null && (
        <div key={'ult' + v.rev} className={'ult ult' + m.ultimate}>
          {Array.from({ length: 8 }, (_, j) => (
            <Sigil
              key={j}
              className="sigil"
              size={18}
              aria-hidden="true"
              style={{ '--angle': j * 45 + 'deg' } as React.CSSProperties}
            />
          ))}
          <Portrait id={m.ultimate} />
          <span>
            {
              [
                'Force colossale',
                'Instinct mystérieux',
                'L’Arnaque du siècle',
                'Mémoire des morts',
                'Le trésor du cyclope',
                'Le temps des démons',
              ][m.ultimate]
            }
          </span>
        </div>
      )}
      {m.pacts && (
        <div key={'pacts' + v.rev} className="reveal">
          <b className="verdict">
            {m.pacts.every((x) => x.betrayed)
              ? 'Double trahison · aucun gain'
              : m.pacts.some((x) => x.betrayed)
                ? heroes[m.pacts.find((x) => x.betrayed)!.h] + ' rafle le butin'
                : 'Butin partagé'}
          </b>
          {m.pacts.map((x) => (
            <span key={x.h} className={x.betrayed ? 'betrayed' : 'loyal'}>
              <b>{heroes[x.h]}</b>
              {x.betrayed ? 'Trahison' : 'Fidélité'}
            </span>
          ))}
        </div>
      )}
      <span key={v.rev} className="effect">
        <Icon size={28} />
      </span>
    </div>
  )
}
export function Dice({ v }: { v: View }) {
  if (!v.dice) return null
  return (
    <div className="roll" key={v.rev}>
      {v.dice.map((pair, j) => (
        <div key={j}>
          {v.ps[v.team[j]].name}{' '}
          {pair.map((x, k) => (
            <Die
              key={k}
              value={x}
              index={j * 2 + k}
              roll={
                v.move?.kind === 'roll' ||
                (v.move?.actor === v.team[j] &&
                  (v.move?.die === k || v.move?.card === 40))
              }
            />
          ))}
          {v.bonus[j] !== 0 && (
            <b>
              {v.bonus[j] > 0 ? '+' : ''}
              {v.bonus[j]}
            </b>
          )}
        </div>
      ))}
      <strong className={v.total! > v.threshold! ? 'win' : 'loss'}>
        {v.total} {v.total! > v.threshold! ? '>' : '≤'} {v.threshold}
      </strong>
    </div>
  )
}
