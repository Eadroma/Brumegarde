import { required } from './required.mts'
import test from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { setup } from './shared.mts'
import { endpoint } from '../api/table.ts'
import { createBot } from '../engine/bots.mts'
import * as G from '../engine/rules.mts'

test('18 compositions, vues filtrées et sièges stables', async () => {
  for (let n = 3; n <= 6; n++)
    for (let h = 1; h <= n; h++) {
      const s = setup()
      await s.start(h, n)
      for (let i = 0; i < h; i++) {
        const { view, code, watchCode, key } = await s.send(i, 'poll')
        assert.ok(view)
        assert.equal(key, undefined)
        assert.equal(view.me, i)
        assert.equal(view.ps.length, n)
        assert.equal(view.ps.filter((p) => p.bot).length, n - h)
        assert.equal(view.ps.filter((p) => p.hand).length, 1)
        assert.equal(required(view.ps[i].hand).length, 2)
        assert.equal(view.seed, null)
        await assert.rejects(s.send(9, 'watch', { code }))
        const spec = await s.send(9, 'watch', { code: watchCode })
        assert.ok(required(spec.view).ps.every((p) => !p.hand && !p.r))
      }
    }
})
test('Dernière place concurrente, confirmation répétée et refus sans mutation', async () => {
  const s = setup()
  const requestId = randomUUID()
  const host = await s.send(0, 'create', {
    hero: 0,
    n: 6,
    humans: 6,
    requestId,
  })
  const key = s.clients[0]
  assert.equal(
    (await s.send(0, 'create', { hero: 0, n: 6, humans: 6, requestId })).code,
    host.code,
  )
  assert.equal(key, s.clients[0])
  for (let i = 1; i < 5; i++) await s.send(i, 'join', { hero: i })
  const results = await Promise.allSettled(
    [5, 6].map((i) => s.send(i, 'join', { hero: 5 })),
  )
  assert.equal(results.filter((r) => r.status === 'fulfilled').length, 1)
  const reason: unknown = required(
    results.find((r) => r.status === 'rejected'),
  ).reason
  assert.ok(reason instanceof Error)
  assert.match(reason.message, /complète/)
  assert.equal(s.conflicts(), 1)
  const ready = { requestId: randomUUID() }
  await Promise.all([s.send(0, 'ready', ready), s.send(0, 'ready', ready)])
  assert.equal(required(s.read().room.ready)[0], true)
  const before = s.read()
  await assert.rejects(s.send(1, 'release', { index: 2 }))
  assert.deepEqual(s.read(), before)
})
test('Hôte absent après 15 s, reprise et expiration après 12 h', async () => {
  const s = setup()
  await s.start(2)
  s.tick(15001)
  assert.deepEqual((await s.send(1, 'poll')).absent, [0])
  assert.equal(required((await s.send(0, 'poll')).view).me, 0)
  assert.equal((await s.send(1, 'poll')).offline, false)
  s.tick(43200001)
  await assert.rejects(s.send(0, 'poll'), /introuvable/)
})
for (const humans of [1, 2, 6])
  test(
    'Fin de partie, perte de réponse et relecture à ' + humans + ' humain(s)',
    async () => {
      const s = setup()
      await s.start(humans)
      let offered: number | undefined,
        duplicate = false,
        raced = false
      for (let j = 0; j < 8000; j++) {
        const {
          room: { g },
        } = s.read()
        assert.ok(g)
        if (g.phase === 'won') break
        const actor = G.actor(g)
        if (actor >= humans) {
          s.tick(2500)
          const polls = Array.from({ length: humans }, (_, i) =>
            s.send(i, 'poll'),
          )
          if (!raced) polls.push(s.send(0, 'poll'))
          await Promise.all(polls)
          assert.equal(required(s.read().room.g).rev, g.rev + 1)
          raced = true
          continue
        }
        const copy = { ...g, offered }
        let index
        createBot({
          ...G,
          rand: (_, n) => (j * 7) % n,
          step: (_, who, k) => {
            assert.equal(who, actor)
            index = k
          },
        })(copy)
        offered = copy.offered
        const cmd = { index, rev: g.rev, requestId: randomUUID() }
        if (!duplicate) {
          const before = s.read()
          await assert.rejects(
            s.send(actor, 'move', { index: 999999, rev: g.rev }),
          )
          assert.deepEqual(s.read(), before)
          await Promise.all([
            s.send(actor, 'move', cmd),
            s.send(actor, 'move', cmd),
          ])
          await s.send(actor, 'move', cmd)
          duplicate = true
        } else await s.send(actor, 'move', cmd)
        assert.equal(required(s.read().room.g).rev, g.rev + 1)
      }
      const final = required(s.read().room.g)
      assert.equal(final.phase, 'won')
      assert.ok(duplicate)
      s.tick(16000)
      for (let i = 0; i < humans; i++) {
        const result = await s.send(i, 'poll')
        assert.equal(required(result.view).winner, final.winner)
        assert.equal(required(result.view).me, i)
        assert.equal(result.frames, final.rev + 1)
        assert.deepEqual(required(result.view).timeline, final.timeline)
        const page = await s.send(i, 'history', { offset: final.rev })
        assert.equal(page.frames[0].winner, final.winner)
        await assert.rejects(s.send(i, 'move', { index: 0, rev: final.rev }))
        assert.equal(required(s.read().room.g).rev, final.rev)
      }
    },
  )
