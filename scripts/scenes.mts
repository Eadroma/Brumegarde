import * as G from '../engine/rules.mts'

// Fixtures for both browser captures and the headless component suite.
export function* scenes() {
  const kinds = ['power', 'bagPower', 'inspect', 'recover', 'treasure', 'time']
  for (const [h, kind] of kinds.entries()) {
    const g = G.create([h, (h + 1) % 6, (h + 2) % 6], 1, 25)
    g.turn = g.first = 0
    g.rev = 1
    g.move = { actor: 0, kind, ultimate: h, text: 'déclenche son ultime' }
    yield { name: 'ultime-' + h, g, selector: '.ult' + h, at: 580 }
  }
  for (const a of [0, 1])
    for (const b of [0, 1]) {
      const g = G.create([0, 2, 3], 1, 41)
      g.turn = g.first = 0
      g.c = G.challenge(0, 6)
      g.team = [0, 1]
      g.phase = 'pact'
      g.pos = 0
      for (const vote of [a, b]) G.step(g, G.actor(g), vote)
      yield { name: 'pacte-' + a + b, g, selector: '.reveal', at: 1220 }
    }
}
