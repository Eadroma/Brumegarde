import { gameState, reportValue } from '../engine/validation.mts'
function savedGame(w: Window) {
  const x: unknown = JSON.parse(
    required(w.localStorage.getItem('brume18-solo')),
  )
  assert.ok(gameState(x))
  return x
}
function reports(w: Window) {
  const x: unknown = JSON.parse(
    required(w.localStorage.getItem('brume18-simulations-18')),
  )
  assert.ok(Array.isArray(x) && x.every(reportValue))
  return x
}
import { required } from './required.mts'
import * as server from '../server/local.mts'
import { Window } from 'happy-dom'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { setTimeout as wait } from 'node:timers/promises'
import test from 'node:test'
import * as G from '../engine/rules.mts'
const bundle = readFileSync('pages/dist/app.js', 'utf8')
async function until(predicate: () => unknown, message: string) {
  const deadline = Date.now() + 5000
  while (!predicate()) {
    assert.ok(Date.now() < deadline, message)
    await wait(20)
  }
}
function create(
  t: import('node:test').TestContext,
  game?: G.GameState | null,
  lan = false,
) {
  const w = new Window({
    url: lan ? 'http://localhost:8787/' : 'file:///Brumegarde/index.html',
    settings: {
      enableJavaScriptEvaluation: true,
      suppressInsecureJavaScriptEnvironmentWarning: true,
      disableJavaScriptFileLoading: true,
      disableCSSFileLoading: true,
      disableIframePageLoading: true,
    },
  })
  Object.defineProperty(w, 'MessageChannel', { value: undefined })
  Object.assign(w, { structuredClone })
  w.addEventListener('error', (e) =>
    assert.fail('message' in e ? String(e.message) : e.type),
  )
  t.after(() => w.happyDOM.close())
  const d = w.document
  d.body.innerHTML = '<div id="root"></div>'
  if (game) w.localStorage.setItem('brume18-solo', JSON.stringify(game))
  if (lan)
    w.fetch = async (_, options) => {
      const data = server.api(JSON.parse(String(options?.body)))
      return new w.Response(JSON.stringify(data))
    }
  w.eval(bundle)
  const get = (s: string) => {
    const el = d.querySelector(s)
    assert.ok(el, s + ' absent ' + d.body.textContent.slice(0, 200))
    assert.ok(el instanceof w.HTMLElement)
    return el
  }
  async function click(s: string) {
    get(s).click()
    await wait(30)
  }
  async function press(label: string) {
    const find = () =>
      [...d.querySelectorAll('button')].find(
        (el) => el.textContent.trim() === label,
      )
    await until(() => find()?.disabled === false, 'bouton ' + label)
    const el = find()
    assert.ok(el)
    el.click()
    await wait(30)
  }
  return {
    d,
    w,
    get,
    click,
    press,
    saved: () => savedGame(w),
  }
}
function fixture() {
  const g = G.create([0, 1, 2], 1, 123)
  g.turn = g.first = 0
  g.ps[0].gold = 7 // Scénarios de test avec achat ou entraînement disponible.
  g.ps[0].hand = [3, 43]
  return g
}
test('Salon, partie à six et reprise', async (t) => {
  const { click, get, press, d, saved } = create(t)
  await wait(60)
  assert.equal(d.querySelectorAll('.hero').length, 6)
  await click('.hero:last-child')
  await click('.seats button:last-child')
  assert.equal(d.querySelector('.bot-picker'), null)
  await click('.setup .gold')
  assert.equal(d.querySelectorAll('.players details').length, 6)
  assert.equal(saved().ps[0].h, 5)
  await press('Accueil')
  await press('Reprendre le solo')
  assert.equal(d.querySelectorAll('.land').length, 5)
  get('.mat')
})
test('Survol, loupe et choix sans double action', async (t) => {
  const { click, get, press, d, w, saved } = create(t, fixture())
  await wait(60)
  await press('Reprendre le solo')
  const el = get('.fan .card')
  el.dispatchEvent(
    new w.PointerEvent('pointerover', { bubbles: true, pointerType: 'mouse' }),
  )
  await wait(30)
  assert.ok(parseFloat(get('.preview').style.width) > 300)
  el.dispatchEvent(
    new w.PointerEvent('pointerout', { bubbles: true, pointerType: 'mouse' }),
  )
  await wait(30)
  assert.equal(d.querySelector('.preview'), null)
  await click('.fan .zoom')
  get('.shade .preview')
  await click('.close')
  assert.equal(saved().rev, 0)
  await click('.fan .face')
  await click('.targets button')
  assert.equal(saved().played, true)
  assert.equal(d.querySelector('.fan .available'), null)
  get('.event-card')
})
test('Robots temporisés, pause et reprise', async (t) => {
  const { click, press, saved, get, w } = create(t, fixture())
  await wait(60)
  await press('Reprendre le solo')
  await click('.skip')
  await click('.work')
  await click('.finish')
  const rev = saved().rev
  await wait(120)
  assert.equal(saved().rev, rev)
  await press('Pause')
  await wait(1300)
  assert.equal(saved().rev, rev)
  await press('Reprendre')
  get('.fan .card').dispatchEvent(
    new w.PointerEvent('pointerover', { bubbles: true, pointerType: 'mouse' }),
  )
  await wait(1450)
  assert.equal(saved().rev, rev + 1)
  get('.preview')
})
test('Statistiques indépendantes de la table, pause, arrêt et historique', async (t) => {
  const { w, press, get } = create(t, fixture())
  await wait(60)
  await press('Statistiques')
  await press('Laboratoire et carnet')
  await press('Simuler')
  await wait(100)
  await press('Suspendre')
  await press('Continuer')
  await press('Arrêter')
  assert.equal(reports(w).length, 1)
  get('.lab table')
  get('.lab .fill')
  assert.equal(savedGame(w).rev, 0)
})
test('Défi, seuil, lancer unique, couronne et exports', async (t) => {
  const g = fixture()
  g.first = 1
  g.ps[0].r.fill(2)
  g.piles[0] = [0]
  const { press, click, d, get } = create(t, g)
  await wait(60)
  await press('Reprendre le solo')
  await click('.skip')
  await click('.land')
  assert.match(get('.quest').textContent, /Slime de lave/)
  await click('.arena .face')
  get('.preview .quest')
  await click('.close')
  await click('.solo')
  await click('button.roll')
  assert.equal(d.querySelectorAll('.cube').length, 2)
  assert.equal(d.querySelectorAll('.rolling .die-face').length, 12)
  for (const cube of d.querySelectorAll('.cube'))
    assert.deepEqual(
      [...cube.querySelectorAll('.die-face')].map(
        (face) => face.querySelectorAll('.pip').length,
      ),
      [1, 2, 3, 4, 5, 6],
    )
  assert.equal(d.querySelector('button.roll'), null)
  await click('.confirm')
  await click('.finish')
  assert.match(get('.victory').textContent, /Grobalde.*Bilan CSV.*JSON/)
})
test('Deux navigateurs rejoignent la même table avec le serveur en mémoire', async (t) => {
  const a = create(t, null, true),
    b = create(t, null, true)
  await wait(70)
  await a.click('.seats button:nth-child(2)')
  await a.click('[data-bot="4"]')
  await a.press('Créer une table à deux')
  await until(() => a.d.querySelector('.waiting'), 'salon à deux')
  assert.match(a.get('.waiting').textContent, /Torgal/)
  const code = a.get('.waiting strong').textContent
  await a.press('Je suis prêt')
  await b.click('.hero:nth-child(2)')
  const input = b.get('.join input')
  required(
    Object.getOwnPropertyDescriptor(b.w.HTMLInputElement.prototype, 'value')
      ?.set,
  ).call(input, code)
  input.dispatchEvent(new b.w.Event('input', { bubbles: true }))
  await wait(40)
  await b.press('Rejoindre')
  await b.press('Je suis prêt')
  await until(
    () => [a, b].every((c) => c.d.querySelector('.mat h2')),
    'deux plateaux',
  )
  assert.match(a.get('.mat h2').textContent, /Grobalde/)
  assert.match(b.get('.mat h2').textContent, /Ploom/)
  assert.match(b.get('.players [data-seat="2"]').textContent, /Torgal/)
  assert.equal(a.get('.round h3').textContent, b.get('.round h3').textContent)
  for (const client of [a, b]) await client.press('Accueil')
})
test('V17 • reprise pendant la compensation et choix du joueur', async (t) => {
  const g = fixture()
  g.ps[0].gold = 0
  g.piles[0] = [0]
  for (const kind of ['skip', 'challenge', 'solo', 'roll'])
    G.step(
      g,
      0,
      G.choices(g, 0).findIndex((o) => o.kind === kind),
    )
  g.dice = [[1, 1]]
  required(g.c).pen = 5
  G.step(
    g,
    0,
    G.choices(g, 0).findIndex((o) => o.kind === 'confirm'),
  )
  const { press, click, get, saved, d } = create(t, g)
  await wait(60)
  await press('Reprendre le solo')
  assert.match(get('.decision').textContent, /Sanction compensatoire/)
  assert.equal(d.querySelectorAll('button.reduce').length, 3)
  await click('button.reduce')
  assert.equal(saved().metrics.statLoss, 1)
  assert.equal(saved().phase, 'end')
})
test('Tutoriel interactif et observation préservent la sauvegarde', async (t) => {
  const { press, click, get, saved, d } = create(t, fixture())
  await wait(60)
  await press('Apprendre à jouer')
  for (let j = 0; j < 7; j++) await click('.tutorial button.gold')
  await press('Trahison')
  assert.match(get('.tutorial').textContent, /Exact/)
  await press('Retour au salon')
  await press('Observer 6 robots')
  assert.equal(d.querySelector('.hand'), null)
  assert.match(get('.mat').textContent, /Spectateur/)
  await press('Pause')
  assert.equal(saved().rev, 0)
})
test('Relecture locale depuis le salon et navigation', async (t) => {
  const g = G.create([0, 1, 2], 1, 123)
  while (g.phase !== 'won') G.bot(g)
  const { press, get } = create(t, g)
  await wait(70)
  await press('Reprendre le solo')
  await press('Accueil')
  await press('Revoir la dernière partie')
  await press('Suivante')
  assert.match(get('.replay').textContent, /Décision 2 /)
  await press('Précédente')
  assert.match(get('.replay').textContent, /Décision 1 /)
})
test('Laboratoire A/B dans React • conservation des deux séries', async (t) => {
  const { press, click, get, w } = create(t)
  await wait(60)
  await press('Statistiques')
  await press('Laboratoire et carnet')
  await click('.compare input')
  await press('Simuler')
  await wait(140)
  await press('Arrêter')
  assert.match(get('.lab').textContent, /Comparaison des variantes/)
  const [r] = reports(w)
  assert.ok(r.reference)
  assert.ok(r.attempts > 0)
  assert.deepEqual(r.reference.usage, r.usage)
})
test('Son désactivé au départ, musique sur commande et effets indépendants', async (t) => {
  const { w, press, click, get } = create(t, fixture())
  let count = 0,
    stopped = false
  Object.assign(w, {
    AudioContext: class {
      currentTime = 0
      state = 'suspended'
      async resume() {
        this.state = 'running'
      }
      async close() {
        this.state = 'closed'
        stopped = true
      }
      createGain() {
        return {
          gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} },
          connect() {
            return this
          },
        }
      }
      createOscillator() {
        return {
          frequency: {},
          connect(g: unknown) {
            return g
          },
          start() {
            count++
          },
          stop() {},
        }
      }
    },
  })
  await wait(60)
  assert.equal(count, 0)
  await click('.sound summary')
  await press('Activer le son')
  await until(() => count > 0, 'démarrage audio')
  const phrase = count
  assert.ok(phrase > 0)
  await press('Reprendre le solo')
  await click('.skip')
  assert.ok(count > phrase)
  const before = count
  await click('.land')
  assert.match(get('.sound').textContent, /Volcan.*grondements/)
  assert.ok(count >= before + 5)
  await press('Couper le son')
  assert.ok(stopped)
})
for (const reduced of [false, true])
  test(
    'Plateau • distribution et achat, mouvement réduit ' + reduced,
    async (t) => {
      const { w, d, click, get, press, saved } = create(t, fixture())
      const motions: { node: import('happy-dom').HTMLElement }[] = []
      Object.assign(w, { matchMedia: () => ({ matches: reduced }) })
      Object.defineProperty(w.HTMLElement.prototype, 'offsetWidth', {
        configurable: true,
        get() {
          return 100
        },
      })
      Object.assign(w.HTMLElement.prototype, {
        getBoundingClientRect: () => ({
          left: 0,
          top: 0,
          width: 100,
          height: 140,
        }),
        animate(this: import('happy-dom').HTMLElement) {
          motions.push({ node: this })
          return { cancel() {} }
        },
      })
      await wait(60)
      await press('Reprendre le solo')
      assert.equal(d.querySelectorAll('.travel-back').length, reduced ? 0 : 6)
      for (const node of d.querySelectorAll('.travel-back'))
        assert.equal(node.childNodes.length, 0)
      get('.table-menu summary')
      get('.journal .rail')
      assert.equal(d.querySelectorAll('.mat .peg').length, 4)
      assert.equal(d.querySelectorAll('.stock .relic').length, 5)
      const gold = saved().ps[0].gold
      await click('.gear-deck')
      assert.equal(saved().ps[0].gold, gold - 6)
      assert.equal(
        d.querySelectorAll('.travel-piece.ducat').length,
        reduced ? 0 : 5,
      )
      assert.equal(
        motions.some((m) => m.node.matches('.arena>.card')),
        !reduced,
      )
      await press('Accueil')
      assert.equal(d.querySelectorAll('.travel-piece').length, 0)
    },
  )
