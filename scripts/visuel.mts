import { executablePath } from './chrome.mts'
import { scenes } from './scenes.mts'
import { six } from './six.mts'
import { chromium } from 'playwright-core'
import { mkdirSync, writeFileSync, statSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { setTimeout as wait } from 'node:timers/promises'
import * as G from '../engine/rules.mts'

const launch = () =>
  chromium.launch({
    executablePath,
    headless: true,
  })
const output = 'resultats/visuel'
mkdirSync(output, { recursive: true })
async function run() {
  const browser = await launch()
  const data: {
    name: string
    width: number
    w: number
    namesCut: (string | null)[]
    rows: number
    missing: string[]
  }[] = []
  const errors: string[] = []
  try {
    const page = await browser.newPage()
    page.on('pageerror', (err) => errors.push(err.message))
    page.setDefaultTimeout(15000)
    async function start(n: number, width: number, height: number) {
      const g = G.create(
        [0, 1, 2, 3, 4, 5].slice(0, n),
        1,
        [0, 0, 0, 2, 4, 13, 6][n],
      )
      g.turn = g.first = 0
      g.piles[0] = [0]
      g.ps[1].eq = [0, 5]
      g.ps[0].gold = 13
      g.ps[0].hand = [3, 43, 17, 27, 42]
      g.ps[0].r = [1, 2, 0, 3, 1]
      await page.setViewportSize({ width, height })
      await page.goto(pathToFileURL(resolve('pages/index.html')).href)
      await page.evaluate(
        (g) => localStorage.setItem('brume18-solo', JSON.stringify(g)),
        g,
      )
      await page.reload()
      await page.getByText('Reprendre le solo', { exact: true }).click()
      await page.locator('.land').first().waitFor()
      await page.mouse.move(0, 0)
    }
    async function snap(name: string, moving = false) {
      await page.evaluate(() => document.fonts.ready)
      await page.screenshot({
        path: output + '/' + name + '.png',
        fullPage: true,
        animations: moving ? 'allow' : 'disabled',
      })
      data.push(
        await page.evaluate((name) => {
          const rect = (el: Element | null) => {
            if (!el) throw Error()
            const bounds = el.getBoundingClientRect()
            return
            Object.fromEntries(
              (['x', 'y', 'width', 'height'] as const).map((k) => [
                k,
                Math.round(bounds[k]),
              ]),
            )
          }
          return {
            name,
            width: innerWidth,
            height: innerHeight,
            w: document.documentElement.scrollWidth,
            h: document.documentElement.scrollHeight,
            namesCut: [...document.querySelectorAll('.players summary>span>b')]
              .filter((el) => el.scrollWidth > el.clientWidth + 1)
              .map((el) => el.textContent),
            rows: new Set(
              [
                ...document.querySelectorAll<HTMLElement>('.players details'),
              ].map((el) => el.offsetTop),
            ).size,
            missing: [...document.images]
              .filter((el) => el.clientWidth && !el.naturalWidth)
              .map((el) => el.src),
            layout: Object.fromEntries(
              [
                '.players',
                '.mat',
                '.lands',
                '.story',
                '.arena',
                '.hand',
                '.board>.rail',
                '.roll',
              ]
                .filter((s) => document.querySelector(s))
                .map((s) => [s, rect(document.querySelector(s))]),
            ),
          }
        }, name),
      )
      console.log(name)
    }
    async function click(s: string) {
      await page.locator(s).first().click()
      await page.mouse.move(0, 0)
    }
    for (const [width, height] of [
      [360, 800],
      [390, 844],
      [768, 1024],
      [1366, 768],
    ]) {
      await page.setViewportSize({ width, height })
      await page.goto(pathToFileURL(resolve('pages/index.html')).href)
      await click('.seats button:nth-child(2)')
      await click('.profiles summary')
      await click('[data-bot="2"]')
      if (
        await page.evaluate(
          () => document.documentElement.scrollWidth > innerWidth,
        )
      )
        errors.push('Salon trop large à ' + width + ' px')
      await page.screenshot({
        path: output + '/salon-' + width + '.png',
        fullPage: true,
        animations: 'disabled',
      })
    }
    await start(6, 1366, 768)
    await snap('achat')
    await page.locator('[data-seat="1"] summary').hover()
    await page.locator('.playerInfo').waitFor()
    await snap('fiche-adverse')
    await page.keyboard.press('Escape')
    await page.locator('.playerInfo').waitFor({ state: 'hidden' })
    await click('.skip')
    await snap('action')
    await page.locator('.fan .card').first().hover()
    await page.locator('.hover-layer .preview').waitFor()
    await snap('lecture')
    await page.mouse.move(0, 0)
    await click('.land')
    await click('.solo')
    await click('button.roll')
    await wait(260)
    await snap('lancer', true)
    await snap('defi')
    await start(3, 1920, 1080)
    await click('.skip')
    await snap('grand')
    await click('.draw')
    await snap('pioche')
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await start(5, 1280, 720)
    await click('.skip')
    await snap('compact')
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await start(4, 1024, 768)
    await snap('tablette')
    await start(6, 360, 800)
    await snap('mobile-360')
    await start(6, 390, 844)
    await snap('mobile')
    await click('.board-switch button:nth-child(2)')
    await snap('mobile-marche')
    await click('.board-switch button:last-child')
    await snap('mobile-fiche')
    await page.setViewportSize({ width: 844, height: 390 })
    await snap('mobile-paysage')
    await start(4, 768, 1024)
    await snap('tablette-portrait')
    await page.setViewportSize({ width: 1366, height: 768 })
    for (const { name, g, selector, at } of scenes()) {
      await page.evaluate(
        (game) => localStorage.setItem('brume18-solo', JSON.stringify(game)),
        g,
      )
      await page.reload()
      await page.getByText('Reprendre le solo', { exact: true }).click()
      const overlay = page.locator(selector)
      await overlay.waitFor()
      await overlay.evaluate((el, time) => {
        const animations = el.getAnimations({ subtree: true })
        if (!animations.length) throw Error('Animation absente ' + el.className)
        for (const animation of animations) {
          animation.pause()
          animation.currentTime = time
        }
      }, at)
      await snap(name, true)
    }
    const won = G.create([0, 1, 2, 3], 1, 371)
    while (won.phase !== 'won' && won.rev < 12000) G.bot(won)
    if (won.phase !== 'won')
      throw Error('Victoire de démonstration introuvable')
    await page.evaluate(
      (g) => localStorage.setItem('brume18-solo', JSON.stringify(g)),
      won,
    )
    await page.reload()
    await page.getByText('Reprendre le solo', { exact: true }).click()
    await page.locator('.victory').waitFor()
    await snap('couronnement')
    await click('.table-menu summary')
    await click('.table-menu button:nth-of-type(2)')
    await page.getByRole('button', { name: 'Laboratoire et carnet' }).click()
    await click('.notebook summary')
    await page.locator('.trend').waitFor()
    await page.screenshot({
      path: output + '/carnet.png',
      fullPage: true,
      animations: 'disabled',
    })
    writeFileSync(output + '/mesures.json', JSON.stringify(data, null, 2))
    for (const d of data) {
      if (d.w > d.width) errors.push(d.name + ' • débordement horizontal')
      if (d.missing.length)
        errors.push(d.name + ' • images manquantes ' + d.missing.join(', '))
      if (d.namesCut.length)
        errors.push(d.name + ' • noms tronqués ' + d.namesCut.join(', '))
      if (d.width >= 981 && d.rows !== 1)
        errors.push(d.name + ' • portraits sur plusieurs lignes')
    }
    await six(browser, output)
    if (errors.length) throw Error(errors.join('\n'))
  } finally {
    await browser.close()
  }
}
{
  let stamp = 0
  const end = Date.now() + 15 * 60 * 1000
  do {
    const current = Math.max(
      ...['pages/dist/app.js', 'pages/dist/app.css'].map(
        (p) => statSync(p).mtimeMs,
      ),
    )
    if (current !== stamp) {
      stamp = current
      try {
        await run()
        process.exitCode = 0
      } catch (e) {
        if (!process.argv.includes('--watch')) throw e
        process.exitCode = 1
        console.error(e)
      }
    }
    if (!process.argv.includes('--watch')) break
    await wait(1200)
  } while (Date.now() < end)
}
