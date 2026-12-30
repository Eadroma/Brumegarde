import { useState } from 'react'
import {
  heroes,
  stats,
  levels,
  lands,
  gear,
  actions,
  copies,
  challenge,
  penalties,
} from '../../engine/catalog.mts'
import { standard, type Variant } from '../../engine/variants.mts'
import type { Prices } from '../../engine/rules.mts'
export type Edition = { variant: Variant; prices: Prices }
export const fresh = (): Edition => ({
  variant: standard(),
  prices: { market: 7, blind: 6, bag: 8 },
})
export function Editor({
  data,
  change,
}: {
  data: Edition
  change: (e: Edition) => void
}) {
  const { variant: r, prices } = data
  const [group, select] = useState(0)
  function edit(fn: (draft: Variant) => void) {
    const draft = structuredClone(r)
    fn(draft)
    change({ ...data, variant: draft })
  }
  const list =
    group < 5
      ? Array.from({ length: 10 }, (_, i) => challenge(group, i).name)
      : group === 5
        ? actions.map(([name], i) => name + ' × ' + copies[i])
        : gear
  return (
    <div className="editor">
      <div className="row">
        {(['bag', 'market', 'blind'] as const).map((k, i) => (
          <label key={k}>
            {['Sac', 'Visible', 'Aveugle'][i]}
            <input
              type="number"
              min={1}
              max={50}
              required
              value={prices[k]}
              onChange={(e) =>
                change({ ...data, prices: { ...prices, [k]: +e.target.value } })
              }
            />
          </label>
        ))}
        <label>
          Entraînement
          <input
            type="number"
            min={1}
            max={50}
            required
            value={r.training}
            onChange={(e) => edit((x) => (x.training = +e.target.value))}
          />
        </label>
        <button type="button" onClick={() => change(fresh())}>
          Rétablir V18
        </button>
      </div>
      <details>
        <summary>Seuils et récompenses</summary>
        <p>
          Le résultat doit dépasser le seuil. Chaque victoire rapporte deux
          moitiés et une somme paire.
        </p>
        <table>
          <thead>
            <tr>
              <th>Niveau</th>
              <th>Solo</th>
              <th>Duo</th>
              <th>Or</th>
            </tr>
          </thead>
          <tbody>
            {r.tiers.map((tier, i) => (
              <tr key={i}>
                <td>{levels[i]}</td>
                {(['solo', 'duo', 'gold'] as const).map((k) => (
                  <td key={k}>
                    {tier[k] != null ? (
                      <input
                        aria-label={levels[i] + ' ' + k}
                        type="number"
                        min={0}
                        max={k === 'gold' ? 100 : 50}
                        step={k === 'gold' ? 2 : 1}
                        value={tier[k]}
                        onChange={(e) =>
                          edit((x) => (x.tiers[i][k] = +e.target.value))
                        }
                      />
                    ) : (
                      '—'
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </details>
      <details>
        <summary>Statistiques de départ</summary>
        <table>
          <thead>
            <tr>
              <th>Personnage</th>
              {stats.map((s) => (
                <th key={s}>{s}</th>
              ))}
              <th>Total</th>
            </tr>
          </thead>
          <tbody>
            {r.start.map((row, i) => (
              <tr key={i}>
                <td>{heroes[i]}</td>
                {row.map((v, j) => (
                  <td key={j}>
                    <input
                      type="number"
                      aria-label={heroes[i] + ' ' + stats[j]}
                      min={1}
                      max={7}
                      value={v}
                      onChange={(e) =>
                        edit((x) => (x.start[i][j] = +e.target.value))
                      }
                    />
                  </td>
                ))}
                <td>{row.reduce((a, b) => a + b, 0)} / 12</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
      <details>
        <summary>
          Cartes et sanctions · {r.excluded.length} modèles retirés
        </summary>
        <select
          aria-label="Paquet"
          value={group}
          onChange={(e) => select(+e.target.value)}
        >
          {[...lands, 'Actions', 'Équipements'].map((name, i) => (
            <option key={i} value={i}>
              {name}
            </option>
          ))}
        </select>
        <div className="pack">
          {list.map((name, i) => {
            const id =
              group < 5 ? 'd' + (10 * group + i) : (group === 5 ? 'a' : 'e') + i
            return (
              <div key={id} className="line">
                <label>
                  <input
                    type="checkbox"
                    checked={!r.excluded.includes(id)}
                    onChange={() =>
                      edit(
                        (x) =>
                          (x.excluded = x.excluded.includes(id)
                            ? x.excluded.filter((k) => k !== id)
                            : [...x.excluded, id]),
                      )
                    }
                  />
                  {name}
                </label>
                {group < 5 && (
                  <select
                    aria-label={'Échec ' + name}
                    value={r.sanctions[group * 10 + i]}
                    onChange={(e) =>
                      edit(
                        (x) => (x.sanctions[group * 10 + i] = +e.target.value),
                      )
                    }
                  >
                    {penalties.map((text, k) => (
                      <option key={k} value={k}>
                        −{text}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            )
          })}
        </div>
      </details>
    </div>
  )
}