test('Plateau • la pile Action permet de piocher une seule fois', async (t) => {
  const { click, press, get, saved } = create(t, fixture())
  await wait(60)
  await press('Reprendre le solo')
  assert.ok(get('.action-deck').hasAttribute('disabled'))
  await click('.skip')
  await click('.action-deck')
  assert.equal(saved().phase, 'choose')
  assert.ok(get('.action-deck').hasAttribute('disabled'))
})
test('Plateau compact • les vues ne consomment pas le tour et un achat ramène au jeu', async (t) => {
  const { click, press, get, saved } = create(t, fixture())
  await wait(60)
  await press('Reprendre le solo')
  const board = get('.board')
  const rev = saved().rev
  assert.equal(board.dataset.panel, 'jeu')
  await click('.board-switch button:last-child')
  assert.equal(board.dataset.panel, 'fiche')
  await click('.board-switch button:nth-child(2)')
  assert.equal(board.dataset.panel, 'marche')
  assert.equal(saved().rev, rev)
  await click('.market .available .face')
  assert.equal(saved().rev, rev + 1)
  assert.equal(board.dataset.panel, 'jeu')
  assert.equal(saved().phase, 'install')
})
test('Plateau • le marqueur passe au joueur suivant et les trois actions ont leur illustration', async (t) => {
  const { click, press, get, d } = create(t, fixture())
  await wait(60)
  await press('Reprendre le solo')
  get('[data-seat="0"] .turn-seal')
  await click('.skip')
  assert.equal(d.querySelectorAll('.choices .action-art').length, 3)
  await click('.work')
  await click('.finish')
  get('[data-seat="1"] .turn-seal')
  assert.equal(d.querySelectorAll('.turn-seal').length, 1)
})
test('Fiche adverse • survol, statistiques publiques, équipement et fermeture', async (t) => {
  const g = fixture()
  const rival = g.ps[1]
  rival.eq = [0, 5]
  rival.disabled = [5]
  rival.gold = 17
  rival.hand = [24, 40, 44]
  rival.r = [1, 2, 0, 0, 0]
  rival.info = 'SECRET-DE-TEST'
  const { get, d, w, press, click, saved } = create(t, g)
  await wait(60)
  await press('Reprendre le solo')
  const rev = saved().rev
  async function mouse(selector: string, enter = true) {
    get(selector).dispatchEvent(
      new w.PointerEvent(enter ? 'pointerover' : 'pointerout', {
        bubbles: true,
        pointerType: 'mouse',
      }),
    )
    await wait(25)
  }
  const player = '[data-seat="1"] summary'
  await mouse('[data-seat="0"] summary')
  assert.equal(d.querySelector('.playerInfo'), null)
  await mouse(player)
  const profile = get('.playerInfo')
  assert.match(profile.textContent, /Ploom/)
  assert.match(profile.textContent, /17 or/)
  assert.match(profile.textContent, /3 moitiés/)
  assert.match(profile.textContent, /3 cartes/)
  assert.match(profile.textContent, /Désactivé/)
  assert.equal(profile.querySelectorAll('.profile-item').length, 2)
  assert.equal(profile.querySelectorAll('dt').length, 4)
  assert.equal(
    required(profile.querySelector('dd b')).textContent,
    String(rival.s[0] + 1),
  )
  assert.doesNotMatch(
    profile.innerHTML,
    /SECRET-DE-TEST|a24\.jpg|a40\.jpg|a44\.jpg|relics/,
  )
  await mouse(player, false)
  assert.equal(d.querySelector('.playerInfo'), null)
  await mouse(player)
  await click(player)
  await mouse(player, false)
  get('.playerInfo')
  d.dispatchEvent(
    new w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
  )
  await wait(30)
  assert.equal(d.querySelector('.playerInfo'), null)
  await click('[data-seat="2"] summary')
  assert.match(get('.playerInfo').textContent, /Aucun équipement actif/)
  get('.lands').dispatchEvent(
    new w.PointerEvent('pointerdown', { bubbles: true }),
  )
  await wait(30)
  assert.equal(d.querySelector('.playerInfo'), null)
  assert.equal(saved().rev, rev)
})
test('Réseau • les illustrations disparaissent entre les décisions et les manches', async (t) => {
  const { w, d, press } = create(t, null, true)
  const g = G.create([0, 1, 2], 2, 2)
  let poll: (() => unknown) | undefined
  const schedule = w.setTimeout.bind(w)
  Object.assign(w, {
    setTimeout(fn: () => unknown, delay: number, ...args: unknown[]) {
      if (delay !== 480) return schedule(fn, delay, ...args)
      poll = fn
      return 0
    },
  })
  w.fetch = async () =>
    new w.Response(
      JSON.stringify({
        code: 'ABC',
        key: 'test',
        view: structuredClone(G.view(g, 0)),
      }),
    )
  await wait(60)
  await press('Créer une table à deux')
  async function act(kind: string) {
    const who = G.actor(g)
    const index = G.choices(g, who).findIndex((o) => o.kind === kind)
    assert.ok(index >= 0, kind)
    G.step(g, who, index)
    await required(poll)()
    await wait(20)
    if (kind === 'skip' && who === 0)
      await until(
        () => d.querySelector('.decision .choices .action-art'),
        'choix disponibles après actualisation',
      )
    const illustrated = who !== 0 && ['work', 'train', 'draw'].includes(kind)
    assert.equal(
      d.querySelectorAll('.played-art').length,
      Number(illustrated),
      kind,
    )
    assert.equal(
      d.querySelectorAll('.decision .choices .action-art').length,
      kind === 'skip' && who === 0 ? (g.ps[0].gold >= 4 ? 3 : 2) : 0,
    )
  }
  for (let round = 1; round <= 3; round++) {
    for (let i = 0; i < 3; i++) {
      await act('skip')
      const kind = round === 1 ? 'work' : round === 2 ? 'train' : 'draw'
      await act(kind)
      if (round === 1 && i === 1) {
        assert.ok(d.querySelector('.played-art .mallet'))
        await wait(1400)
        assert.equal(d.querySelector('.played-art'), null)
      }
      if (kind === 'draw') await act('select')
      await act('finish')
    }
  }
  assert.equal(g.round, 4)
  await press('Accueil')
})
test('V18 • Zikk consulte, choisit la moitié reçue puis celle à céder', async (t) => {
  const g = G.create([2, 0, 1], 1, 2)
  g.ps[0].r = [1, 0, 0, 0, 0]
  g.ps[1].r = [2, 1, 0, 0, 0]
  const { press, click, get, saved } = create(t, g)
  await wait(60)
  await press('Reprendre le solo')
  await click('.choice.inspect')
  assert.match(get('.decision').textContent, /Fiole/)
  await click('.choice[aria-pressed]')
  assert.match(get('.decision').textContent, /Rubis/)
  await click('.choices:last-child button')
  const state = saved()
  assert.deepEqual(state.ps[0].r, [0, 1, 0, 0, 0])
  assert.deepEqual(state.ps[1].r, [3, 0, 0, 0, 0])
  assert.equal(state.ps[0].used, true)
  assert.equal(required(state.move).target, 1)
})
test('Choix des robots en solo, changement de héros et de places', async (t) => {
  const { click, get, d, saved } = create(t)
  await wait(60)
  assert.equal(d.querySelector('[data-bot="0"]'), null)
  await click('.seats button:nth-child(2)')
  await click('[data-bot="5"]')
  await click('.hero:last-child')
  assert.equal(d.querySelector('[data-bot="5"]'), null)
  for (const h of [3, 1, 2]) await click('[data-bot="' + h + '"]')
  assert.ok(get('[data-bot="0"]').hasAttribute('disabled'))
  await click('.seats button:first-child')
  await click('[data-bot="1"]')
  await click('[data-bot="4"]')
  await click('.setup .gold')
  assert.deepEqual(
    saved().ps.map((p) => p.h),
    [5, 3, 4],
  )
})
test('Six salons React, invitation par code et six places humaines', async (t) => {
  const clients = Array.from({ length: 6 }, () => create(t, null, true))
  const host = clients[0]
  await wait(90)
  await host.click('.seats button:last-child')
  const humans = host.get('[aria-label="Joueurs humains"]')
  assert.ok('value' in humans)
  humans.value = '6'
  humans.dispatchEvent(new host.w.Event('change', { bubbles: true }))
  await wait(35)
  await host.press('Créer une table à 6')
  await until(() => host.d.querySelector('.waiting strong'), 'code du salon')
  const code = host.get('.waiting strong').textContent
  await host.press('Je suis prêt')
  for (let j = 1; j < 6; j++) {
    const c = clients[j]
    await c.click('.hero:nth-child(' + (j + 1) + ')')
    const input = c.get('.join input')
    required(
      Object.getOwnPropertyDescriptor(c.w.HTMLInputElement.prototype, 'value')
        ?.set,
    ).call(input, code)
    input.dispatchEvent(new c.w.Event('input', { bubbles: true }))
    await wait(30)
    await c.press('Rejoindre')
    await c.press('Je suis prêt')
  }
  await until(
    () => clients.every((c) => c.d.querySelector('.mat h2')),
    'six plateaux',
  )
  for (let i = 0; i < 6; i++) {
    const c = clients[i]
    assert.equal(c.d.querySelectorAll('.players details').length, 6)
    assert.match(c.get('.mat h2').textContent, new RegExp(G.heroes[i]))
    assert.doesNotMatch(c.get('.players').textContent, /\bIA\b/)
  }
})
test('Le carnet garde les notes du joueur et les mesures après la victoire', async (t) => {
  const g = fixture()
  g.ps[0].r.fill(2)
  g.first = 1
  const c = create(t, g)
  await wait(75)
  await c.press('Reprendre le solo')
  await c.click('.journal summary')
  const note = c.get('.notes textarea')
  required(
    Object.getOwnPropertyDescriptor(c.w.HTMLTextAreaElement.prototype, 'value')
      ?.set,
  ).call(note, 'Tester la durée')
  note.dispatchEvent(new c.w.Event('input', { bubbles: true }))
  await wait(30)
  await c.click('.journal summary')
  await c.click('.skip')
  await c.click('button.work')
  await c.click('.finish')
  await c.click('.table-menu summary')
  await c.press('Statistiques')
  await c.press('Laboratoire et carnet')
  await c.click('.notebook summary')
  assert.equal(
    Reflect.get(c.get('.notebook textarea'), 'value'),
    'Tester la durée',
  )
  assert.equal(c.d.querySelectorAll('.notebook polyline').length, 3)
  assert.doesNotMatch(JSON.stringify(c.saved()), /Tester la durée/)
})
test('Rancune • le joueur peut engager sa carte depuis la main avant la révélation', async (t) => {
  const g = fixture()
  g.ps[0].hand = [20]
  g.phase = 'pact'
  g.pacts = []
  g.pos = 0
  g.team = [0, 1]
  g.c = G.challenge(0, 1)
  const c = create(t, g)
  await wait(60)
  await c.press('Reprendre le solo')
  assert.match(c.get('.grudge').textContent, /Fidélité/)
  assert.match(c.get('.fan .rancune').textContent, /AVANT LA RÉVÉLATION/)
  await c.click('.fan .available .face')
  assert.equal(c.saved().grudge, 0)
  assert.deepEqual(c.saved().pacts, [0])
  assert.match(c.get('.decision').textContent, /scellées/)
})
test('Les six ultimes et les quatre révélations rendent chacun une seule animation', async (t) => {
  const { scenes } = await import('../scripts/scenes.mts')
  for (const { name, g, selector } of scenes()) {
    const c = create(t, g)
    await wait(60)
    await c.press('Reprendre le solo')
    assert.equal(c.d.querySelectorAll(selector).length, 1, name)
    if (g.move?.pacts)
      assert.equal(c.d.querySelectorAll('.reveal span').length, 2)
    else assert.equal(c.d.querySelectorAll('.ult .sigil').length, 8)
  }
})
