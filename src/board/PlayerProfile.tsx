import { useEffect, useRef, useState } from 'react'
import { Gem, Layers, X } from 'lucide-react'
import {
  actions,
  equipped,
  equipName,
  powers,
  stats,
  type Player,
} from '../../engine/rules.mts'
import { Card } from '../components/Cards.tsx'
import { Coin } from './Pieces.tsx'

// Le survol est temporaire. Le clic, Entrée ou le toucher épingle la fiche.
export function useProfiles() {
  const [preview, show] = useState<number | null>(null)
  const [pinned, pin] = useState<number | null>(null)
  const open = pinned ?? preview
  const seats = useRef<HTMLElement>(null)
  function close() {
    show(null)
    pin(null)
  }
  useEffect(() => {
    if (open == null) return
    const outside = (e: Event) => {
      const target = e.target as Element
      if (!target.closest?.('.shade') && !seats.current?.contains(target))
        close()
    }
    const escape = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || document.querySelector('.shade')) return
      const seat = seats.current?.querySelector('[data-seat="' + open + '"]')
      if (seat?.contains(document.activeElement))
        seat.querySelector('summary')?.focus()
      close()
    }
    document.addEventListener('keydown', escape)
    document.addEventListener('pointerdown', outside)
    document.addEventListener('focusin', outside)
    return () => {
      document.removeEventListener('keydown', escape)
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('focusin', outside)
    }
  }, [open])
  return {
    seats,
    open,
    close,
    hover: (i: number | null) => show(i),
    toggle: (i: number) => {
      show(null)
      pin(pinned === i ? null : i)
    },
  }
}

type PublicPlayer = Omit<Player, 'r' | 'hand' | 'foreseen' | 'info'>
export function PlayerProfile({
  p,
  close,
}: {
  p: PublicPlayer
  close: () => void
}) {
  return (
    <section className="playerInfo box" aria-label={'Fiche de ' + p.name}>
      <div className="profile-title">
        <h3>{p.name}</h3>
        <button aria-label="Fermer la fiche" onClick={close}>
          <X size={16} />
        </button>
      </div>
      <div className="profile-resources">
        <span>
          <Coin /> {p.gold} or
        </span>
        <span>
          <Gem size={15} /> {p.count} {p.count === 1 ? 'moitié' : 'moitiés'}
        </span>
        <span>
          <Layers size={15} /> {p.size} {p.size === 1 ? 'carte' : 'cartes'}
        </span>
      </div>
      <dl>
        {stats.map((name, i) => {
          const total = equipped(p, i)
          return (
            <div key={name}>
              <dt>{name}</dt>
              <dd>
                {total !== p.s[i] && (
                  <small>
                    {p.s[i]} + {total - p.s[i]} ={' '}
                  </small>
                )}
                <b>{total}</b>
              </dd>
            </div>
          )
        })}
      </dl>
      <h4>Équipement · {p.eq.length}/2</h4>
      {!p.eq.length && <small>Aucun équipement actif</small>}
      {p.eq.map((id) => {
        const [name, ...effects] = equipName(id).split(' · ')
        const disabled = p.disabled.includes(id)
        return (
          <div className="profile-item" key={id}>
            <Card face={{ type: 'gear', id }} />
            <div>
              <b>{name}</b>
              <small>
                {disabled ? 'Désactivé · ' : ''}
                {effects.join(' · ')}
              </small>
            </div>
          </div>
        )
      })}
      {p.pending.map((id) => (
        <small key={id}>En attente · {equipName(id)}</small>
      ))}
      {p.sabotage && (
        <p className="curse">
          {actions[p.sabotage.id].join(' · ')} ×{p.sabotage.left}
        </p>
      )}
      <h4>Pouvoirs · ultime {p.used ? 'utilisé' : 'disponible'}</h4>
      <p>{powers[p.h]}</p>
      <footer>
        Fidélités <b>{p.loyal}</b> · Trahisons <b>{p.betrayed}</b>
        <br />
        Invitation {p.inv ? 'utilisée' : 'disponible'}
      </footer>
    </section>
  )
}
