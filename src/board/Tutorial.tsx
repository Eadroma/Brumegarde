import { useState } from 'react'
import { create, view, step } from '../../engine/rules.mts'
import { Card, PreviewProvider } from '../components/Cards.tsx'
import { Portrait } from '../components/Portrait.tsx'
import { Dice } from './Feedback.tsx'
import { Relics } from './Players.tsx'
const lessons = [
  [
    'skip',
    'Chacun commence avec 2 or, sans revenu automatique. Passe le marché.',
  ],
  ['challenge', 'Choisis le Volcan pour chercher les deux moitiés du Rubis.'],
  [
    'solo',
    'Le Slime de lave impose un défi solitaire. Lis la carte en la survolant.',
  ],
  [
    'roll',
    'Lance deux dés. Grobalde ajoute sa Chance de 4. Le total doit dépasser 11.',
  ],
  [
    'power',
    '5 + 1 + 4 = 10. Il faut dépasser 11, une égalité échoue aussi. Utilise ton ultime pour ajouter 3 sans relancer les dés.',
  ],
  [
    'confirm',
    '13 dépasse 11. Ton ultime est dépensé pour la partie. Valide la réussite.',
  ],
  [
    'finish',
    'Les deux moitiés forment aussitôt un Rubis protégé. Tu remportes aussi 2 or. Termine ton tour.',
  ],
] as const
export function Tutorial() {
  const [active, show] = useState(false)
  const [game, set] = useState(() => create([0, 1, 2], 1, 830))
  const [answer, pick] = useState('')
  function reset() {
    set(create([0, 1, 2], 1, 830))
    pick('')
    show(true)
  }
  if (!active) return <button onClick={reset}>Apprendre à jouer</button>
  const v = view(game, 0)
  const lesson = lessons[v.rev]
  const index = v.options.findIndex(
    (o) => o.kind === lesson?.[0] && (o.kind !== 'challenge' || o.x === 0),
  )
  return (
    <PreviewProvider>
      <section className="box tutorial">
        <div className="line">
          <h2>Premier tour guidé</h2>
          <button onClick={() => show(false)}>Quitter le tutoriel</button>
        </div>
        <progress value={v.rev + (answer === 'Trahison' ? 1 : 0)} max={8} />
        <div className="row">
          <Portrait id={0} />
          <b>Grobalde · {v.ps[0].gold} or</b>
          <Relics p={v.ps[0]} />
        </div>
        <div className="row">
          {v.c && <Card face={{ type: 'challenge', card: v.c }} />}
          <div className="decision">
            {v.dice && <Dice v={v} />}
            {lesson ? (
              <>
                <p>{lesson[1]}</p>
                <button
                  className="gold"
                  onClick={() => {
                    const g = structuredClone(game)
                    step(g, 0, index)
                    set(g)
                  }}
                >
                  {v.options[index]?.label}
                </button>
              </>
            ) : (
              <>
                <p>
                  En duo, ton allié choisit Fidélité. Quelle tuile te donnerait
                  toute la récompense ?
                </p>
                {['Fidélité', 'Trahison'].map((x) => (
                  <button key={x} className="choice" onClick={() => pick(x)}>
                    {x}
                  </button>
                ))}
                {answer && (
                  <p role="status">
                    {answer === 'Trahison'
                      ? 'Exact ! Si les deux trahissent, personne ne reçoit de gain. Réunis cinq artefacts complets et garde-les jusqu’à la fin de la manche pour prétendre au trône.'
                      : 'Deux fidélités partagent les gains. Essaie l’autre tuile.'}
                  </p>
                )}
                {answer === 'Trahison' && (
                  <button className="gold" onClick={() => show(false)}>
                    Retour au salon
                  </button>
                )}
              </>
            )}
          </div>
        </div>
        <small>
          Exercice indépendant · graine 830 · aucune modification de ta
          sauvegarde
        </small>
      </section>
    </PreviewProvider>
  )
}
