import { record } from '../engine/validation.mts'
import { executablePath } from './chrome.mts'
import { chromium } from 'playwright-core'
import { resolve } from 'node:path'
import { mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
import * as G from '../engine/rules.mts'

const dir = 'resultats/statistiques'
mkdirSync(dir, { recursive: true })
const browser = await chromium.launch({
  executablePath,
})
try {
  const context = await browser.newContext({
    viewport: { width: 360, height: 800 },
    reducedMotion: 'reduce',
  })
  const p = await context.newPage()
  const errors: string[] = []
  p.on('pageerror', (e) => errors.push(e.message))
  p.setDefaultTimeout(15000)
  const click = (name: string) =>
    p.getByRole('button', { name, exact: true }).click()
  const shot = async (name: string) => {
    await p.evaluate(() => window.scrollTo(0, 0))
    assert.equal(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      true,
    )
    await p.screenshot({ path: dir + '/' + name + '.png', fullPage: true })
  }
  let remote: G.View
  const { promise: gate, resolve: release } = Promise.withResolvers<void>()
  await p.context().route('**/*', async (route) => {
    const path = new URL(route.request().url()).pathname
    if (path === '/table') {
      assert.ok(remote.timeline)
      const cmd: unknown = route.request().postDataJSON()
      assert.ok(record(cmd) && typeof cmd.op === 'string')
      const offset = cmd.offset
      if (cmd.op === 'history') {
        assert.ok(typeof offset === 'number')
        await gate
      }
      const json =
        cmd.op === 'history'
          ? {
              frames: remote.timeline.slice(
                Number(offset),
                Number(offset) + 60,
              ),
            }
          : {
              code: 'TEST',
              frames: remote.timeline.length,
              view: { ...remote, timeline: remote.timeline.slice(-60) },
            }
      return route.fulfill({ json })
    }
    if (
      ![
        '/index.html',
        '/dist/app.css',
        '/dist/app.js',
        '/dist/lab.js',
      ].includes(path)
    )
      return route.abort()
    return route.fulfill({ path: resolve('pages' + path) })
  })
  await p.goto('https://brume.test/index.html')
  await click('Statistiques')
  await p.getByText(/Aucune partie terminée/).waitFor()
  await shot('vide')
  await click('← Retour au salon')
  for (const seed of [1, 2, 3, 4, 4]) {
    const g = G.create([0, 1, 2, 3], 0, seed)
    G.observe(g)
    while (g.phase !== 'won' && g.rev < 5000) G.bot(g)
    g.humans = 1
    g.started = Date.UTC(2026, 11, seed, 14)
    g.metrics.elapsedSeconds = seed * 600
    await p.evaluate(
      (g) => localStorage.setItem('brume18-solo', JSON.stringify(g)),
      g,
    )
    await p.reload()
    await click('Reprendre le solo')
    await p
      .locator('.victory')
      .getByRole('button', { name: 'Statistiques' })
      .click()
    await p.locator('.ledger tbody').waitFor()
  }
  assert.deepEqual(await p.locator('.averages b').allTextContents(), [
    '25 min 0 s',
    '4',
  ])
  assert.equal(await p.locator('.ledger tbody tr').count(), 3)
  await shot('mobile')
  await click('Voir toutes les parties')
  assert.equal(await p.locator('.ledger tbody tr').count(), 4)
  await click('Voir les trois dernières')
  await p.setViewportSize({ width: 1280, height: 900 })
  await p.locator('.history summary').filter({ hasText: 'Volcan' }).click()
  await shot('bureau')
  await click('Réseau')
  await p.getByText(/Aucune partie terminée/).waitFor()
  await click('Solo')
  await p.getByRole('button', { name: '← Retour à la table' }).press('Enter')
  await p.locator('.victory').waitFor()
  await p
    .locator('.victory')
    .getByRole('button', { name: 'Statistiques' })
    .click()
  p.once('dialog', (d) => d.accept())
  await click('Effacer les statistiques des deux modes')
  await p.getByText(/Aucune partie terminée/).waitFor()
  assert.ok(await p.evaluate(() => localStorage.getItem('brume18-solo')))
  await p.reload()
  await click('Reprendre le solo')
  await p
    .locator('.victory')
    .getByRole('button', { name: 'Statistiques' })
    .click()
  await p.getByText(/Aucune partie terminée/).waitFor()
  const g = G.create([1, 2, 4], 2, 123)
  while (g.phase !== 'won' && g.rev < 5000) G.bot(g)
  g.metrics.elapsedSeconds = 100
  const future = Date.now() + 86400000
  remote = { ...G.view(g, 0), started: future, matchId: undefined }
  assert.ok(remote.timeline)
  const legacy = [future, ...remote.ps.map((x) => x.h)].join('-')
  const oldReplay = await p.evaluate((id) => {
    const ids: unknown = JSON.parse(
      localStorage.getItem('brume18-records') ?? 'null',
    )
    if (
      !Array.isArray(ids) ||
      typeof ids[0] !== 'string' ||
      !ids.every((x) => typeof x === 'string')
    )
      throw Error()
    const old: unknown = JSON.parse(
      localStorage.getItem('brume18-match-' + ids[0]) ?? 'null',
    )
    if (
      !old ||
      typeof old !== 'object' ||
      !('points' in old) ||
      !Array.isArray(old.points)
    )
      throw Error()
    localStorage['brume18-match-' + id] = JSON.stringify({
      ...old,
      id,
      frameCount: undefined,
      points: old.points.slice(-2),
    })
    localStorage['brume18-records'] = JSON.stringify([id, ...ids])
    localStorage['brume18-notes-' + id] = 'note'
    return localStorage['brume18-replay']
  }, legacy)
  await p.evaluate(() =>
    localStorage.setItem('brume18-session', JSON.stringify({ code: 'TEST' })),
  )
  await p.reload()
  await click('Retrouver ma table')
  await p.locator('.victory').waitFor()
  assert.equal(
    await p.evaluate(() => localStorage['brume18-replay']),
    oldReplay,
  )
  assert.equal(
    await p.evaluate((id) => {
      const row: unknown = JSON.parse(
        localStorage.getItem('brume18-match-' + id) ?? 'null',
      )
      if (
        !row ||
        typeof row !== 'object' ||
        !('points' in row) ||
        !Array.isArray(row.points)
      )
        throw Error()
      return row.points.length
    }, legacy),
    2,
  )
  release()
  await p
    .locator('.victory')
    .getByRole('button', { name: 'Statistiques' })
    .click()
  await p.locator('.ledger tbody').waitFor()
  assert.deepEqual(await p.locator('.averages b').allTextContents(), [
    '1 min 40 s',
    '1',
  ])
  assert.equal(
    await p
      .getByRole('button', { name: 'Réseau' })
      .getAttribute('aria-pressed'),
    'true',
  )
  await click('Solo')
  await p.getByText(/Aucune partie terminée/).waitFor()
  const checkArchive = async () =>
    await p.evaluate((id) => {
      const read = (key: string): unknown =>
        JSON.parse(localStorage.getItem('brume18-' + key) ?? 'null')
      const row = read('match-' + id),
        frames = read('replay'),
        ids = read('records')
      if (
        !row ||
        typeof row !== 'object' ||
        !('points' in row) ||
        !Array.isArray(row.points) ||
        !('frameCount' in row) ||
        !Array.isArray(frames) ||
        !Array.isArray(ids)
      )
        throw Error()
      return [
        row.frameCount,
        row.points.length,
        frames.length,
        localStorage['brume18-notes-' + id],
        ids.filter((x: unknown) => x === id).length,
      ]
    }, legacy)
  const expected = [
    remote.timeline.length,
    remote.timeline.filter(
      (f) => !f.rev || f.move?.kind === 'finish' || f.winner != null,
    ).length,
    remote.timeline.length,
    'note',
    1,
  ]
  assert.deepEqual(await checkArchive(), expected)
  const q = await p.context().newPage()
  q.on('pageerror', (e) => errors.push(e.message))
  q.setDefaultTimeout(15000)
  async function restore(tab: import('playwright-core').Page) {
    await tab.goto('https://brume.test/index.html')
    await tab.getByRole('button', { name: 'Retrouver ma table' }).click()
    await tab
      .locator('.victory')
      .getByRole('button', { name: 'Statistiques' })
      .click()
    await tab.waitForFunction(() => document.querySelector('.averages'))
  }
  async function count(tab: import('playwright-core').Page, n: number) {
    await tab.waitForFunction(
      (n) =>
        document.querySelector('.averages b:last-of-type') &&
        document.querySelectorAll('.averages b')[1]?.textContent === String(n),
      n,
    )
  }
  await click('Réseau')
  await restore(q)
  await count(q, 1)
  async function erase() {
    p.once('dialog', (d) => d.accept())
    await click('Effacer les statistiques des deux modes')
    await Promise.all([count(p, 0), count(q, 0)])
  }
  await erase()
  assert.deepEqual(await checkArchive(), expected)
  await Promise.all([restore(q), restore(p)])
  await Promise.all([count(q, 0), count(p, 0)])
  for (const skew of [-86400000, 86400000]) {
    const started = Date.now() + skew
    for (let i = 1; i <= 2; i++) {
      remote = {
        ...G.view(g, 0),
        matchId: G.create([1, 2, 4], 2, 123).matchId,
        started,
      }
      await Promise.all([restore(p), restore(q)])
      await Promise.all([count(p, i), count(q, i)])
    }
    await erase()
    await restore(q)
    await count(q, 0)
  }
  console.log(
    'Relecture complète et fiche réparée',
    expected.slice(0, 3),
    '· deux onglets · ±24 h · deux parties simultanées',
  )
  await q.close()
  // Injection déterministe, car Chrome peut réserver de la place avant une baisse de quota.
  await p.addInitScript(() => {
    if (sessionStorage.getItem('quota') !== 'test') return
    const transaction = IDBDatabase.prototype.transaction
    IDBDatabase.prototype.transaction = function (store, mode, ...args) {
      if (this.name === 'brume18-statistiques' && mode === 'readwrite')
        throw new DOMException('Quota', 'QuotaExceededError')
      return transaction.call(this, store, mode, ...args)
    }
  })
  await p.evaluate(() => sessionStorage.setItem('quota', 'test'))
  remote = { ...G.view(g, 0), matchId: G.create([1, 2, 4], 2, 123).matchId }
  await restore(p)
  await p.getByText(/Statistiques non enregistrées/).waitFor()
  await count(p, 0)
  await p.evaluate(() => sessionStorage.removeItem('quota'))
  await restore(p)
  await count(p, 1)
  console.log('QuotaExceededError injectée puis reprise OK')
  await p.addInitScript(() =>
    Object.defineProperty(window, 'indexedDB', { value: undefined }),
  )
  await p.reload()
  await click('Statistiques')
  await p.getByText(/Stockage indisponible/).waitFor()
  assert.deepEqual(errors, [])
  console.log('Chrome OK')
} finally {
  await browser.close()
}
