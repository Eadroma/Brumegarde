import { executablePath } from './chrome.mts'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { mkdirSync } from 'node:fs'
import { createServer } from 'node:http'
import { chromium } from 'playwright-core'
import * as server from '../server/local.mts'

const output = process.argv[2] || 'resultats/visuel/onglets'
mkdirSync(output, { recursive: true })
const http = createServer(server.handler)
const browser = await chromium.launch({
  executablePath,
})
try {
  http.listen(0, '127.0.0.1')
  await once(http, 'listening')
  const address = http.address()
  assert.ok(address && typeof address !== 'string')
  const url = 'http://127.0.0.1:' + address.port
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    reducedMotion: 'reduce',
  })
  context.setDefaultTimeout(15000)
  const host = await context.newPage(),
    guest = await context.newPage()
  await host.goto(url)
  await host.getByLabel('Joueurs humains').selectOption('2')
  await host.getByText('Créer une table à deux').click()
  const code = await host.locator('.waiting strong').innerText()
  await host.getByText('Je suis prêt').click()
  await guest.goto(url + '/?table=' + code)
  await guest.locator('.hero').nth(1).click()
  await guest.getByText('Rejoindre', { exact: true }).click()
  await guest.getByText('Je suis prêt').click()
  async function identities(stage: string) {
    const names = await Promise.all(
      [host, guest].map(async (page) => {
        await page.locator('.mat h2').waitFor()
        return page.locator('.mat h2').innerText()
      }),
    )
    console.log(stage, names)
    assert.deepEqual(names, ['Grobalde', 'Ploom'])
  }
  async function restore(page: import('playwright-core').Page) {
    await page.reload()
    await page.getByText('Retrouver ma table').click()
  }
  await identities('Départ')
  await restore(host)
  await identities('Hôte rechargé')
  await restore(guest)
  await identities('Invité rechargé')
  await Promise.all([restore(host), restore(guest)])
  await identities('Rechargement simultané')
  await guest.setViewportSize({ width: 360, height: 800 })
  await guest.getByRole('button', { name: 'Ma fiche' }).click()
  for (const [page, name] of [
    [host, 'desktop'],
    [guest, 'mobile'],
  ] as const) {
    await page.locator('.mat details summary').first().click()
    await page.mouse.move(0, 0)
    await page.locator('.mat p').first().waitFor()
    await page.screenshot({
      path: output + '/' + name + '.png',
      fullPage: true,
    })
    await page
      .locator('.mat')
      .screenshot({ path: output + '/' + name + '-panel.png' })
    // Conservative WCAG bound using both opaque stops of the background
    // and each text element's nearest opaque surface, including relics.
    const ratios = await page.locator('.mat').evaluate((mat) => {
      const luminance = (rgb: string) =>
        (rgb.match(/\d+/g) ?? []).slice(0, 3).reduce((sum, n, i) => {
          const c = Number(n) / 255
          return (
            sum +
            [0.2126, 0.7152, 0.0722][i] *
              (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
          )
        }, 0)
      const stops = getComputedStyle(mat).backgroundImage.match(/rgb\([^)]+\)/g)
      if (stops?.length !== 2) throw Error('Fond non mesuré')
      const result: Record<string, number> = {}
      for (const selector of [
        'h2',
        'h3',
        '.coins',
        '.slot',
        'summary',
        'details p',
        'details small',
        '.attributes span:first-child',
        '.attributes b',
        '.relics small',
        '.relics b',
      ]) {
        const el = mat.querySelector(selector)
        if (!el?.getClientRects().length)
          throw Error('Texte absent ' + selector)
        const text = luminance(getComputedStyle(el).color)
        let backgrounds = stops
        for (
          let parent: Element | null = el;
          parent && parent !== mat;
          parent = parent.parentElement
        ) {
          const bg = getComputedStyle(parent).backgroundColor
          if (bg.startsWith('rgb(')) {
            backgrounds = [bg]
            break
          }
        }
        result[selector] = Math.min(
          ...backgrounds.map((bg) => {
            const l = luminance(bg)
            return (Math.max(l, text) + 0.05) / (Math.min(l, text) + 0.05)
          }),
        )
      }
      return result
    })
    console.log(name, ratios)
    assert.ok(Math.min(...Object.values(ratios)) >= 4.5)
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    )
  }
} finally {
  await browser.close()
  http.close()
}
