import { createServer } from 'node:http'
import { once } from 'node:events'
import assert from 'node:assert/strict'
import * as server from '../server/local.mts'
import * as G from '../engine/rules.mts'

// Instance temporaire distincte du serveur de jeu et des sauvegardes de la maison.
export async function six(
  browser: import('playwright-core').Browser,
  output: string,
) {
  const http = createServer(server.handler)
  const clients = []
  const errors: string[] = []
  try {
    http.listen(0, '127.0.0.1')
    await once(http, 'listening')
    const address = http.address()
    assert.ok(address && typeof address !== 'string')
    const url = 'http://127.0.0.1:' + address.port
    let invitation = url
    for (let seat = 0; seat < 6; seat++) {
      const tablet = seat === 5
      const page = await browser.newPage({
        hasTouch: tablet,
        viewport: tablet
          ? { width: 768, height: 1024 }
          : { width: 1366, height: 768 },
      })
      clients.push(page)
      page.setDefaultTimeout(7500)
      page.on('pageerror', (err) => errors.push(err.message))
      await page.goto(invitation)
      const hero = page.locator('.hero').nth(seat)
      if (tablet) await hero.tap()
      else await hero.click()
      if (!seat) {
        await page.locator('.seats button').last().click()
        await page.getByLabel('Joueurs humains').selectOption('6')
        await page.getByText('Créer une table à 6', { exact: true }).click()
        invitation =
          url + '/?table=' + (await page.locator('.waiting strong').innerText())
      } else {
        await page.getByText('Rejoindre', { exact: true }).click()
      }
      await page.getByText('Je suis prêt', { exact: true }).click()
    }
    await Promise.all(
      clients.map(async (page, seat) => {
        await page.locator('.players details').last().waitFor()
        assert.equal(await page.locator('.players details').count(), 6)
        assert.ok(
          (await page.locator('.mat h2').innerText()).includes(G.heroes[seat]),
        )
        assert.equal(await page.locator('.fan .card').count(), 2)
      }),
    )
    const touch = clients[5]
    await touch.screenshot({
      path: output + '/six-portrait.png',
      fullPage: true,
    })
    await touch.setViewportSize({ width: 1024, height: 768 })
    await touch.locator('.players summary').first().tap()
    await touch.locator('.playerInfo').waitFor()
    await touch.screenshot({
      path: output + '/six-paysage.png',
      fullPage: true,
    })
    await touch.reload()
    await touch.getByText('Retrouver ma table', { exact: true }).click()
    await touch.locator('.players').waitFor()
    assert.ok(
      (await touch.locator('.mat h2').innerText()).includes(G.heroes[5]),
    )
    assert.deepEqual(errors, [])
    console.log(
      'Six contextes Chrome isolés · partie et retour du sixième joueur',
    )
  } finally {
    await Promise.all(clients.map((p) => p.close()))
    http.close()
  }
}