test('POST HTTPS, cookie protégé et panne de stockage', async () => {
  const s = setup(),
    origin = 'https://local.invalid'
  const handle = endpoint(s.ops[0], origin)
  const body = {
    op: 'create',
    browser: randomUUID(),
    n: 6,
    humans: 3,
    hero: 0,
    requestId: randomUUID(),
  }
  async function post(url: string, cmd: unknown = body, cookie = '') {
    const headers: Record<string, string> = {}
    const res = {
      statusCode: 0,
      value: {} as Record<string, unknown>,
      setHeader(k: string, v: string) {
        headers[k] = v
      },
      end(raw: string) {
        this.value = JSON.parse(raw)
      },
    }
    await handle(
      {
        body: cmd,
        method: 'POST',
        socket: {},
        headers: { origin: url, 'content-type': 'application/json', cookie },
      },
      res,
    )
    return { headers, status: res.statusCode, value: res.value }
  }
  assert.equal((await post('https://other.invalid')).status, 403)
  const prepare = async (requestId: string) =>
    (await post(origin, { op: 'prepare', requestId })).headers[
      'Set-Cookie'
    ].split(';')[0]
  const proof = await prepare(body.requestId)
  const { headers, value, status } = await post(origin, body, proof)
  const thief = await post(origin, body, await prepare(body.requestId))
  assert.equal(thief.status, 400)
  assert.equal(thief.headers['Set-Cookie'], undefined)
  const replay = await post(origin, body, proof)
  assert.equal(replay.headers['Set-Cookie'], headers['Set-Cookie'])
  const secondId = randomUUID()
  assert.equal(status, 200)
  assert.match(headers['Set-Cookie'], /HttpOnly; Secure; SameSite=Strict/)
  assert.equal(value.key, undefined)
  const hostCookie = headers['Set-Cookie'].split(';')[0]
  const second = await post(
    origin,
    {
      op: 'join',
      hero: 1,
      code: value.code,
      browser: randomUUID(),
      requestId: secondId,
    },
    hostCookie + '; ' + (await prepare(secondId)),
  )
  assert.equal(second.status, 400)
  assert.equal(second.headers['Set-Cookie'], undefined)
  assert.equal(s.read().room.keys.length, 1)
  const poll = { op: 'poll', code: value.code, requestId: randomUUID() }
  assert.equal((await post(origin, poll)).status, 400)
  const cookie = headers['Set-Cookie'].split(';')[0]
  assert.equal((await post(origin, poll, cookie)).status, 200)
  s.store.read = () => {
    throw Error('storage-diagnostic')
  }
  const err = await post(origin, poll, cookie)
  assert.equal(err.status, 503)
  assert.ok(!JSON.stringify(err).includes('storage-diagnostic'))
})
test('Couronne, surplus et dés restent définitifs pour le siège absent au dernier coup', async () => {
  for (const ending of ['seul', 'surplus', 'égalité']) {
    const s = setup()
    await s.start(3, 3)
    const snapshot = s.read(),
      g = required(snapshot.room.g)
    g.first = 0
    g.turn = 2
    g.ps[0].r.fill(2)
    if (ending !== 'seul') g.ps[1].r.fill(2)
    if (ending === 'surplus') g.ps[1].r[0]++
    await s.store.save(
      '',
      snapshot.version,
      { ...snapshot, version: snapshot.version + 1 },
      null,
      null,
      [],
    )
    for (const kind of ['skip', 'work', 'finish']) {
      const { view } = await s.send(2, 'poll')
      assert.ok(view)
      const index = view.options.findIndex((o) => o.kind === kind)
      assert.ok(index >= 0)
      await s.send(2, 'move', { index, rev: view.rev })
    }
    const final = (await s.send(2, 'poll')).view
    assert.equal(required(final).phase, 'won')
    if (ending === 'égalité')
      assert.ok(required(final).log.some((line) => line.includes('Départage')))
    else assert.equal(required(final).winner, ending === 'seul' ? 0 : 1)
    s.tick(16000)
    const restored = (await s.send(0, 'poll')).view
    for (const key of [
      'winner',
      'round',
      'turn',
      'log',
      'timeline',
      'metrics',
      'rev',
    ] as const)
      assert.deepEqual(required(restored)[key], required(final)[key])
    const before = s.read()
    await assert.rejects(
      s.send(0, 'move', { index: 0, rev: required(final).rev }),
    )
    assert.deepEqual(s.read(), before)
  }
})
test('Deux onglets sans cookie, demandes concurrentes et répétition après réponse perdue', async () => {
  const s = setup()
  const host = await s.send(0, 'create', { n: 6, humans: 4, hero: 0 })
  const browser = randomUUID()
  const commands = [1, 2].map((hero) => ({
    op: 'join',
    hero,
    browser,
    code: host.code,
    requestId: randomUUID(),
  }))
  const results = await Promise.allSettled(
    commands.map((cmd, i) => s.ops[i](cmd, undefined, 'local')),
  )
  const i = results.findIndex((r) => r.status === 'fulfilled')
  assert.equal(results.filter((r) => r.status === 'fulfilled').length, 1)
  assert.equal(s.conflicts(), 1)
  const accepted = results[i]
  assert.ok(accepted.status === 'fulfilled')
  const token = accepted.value.token
  for (const cookie of [undefined, token]) {
    const replay = await s.ops[1](commands[i], cookie, 'local')
    assert.equal(replay.body.me, 1)
    assert.equal(replay.token, token)
  }
  await assert.rejects(s.send(0, 'join', { hero: 3 }), /déjà une place/)
  assert.equal((await s.send(0, 'poll')).me, 0)
  assert.equal(s.read().room.keys.length, 2)
  await s.ops[1](
    { op: 'leave', code: host.code, requestId: randomUUID() },
    token,
    'local',
  )
  const next = await s.ops[1](
    { ...commands[i], requestId: randomUUID() },
    undefined,
    'local',
  )
  assert.equal(next.body.me, 1)
  assert.notEqual(next.token, token)
})
test('Présence légère, reprise concurrente et fin sans prolongation', async () => {
  const s = setup()
  await s.start(6)
  const original = s.read()
  s.tick(15001)
  await Promise.all(Array.from({ length: 6 }, (_, i) => s.send(i, 'poll')))
  assert.equal(
    s.read().room.seen.every((t) => t === 115001),
    true,
  )
  assert.deepEqual(s.read().room.g, original.room.g)
  s.tick(15001)
  await s.send(0, 'replace', { index: 1 })
  assert.deepEqual(required(s.read().room.g).substitutes, [1])
  await s.send(1, 'poll')
  assert.deepEqual(required(s.read().room.g).substitutes, [])
  const snapshot = s.read()
  required(snapshot.room.g).phase = 'won'
  required(snapshot.room.g).winner = 0
  await s.store.save(
    '',
    snapshot.version,
    { ...snapshot, version: snapshot.version + 1 },
    null,
    null,
    [],
  )
  const end = s.read()
  s.tick(43199999)
  for (let i = 0; i < 6; i++)
    assert.equal(required((await s.send(i, 'poll')).view).winner, 0)
  assert.deepEqual(s.read(), end)
  s.tick(2)
  await assert.rejects(s.send(0, 'poll'), /introuvable/)
})
test('Redis simulé, la présence ne réécrit pas le champ state et sa version protège la décision', async (t) => {
  const { redisStore } = await import('../cloud/store.mts')
  const fields = new Map()
  t.mock.method(
    globalThis,
    'fetch',
    async (_: unknown, options: { body: string }) => {
      const [op, ...args]: [string, ...string[]] = JSON.parse(options.body)
      const reply = (result: unknown) => Response.json({ result })
      if (op === 'HMGET')
        return reply(args.slice(1).map((k) => fields.get(k) ?? null))
      assert.equal(op, 'EVAL')
      const [script, keys, code, version, ...updates] = args
      assert.match(script, /EXPIRE/)
      assert.equal(keys, 1)
      assert.equal(code, 'brume:18:local')
      if (version !== (fields.get('v') ?? '0')) return reply(0)
      for (let i = 0; i < updates.length; i += 2)
        fields.set(updates[i], updates[i + 1])
      return reply(1)
    },
  )
  const store = redisStore('https://local.invalid', randomUUID())
  const sample = (version: number, last: number) => ({
    version,
    browsers: {},
    frames: 0,
    room: { n: 3, ids: [0], keys: ['key'], last, seen: [last] },
  })
  const state = sample(1, 10)
  assert.equal(await store.save('local', 0, state, null, null, []), 1)
  const initial = fields.get('state')
  assert.equal(await store.touch('local', 1, { last: 20, seen: [20] }), 1)
  assert.equal(fields.get('state'), initial)
  assert.equal(await store.save('local', 1, state, null, null, []), 0)
  const [snapshot] = await store.read('local', 'x')
  assert.deepEqual(snapshot, sample(2, 20))
  const next = sample(3, 30)
  assert.equal(await store.save('local', 2, next, null, null, []), 1)
  assert.equal(await store.touch('local', 2, { last: 25, seen: [25] }), 0)
  assert.deepEqual((await store.read('local', 'x'))[0], next)
  fields.set('presence', JSON.stringify({ last: 40, seen: [] }))
  await assert.rejects(store.read('local', 'x'))
  fields.set('presence', '')
  fields.set(
    'state',
    JSON.stringify({ ...next, room: { ...next.room, bots: {} } }),
  )
  await assert.rejects(store.read('local', 'x'))
  for (const bots of [[0], [2, 2], [2, 3]]) {
    fields.set(
      'state',
      JSON.stringify({ ...next, room: { ...next.room, bots } }),
    )
    await assert.rejects(store.read('local', 'x'))
  }
  fields.set(
    'state',
    JSON.stringify({ ...next, room: { ...next.room, bots: [2] } }),
  )
  const [valid] = await store.read('local', 'x')
  assert.ok(valid)
  const { updateRoom, command, isRoom } = await import('../engine/table.mts')
  const joined = updateRoom(
    valid.room,
    command({ hero: 1, code: 'local' }, 'join'),
    31,
    { token: () => 'guest', pick: () => 0 },
  )
  assert.equal(joined.view?.ps[2].h, 2)
  assert.ok(isRoom(valid.room))
  assert.ok(!isRoom({ ...valid.room, bots: [1] }))
  fields.set('f:0', JSON.stringify({ rev: 0, party: [] }))
  await assert.rejects(store.history('local', 0, 1))
})

test('Entrée acceptée, seule la preuve initiale restitue le cookie perdu', async () => {
  const s = setup()
  const { code } = await s.send(0, 'create', { n: 6, humans: 3, hero: 0 })
  const cmd = {
    op: 'join',
    code,
    hero: 1,
    browser: randomUUID(),
    requestId: randomUUID(),
  }
  const proof = 'a'.repeat(64)
  const original = await s.ops[0](cmd, undefined, 'local', proof)
  const before = s.read()
  await assert.rejects(s.ops[1](cmd, undefined, 'local', 'b'.repeat(64)))
  await assert.rejects(s.ops[1]({ ...cmd, hero: 2 }, undefined, 'local', proof))
  const replay = await s.ops[1](cmd, undefined, 'local', proof)
  assert.equal(replay.token, original.token)
  assert.equal(replay.body.me, 1)
  assert.deepEqual(s.read(), before)
})
