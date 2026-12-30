import { heroes } from '../../engine/rules.mts'
import { Portrait } from './Portrait.tsx'

type Props = {
  hero: number
  limit: number
  bots: number[]
  onChange: (bots: number[]) => void
}

export function BotPicker({ hero, limit, bots, onChange }: Props) {
  const remaining = limit - bots.length
  return (
    <div className="bot-picker" role="group" aria-label="Adversaires à choisir">
      <div className="line">
        <b>Adversaires</b>
        <small aria-live="polite">
          {remaining ? remaining + ' au hasard' : 'Tous choisis'}
        </small>
      </div>
      <div className="bot-options">
        {heroes.map((name, id) => {
          if (id === hero) return null
          const rank = bots.indexOf(id)
          const selected = rank >= 0
          return (
            <button
              type="button"
              key={id}
              data-bot={id}
              aria-label={name}
              aria-pressed={selected}
              disabled={!selected && !remaining}
              onClick={() =>
                onChange(
                  selected ? bots.filter((h) => h !== id) : [...bots, id],
                )
              }
            >
              <Portrait id={id} />
              {selected && <span>{rank + 1}</span>}
              {name}
            </button>
          )
        })}
      </div>
    </div>
  )
}
