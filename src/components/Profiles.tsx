import { heroes } from '../../engine/rules.mts'
import { levels, plans, profile } from '../../engine/profiles.mts'
export function Profiles({
  hero,
  values,
  update,
}: {
  hero: number
  values: number[]
  update: (x: number[]) => void
}) {
  return (
    <details className="profiles">
      <summary>Personnalité des robots</summary>
      <p>
        Les réglages suivent chaque personnage s’il est contrôlé par
        l’ordinateur. Les experts anticipent la fin de partie et se souviennent
        des promesses rompues.
      </p>
      {heroes.map((name, h) => {
        if (h === hero) return null
        const { level, plan } = profile(values[h])
        function set(code: number) {
          update(values.map((old, j) => (j === h ? code : old)))
        }
        return (
          <div key={h}>
            <b>{name}</b>
            <select
              aria-label={'Niveau de ' + name}
              value={level}
              onChange={(e) =>
                set(+e.target.value + plans.indexOf(plan) * levels.length)
              }
            >
              {levels.map((x, i) => (
                <option key={i} value={i}>
                  {x}
                </option>
              ))}
            </select>
            <select
              aria-label={'Stratégie de ' + name}
              value={plan}
              onChange={(e) =>
                set(level + plans.indexOf(e.target.value) * levels.length)
              }
            >
              {plans.map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </div>
        )
      })}
    </details>
  )
}
