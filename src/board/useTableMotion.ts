import { useLayoutEffect, useRef } from 'react'
import type { View } from '../../engine/rules.mts'

export function useTableMotion(v: View, speed: number) {
  const surface = useRef<HTMLElement>(null),
    last = useRef<View | null>(null)
  useLayoutEffect(() => {
    const root = surface.current,
      prev = last.current
    last.current = v
    if (
      !root ||
      typeof root.animate !== 'function' ||
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ||
      !root.offsetWidth
    )
      return
    const active: Animation[] = [],
      copies: HTMLElement[] = []
    const find = (s: string) => root.querySelector<HTMLElement>(s)
    const seat = (i: number) => '[data-seat="' + i + '"] .portrait'
    function travel(from: string, to: string, piece?: string, delay = 0) {
      const src = find(from),
        dest = find(to)
      if (!src || !dest) return
      const a = src.getBoundingClientRect(),
        b = dest.getBoundingClientRect()
      if (!a.width || !b.width) return
      const dx = a.left + a.width / 2 - b.left - b.width / 2,
        dy = a.top + a.height / 2 - b.top - b.height / 2
      let el = dest
      if (piece) {
        el =
          piece === 'back'
            ? document.createElement('i')
            : (find(piece)?.cloneNode(true) as HTMLElement)
        if (!el) return
        el.classList.add(
          'travel-piece',
          piece === 'back' ? 'travel-back' : 'token',
        )
        el.setAttribute('aria-hidden', 'true')
        el.style.left = b.left + b.width / 2 + 'px'
        el.style.top = b.top + b.height / 2 + 'px'
        document.body.append(el)
      }
      const spin = piece === '.bank .ducat' ? 360 : 0
      const lift = Math.min(100, Math.max(28, Math.hypot(dx, dy) * 0.17))
      const transform = (
        progress: number,
        rise: number,
        angle: number,
        scale: number,
        twist: number,
      ) =>
        `translate(${dx * (1 - progress)}px,${dy * (1 - progress) - rise}px) rotate(${angle}deg) scale(${scale}) rotateY(${twist}deg)`
      const animation = el.animate(
        [
          {
            transform: transform(0, 0, -12, 0.72, piece ? 0 : 86),
            opacity: piece ? 0 : 1,
          },
          {
            transform: transform(0.14, lift * 0.48, -8, 0.9, spin * 0.14),
            opacity: 1,
            offset: 0.14,
          },
          {
            transform: transform(0.5, lift, 5, 1.08, spin * 0.5),
            opacity: 1,
            offset: 0.5,
          },
          {
            transform: transform(0.92, lift * 0.22, 2, 1.01, spin * 0.92),
            opacity: 1,
            offset: 0.92,
          },
          { transform: transform(1, 0, 0, 1, spin), opacity: piece ? 0 : 1 },
        ],
        {
          duration: 240 / speed,
          delay: delay / speed,
          easing: 'cubic-bezier(.27,.12,.25,1)',
          fill: 'backwards',
        },
      )
      if (piece) {
        animation.onfinish = animation.oncancel = () => el.remove()
        copies.push(el)
      }
      active.push(animation)
    }
    const m = v.move
    if (!prev && v.rev === 0) {
      for (const p of v.ps)
        for (let k = 0; k < p.size; k++)
          travel(
            '.action-deck span',
            p.i === v.me ? '.fan .card:nth-child(' + (k + 1) + ')' : seat(p.i),
            'back',
            (p.i + k * v.ps.length) * 65,
          )
    } else if (prev && prev.rev + 1 === v.rev) {
      if (prev.turn !== v.turn) {
        const marker = find('.turn-seal'),
          previous = find('[data-seat="' + prev.turn + '"]')
        if (marker && previous) {
          const a = previous.getBoundingClientRect(),
            b = marker.getBoundingClientRect()
          active.push(
            marker.animate(
              [
                {
                  transform: `translate(${a.left + a.width / 2 - b.left - b.width / 2}px,${a.bottom - b.bottom + 12}px)`,
                },
                { transform: 'translate(0,0)' },
              ],
              { duration: 240 / speed, easing: 'cubic-bezier(.2,.8,.2,1)' },
            ),
          )
        }
      }
      if (m?.kind === 'draw' && v.phase === 'choose') {
        root
          .querySelectorAll('.decision .choices:first-child>.card')
          .forEach((_, i) =>
            travel(
              '.action-deck span',
              '.decision .choices:first-child>.card:nth-child(' + (i + 1) + ')',
              undefined,
              i * 100,
            ),
          )
      }
      if (m?.territory != null)
        travel('.land.zone' + m.territory, '.arena>.card')
      if (m?.card != null)
        travel(m.actor === v.me ? '.fan' : seat(m.actor), '.story .card')
      if (m?.kind === 'blind')
        travel(
          '.gear-deck span',
          v.item != null ? '.arena>.card' : seat(m.actor),
          v.item != null ? undefined : 'back',
        )
      if (m?.kind === 'agree' || m?.kind === 'swindle') {
        const partner = m.kind === 'swindle' ? m.target! : prev.turn
        travel(seat(m.actor), seat(partner), 'back')
        travel(seat(partner), seat(m.actor), 'back', 120)
      }
      v.market.forEach((id, j) => {
        if (id !== prev.market[j]) {
          const slot = '.market .card:nth-child(' + (j + 1) + ')'
          if (m?.kind === 'buy')
            travel(
              slot,
              v.item != null ? '.arena>.card' : seat(m.actor),
              v.item != null ? undefined : 'back',
            )
          travel('.gear-deck span', slot, undefined, 230)
        }
      })
      for (const p of v.ps) {
        const before = prev.ps[p.i],
          delta = p.gold - before.gold,
          player = seat(p.i)
        if (m?.kind === 'agree' || m?.kind === 'swindle') continue
        if (m?.kind === 'install' && p.eq.some((x) => !before.eq.includes(x)))
          travel('.arena', p.i === v.me ? '.mat>.row' : player, 'back')

        const purse = p.i === v.me ? '.mat .coins' : player
        for (let k = 0; k < Math.min(Math.abs(delta), 5); k++)
          travel(
            delta > 0 ? '.bank' : purse,
            delta > 0 ? purse : '.bank',
            '.bank .ducat',
            k * 65 + (m?.pacts ? 820 : 0),
          )
        if (p.size > before.size) {
          const from = m?.kind === 'select' ? '.arena' : '.action-deck span'
          if (p.i === v.me) travel(from, '.fan .card:last-child')
          else travel(from, player, 'back')
        }
        if (p.count > before.count) {
          const territory = prev.c?.t
          const donor = v.ps.find((q) => q.count < prev.ps[q.i].count)
          const source = donor
            ? seat(donor.i)
            : territory != null
              ? '.land.zone' + territory
              : '.bag-piece'
          for (let k = 0; k < p.count - before.count; k++)
            travel(
              source,
              p.i === v.me
                ? territory != null && !donor
                  ? '.mat .relics>.zone' + territory
                  : '.mat .relics'
                : player,
              territory != null && !donor ? source + ' .relic' : 'back',
              k * 95 + (m?.pacts ? 780 : 0),
            )
        }
      }
    }
    return () => {
      active.forEach((a) => a.cancel())
      copies.forEach((el) => el.remove())
    }
  }, [v.rev])
  return surface
}
