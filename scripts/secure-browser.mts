import { record } from '../engine/validation.mts'
import { executablePath } from './chrome.mts'
import { chromium } from 'playwright-core'
import { endpoint } from '../api/table.ts'
import { setup } from '../tests/shared.mts'
import assert from 'node:assert/strict'
import { resolve } from 'node:path'
const browser = await chromium.launch({
  executablePath,
})
const origin = 'https://table.invalid'
let state = setup(),
  cut: string | null = null,
  accepted: (() => void) | undefined
try {
  const context = await browser.newContext({
    viewport: { width: 360, height: 800 },
    reducedMotion: 'reduce',
    hasTouch: true,
  })
  const page = await context.newPage()
  page.setDefaultTimeout(10000)
  let before = true,
    after = true
  const errors: string[] = []
  page.on('pageerror', (err) => errors.push(err.message))
  async function intercept(route: import('playwright-core').Route) {
    const request = route.request()
    const url = new URL(request.url())
    assert.equal(url.origin, origin)
    if (url.pathname !== '/table') {
      const path = resolve(
        'public' + (url.pathname === '/' ? '/index.html' : url.pathname),
      )
      assert.ok(path.startsWith(resolve('public') + '/'))
      if (url.pathname === '/favicon.ico') return route.fulfill({ status: 204 })
      return route.fulfill({ path })
    }
    const cmd: unknown = request.postDataJSON()
    assert.ok(record(cmd) && typeof cmd.op === 'string')
    if (cmd.op === 'ready' && before) {
      before = false
      return route.abort()
    }
    const req = {
      method: 'POST',
      headers: await request.allHeaders(),
      body: cmd,
      socket: {},
    }
    const headers: Record<string, string> = {}
    const res = {
      statusCode: 0,
      body: '',
      setHeader(k: string, v: string) {
        headers[k] = v
      },
      end(body: string) {
        this.body = body
      },
    }
    await endpoint(state.ops[0], origin)(req, res)
    if (cmd.op === cut && res.statusCode === 200) {
      cut = null
      await route.abort()
      accepted?.()
      return
    }
    if (cmd.op === 'ready' && after) {
      after = false
      return route.abort()
    }
    return route.fulfill({ status: res.statusCode, headers, body: res.body })
  }
  await context.route('**/*', intercept)
  async function check() {
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth),
      360,
    )
    assert.deepEqual(errors, [])
  }
  await page.goto(origin)
  await check()
  await page.locator('.launch').focus()
  await page.keyboard.press('Enter')
  await page.locator('.players').waitFor()
  assert.equal(await page.locator('.players details').count(), 6)
  assert.equal(
    await page
      .locator('.players summary small')
      .filter({ hasText: /^IA$/ })
      .count(),
    5,
  )
  await check()
  await page.reload()
  await page.getByLabel('Joueurs humains').selectOption('1')
  await page.getByText('Créer une table à 1', { exact: true }).tap()
  await page.locator('.waiting').waitFor()
  await check()
  const tab = await page.context().newPage()
  const invitation = await page.locator('.waiting strong').innerText()
  const cookie = async () =>
    (await page.context().cookies(origin)).find((c) =>
      c.name.startsWith('__Host-brume-'),
    )?.value
  const host = await cookie()
  assert.ok(host)
  await tab.goto(origin + '/#table=' + invitation)
  await tab.locator('.hero').nth(1).click()
  await tab.getByText('Rejoindre', { exact: true }).click()
  await tab.getByRole('alert').filter({ hasText: 'déjà une place' }).waitFor()
  assert.equal(await cookie(), host)
  assert.equal(state.read().room.keys.length, 1)
  await tab.close()
  await page.getByText('Je suis prêt', { exact: true }).tap()
  await page.locator('.players').waitFor()
  assert.equal(before || after, false)
  assert.equal(state.read().room.g?.rev, 0)
  assert.deepEqual(
    Object.keys(
      await page.evaluate(() =>
        JSON.parse(localStorage.getItem('brume18-session') ?? 'null'),
      ),
    ),
    ['code'],
  )
  await page.reload()
  await page.getByText('Retrouver ma table').tap()
  await page.locator('.players').waitFor()
  assert.match(await page.locator('.mat h2').innerText(), /Grobalde/)
  assert.equal(state.read().room.g?.rev, 0)
  await check()
  console.log(
    '360 px, clavier, tactile, solo, HTTPS simulé, coupure avant et après confirmation et reprise validés',
  )
  await context.close()
  for (const locks of [true, false])
    for (const mode of ['create', 'join', 'race', 'blocked', 'existing']) {
      state = setup()
      const ctx = await browser.newContext()
      ctx.setDefaultTimeout(10000)
      await ctx.route('**/*', intercept)
      if (!locks)
        await ctx.addInitScript(() => {
          Object.defineProperty(navigator, 'locks', { value: undefined })
        })
      if (mode === 'blocked' || mode === 'existing')
        await ctx.addInitScript(() => {
          Object.defineProperty(window, 'indexedDB', { value: undefined })
        })
      const joining = mode === 'join' || mode === 'race'
      const url = joining
        ? origin +
          '/#table=' +
          (await state.send(0, 'create', { n: 6, humans: 4, hero: 0 })).code
        : origin
      const tabs = await Promise.all(
        Array.from({ length: mode === 'race' ? 2 : 1 }, () => ctx.newPage()),
      )
      await Promise.all(
        tabs.map(async (t, i) => {
          await t.goto(url)
          await t
            .locator('.hero')
            .nth(i + 1)
            .click()
        }),
      )
      const first = tabs[0]
      assert.equal(
        await first.evaluate(() => !!navigator.locks?.request),
        locks,
      )
      const identity = '943397a1-e804-499b-9c60-838657a02631'
      if (mode === 'existing')
        await first.evaluate(
          (id) => localStorage.setItem('brume18-browser', id),
          identity,
        )
      const lost = new Promise<void>((resolve) => {
        accepted = resolve
      })
      cut = mode
      await Promise.all(
        tabs.map((t) =>
          t
            .getByText(joining ? 'Rejoindre' : 'Créer une table à deux', {
              exact: true,
            })
            .click(),
        ),
      )
      if (mode === 'blocked') {
        await first
          .getByRole('alert')
          .filter({ hasText: 'Stockage du navigateur indisponible' })
          .waitFor()
        await first.locator('.launch').click()
        await first.locator('.players').waitFor()
      } else if (mode === 'existing') {
        await first.locator('.waiting').waitFor()
        assert.equal(state.read().room.keys.length, 1)
        assert.equal(
          await first.evaluate(() => localStorage.getItem('brume18-browser')),
          identity,
        )
      } else if (mode === 'race') {
        await Promise.all(
          tabs.map((t) =>
            t.locator('.waiting,[role="alert"]').first().waitFor(),
          ),
        )
        assert.equal(
          (
            await Promise.all(tabs.map((t) => t.locator('.waiting').count()))
          ).reduce((a, b) => a + b),
          1,
        )
        assert.equal(state.read().room.keys.length, 2)
      } else {
        await Promise.race([
          lost,
          first.waitForTimeout(5000).then(() => {
            throw Error('Coupure non observée')
          }),
        ])
        const seats = state.read().room.keys
        const cookies = async () =>
          (await ctx.cookies(origin)).filter((c) =>
            c.name.startsWith('__Host-brume-'),
          )
        assert.equal((await cookies()).length, 0)
        await first.reload()
        await first.locator('.waiting').waitFor()
        assert.equal((await cookies()).length, 1)
        assert.deepEqual(state.read().room.keys, seats)
        assert.equal(seats.length, joining ? 2 : 1)
        assert.equal(
          await first.evaluate(() =>
            sessionStorage.getItem('brume18-reservation'),
          ),
          null,
        )
        await first.reload()
        await first.getByText('Retrouver ma table').click()
        await first.locator('.waiting').waitFor()
        assert.deepEqual(state.read().room.keys, seats)
      }
      console.log(
        locks ? 'Chrome avec Web Locks' : 'Chrome sans Web Locks',
        mode,
        'OK',
      )
      await ctx.close()
    }
} finally {
  await browser.close()
}
