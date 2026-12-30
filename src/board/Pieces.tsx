import { RelicArt } from './RelicArt.tsx'
import { Crown, Sparkles, Shield } from 'lucide-react'
import { gems, lands } from '../../engine/rules.mts'
import type { Decisions } from './Decisions.tsx'

export function Relic({ id }: { id: number }) {
  return (
    <span aria-hidden="true" className={'relic zone' + id}>
      <RelicArt id={id} />
    </span>
  )
}
export function Coin() {
  return (
    <i aria-hidden="true" className="ducat">
      <Crown size={16} strokeWidth={2.4} />
    </i>
  )
}

export function Territories({ v, choose }: Decisions) {
  return (
    <section className="lands" aria-label="Piles de défis">
      {lands.map((land, id) => {
        const index = v.options.findIndex(
          (o) => o.kind === 'challenge' && o.x === id,
        )
        const count = v.stock[id]
        return (
          <button
            key={id}
            className={'land zone' + id + (v.c?.t === id ? ' revealed' : '')}
            disabled={index < 0}
            aria-label={land + ' · ' + count + ' moitiés · ' + gems[id]}
            onClick={() => choose(index)}
          >
            <span className="painting">
              <span
                className="sky"
                style={{
                  backgroundImage: "url('./cartes/table/territoires.png')",
                }}
              />
              <span className="omens" aria-hidden="true">
                {[0, 1, 2, 3, 4].map((i) => (
                  <i key={i} />
                ))}
              </span>
              <b>{land}</b>
            </span>
            <span className="stock">
              <Relic id={id} />
              <strong key={count}>{count}</strong>
            </span>
          </button>
        )
      })}
    </section>
  )
}
export function Pouch({ paint = 'suede' }: { paint?: string }) {
  return (
    <svg viewBox="0 0 110 110" className="pouch" aria-hidden="true">
      <defs>
        <radialGradient id={paint} cx=".35" cy=".32" r=".7">
          <stop stopColor="#c36250" />
          <stop offset=".45" stopColor="#973939" />
          <stop offset=".8" stopColor="#63202e" />
          <stop offset="1" stopColor="#321724" />
        </radialGradient>
      </defs>
      <g stroke="#391525" strokeWidth="2" strokeLinejoin="round">
        <path
          fill={'url(#' + paint + ')'}
          d="M37 33 23 12 35 14 42 5 54 11 69 5 74 13 87 8 70 33Q107 62 97 88Q90 104 48 102T10 79Q8 60 37 33Z"
        />
        <path
          fill="#431627"
          opacity=".62"
          stroke="none"
          d="M42 34Q8 74 32 97Q17 61 47 35M60 32Q97 66 66 102Q111 71 60 32M39 10L50 35 46 12M61 35 67 11 72 12"
        />
        <path
          fill="none"
          stroke="#f6c673"
          strokeWidth="5"
          strokeLinecap="round"
          d="M36 29Q54 35 72 28M37 34Q55 39 73 32"
        />
        <path
          fill="none"
          stroke="#dda253"
          strokeWidth="3"
          d="M72 30C98 10 101 42 77 32Q103 43 90 60"
        />
        <circle cx="89" cy="61" r="5" fill="#e69f4e" />
      </g>
      <path
        d="M53 47 57 60 69 65 57 70 53 84 49 70 37 65 49 60Z"
        fill="#f3c573"
      />
      <circle
        cx="53"
        cy="65"
        r="20"
        fill="none"
        stroke="#ffce87"
        strokeDasharray="2 3"
      />
    </svg>
  )
}
export function Supplies({ v, choose }: Decisions) {
  function supply(kind: string) {
    const index = v.options.findIndex((o) => o.kind === kind)
    return { disabled: index < 0, onClick: () => choose(index) }
  }
  return (
    <section className="supplies" aria-label="Pioches et banque">
      <button className="pile action-deck" {...supply('draw')}>
        <span>
          <Sparkles />
        </span>
        Action
      </button>
      <button className="pile gear-deck" {...supply('blind')}>
        <span>
          <Shield />
        </span>
        Aveugle <small>{v.prices.blind} or</small>
      </button>
      <button className="bag-piece" {...supply('bag')}>
        <Pouch />
        <b>Sac · {v.bag}</b>
        <small>{v.prices.bag} or</small>
      </button>
      <div className="bank" aria-label="Banque">
        <span>
          <Coin />
          <Coin />
          <Coin />
          <Coin />
          <Coin />
        </span>
        Banque
      </div>
    </section>
  )
}
