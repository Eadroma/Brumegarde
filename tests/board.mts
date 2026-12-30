import { build } from 'esbuild'
import { createRequire } from 'node:module'
import { unlinkSync } from 'node:fs'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as G from '../engine/rules.mts'

const outfile = 'tests/.board-' + process.pid + '.cjs'
await build({
  entryPoints: ['src/board/Board.tsx'],
  bundle: true,
  platform: 'node',
  packages: 'external',
  outfile,
})
const require = createRequire(import.meta.url)
const { Board }: typeof import('../src/board/Board.tsx') = require(
  '../' + outfile,
)
unlinkSync(outfile)
for (const n of [3, 4, 5, 6])
  test('Rendu des phases de jeu à ' + n + ' jusqu’au trône', () => {
    const seen = new Set()
    const g = G.create(
      Array.from({ length: n }, (_, i) => i),
      1,
      100 + n,
    )
    for (let step = 0; step < 5000; step++) {
      const phase = g.phase,
        actor = G.actor(g)
      const i = actor < 0 ? 0 : actor
      if (!seen.has(phase)) {
        const v = G.view(g, i)
        const markup = renderToStaticMarkup(
          createElement(Board, {
            v,
            stats() {},
            table: {
              view: v,
              session: null,
              paused: false,
              setPaused() {},
              setSpeed() {},
              error: '',
              setError() {},
              busy: false,
              home() {},
              start() {},
              watch() {},
              resume() {},
              async send() {},
              canRestore: false,
              restore() {},
              isSolo: true,
              choose() {},
              seed: g.initial,
              speed: 1,
            },
          }),
        )
        assert.doesNotMatch(markup, /undefined|NaN|a-1\.jpg/, phase)
        assert.match(markup, /class="players"/)
        if (phase === 'won') assert.match(markup, /remporte la couronne/)
        else assert.ok(v.options.length)
        seen.add(phase)
      }
      if (phase === 'won') break
      G.bot(g)
    }
    assert.ok(seen.has('adjust') && seen.has('won'))
  })

test('Même graine et conditions initiales, prix du sac variable', async () => {
  const outfile = 'tests/.storage-' + process.pid + '.cjs'
  await build({
    entryPoints: ['src/session/storage.ts'],
    bundle: true,
    platform: 'node',
    packages: 'external',
    outfile,
  })
  const { newSolo }: typeof import('../src/session/storage.ts') = require(
    '../' + outfile,
  )
  unlinkSync(outfile)
  const partial = () =>
    newSolo(
      1,
      5,
      { seed: '144', price: 8, fixed: false },
      false,
      [4, 2],
    ).ps.map((p) => p.h)
  const ids = partial()
  assert.deepEqual(ids.slice(0, 3), [1, 4, 2])
  assert.equal(new Set(ids).size, 5)
  assert.deepEqual(ids, partial())
  const g = newSolo(1, 5, { seed: '144', price: 8, fixed: false })
  const h = newSolo(1, 5, { seed: '144', price: 12, fixed: false })
  assert.equal(g.prices.bag, 8)
  assert.equal(h.prices.bag, 12)
  for (const field of [
    'deck',
    'ps',
    'shop',
    'piles',
    'turn',
    'bag',
    'seed',
  ] as const)
    assert.deepEqual(g[field], h[field])
})
