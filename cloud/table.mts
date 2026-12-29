import { createHmac, randomInt } from 'node:crypto'
import type { Store } from './store.mts'
import {
  command,
  record,
  operation,
  createRoom,
  updateRoom,
} from '../engine/table.mts'

export class Invalid extends Error {}
function check(ok: unknown, message = 'Requête invalide'): asserts ok {
  if (!ok) throw new Invalid(message)
}
const fields = {
  create: ['hero', 'n', 'humans', 'profiles', 'bots'],
  join: ['hero'],
  poll: [],
  watch: [],
  history: ['offset'],
  move: ['index', 'rev'],
  replace: ['index'],
  release: ['index'],
  ready: [],
  leave: [],
}
function validate(cmd: unknown) {
  check(record(cmd) && (operation(cmd.op) || cmd.op === 'history'))
  check(cmd && typeof cmd.op === 'string' && Object.hasOwn(fields, cmd.op))
  const { op, requestId } = cmd
  const allowed = ['op', 'requestId', ...fields[op]]
  if (op !== 'create') allowed.push('code')
  if (op === 'create' || op === 'join') {
    allowed.push('browser')
    check(
      typeof cmd.browser === 'string' && /^[a-f0-9-]{36}$/.test(cmd.browser),
    )
  }
  check(Object.keys(cmd).every((k) => allowed.includes(k)))
  for (const name of fields[op]) {
    if (['bots', 'profiles'].includes(name)) continue
    check(
      typeof cmd[name] === 'number' &&
        Number.isSafeInteger(cmd[name]) &&
        cmd[name] >= 0,
    )
  }
  if (op !== 'history')
    check(typeof requestId === 'string' && /^[a-f0-9-]{36}$/.test(requestId))
  if (op !== 'create')
    check(
      typeof cmd.code === 'string' &&
        /^[A-F0-9]{16}(-[A-F0-9]{24})?$/.test(cmd.code),
    )
  try {
    return {
      ...command(cmd, op === 'history' ? 'watch' : op),
      op,
      requestId,
      browser: cmd.browser,
      offset: typeof cmd.offset === 'number' ? cmd.offset : 0,
    }
  } catch {
    throw new Invalid('Requête invalide')
  }
}
export function tables(
  store: Store,
  secret: string | undefined,
  clock = Date.now,
  pick: (size: number) => number = randomInt,
) {
  if (!secret || secret.length < 32) throw Error()
  const mac = (s: string) =>
    createHmac('sha256', secret).update(s).digest('hex').toUpperCase()
  return async function execute(
    input: unknown,
    cookie: string | undefined,
    ip: string | undefined,
    proof?: string,
  ) {
    const cmd = validate(input)
    const { op, requestId } = cmd
    const creating = op === 'create',
      enrolling = creating || op === 'join'
    if (enrolling)
      check(
        typeof proof === 'string' && /^[a-f0-9]{64}$/.test(proof),
        'Preuve de réservation absente',
      )
    const code = creating
      ? mac('code:' + requestId).slice(0, 16)
      : cmd.code.split('-')[0]
    const invitation = code + '-' + mac('join:' + code).slice(0, 24)
    const watchCode = code + '-' + mac('watch:' + code).slice(0, 24)
    const observer =
      op === 'watch' || (op === 'history' && cmd.code === watchCode)
    if (!creating)
      check(
        cmd.code === (observer ? watchCode : invitation),
        'Invitation invalide',
      )
    check((await store.limit(mac('ip:' + ip))) <= 900, 'Trop de requêtes')
    if (enrolling)
      check((await store.limit(mac('entry:' + ip))) <= 30, 'Trop de tentatives')
    check((await store.limit(mac('room:' + code))) <= 1200, 'Table occupée')
    const token = enrolling ? mac('seat:' + code + ':' + requestId) : cookie
    if (!observer)
      check(
        typeof token === 'string' && /^[A-F0-9]{64}$/.test(token),
        'Session introuvable',
      )
    const key = mac('key:' + token)
    const id = mac('id:' + key + ':' + requestId)
    // A replay of an enrollment must prove possession of the original
    // HttpOnly reservation cookie, even when the seat cookie was lost.
    const receipt = mac((enrolling ? proof + ':' : '') + JSON.stringify(input))
    for (let attempt = 0; attempt < 10; attempt++) {
      const [state, done] = await store.read(code, id)
      const now = clock()
      if (done) check(receipt === done)
      if (done && op === 'leave') return { body: { code, left: true } }
      if (creating && state && !done)
        throw new Invalid('Invitation déjà utilisée')
      if (!creating || done)
        check(
          state && now - state.room.last <= 43200000,
          'Salon ou session introuvable',
        )
      const version = state?.version ?? 0
      if (op === 'history') {
        check(state)
        check(observer || state.room.keys.includes(key), 'Session introuvable')
        check(state.room.g?.phase === 'won' && cmd.offset < state.frames)
        return {
          body: {
            frames: await store.history(
              code,
              cmd.offset,
              Math.min(60, state.frames - cmd.offset),
            ),
          },
        }
      }
      const browsers = state?.browsers ?? {}
      const browser = enrolling
        ? mac('browser:' + code + ':' + cmd.browser)
        : null
      if (op === 'join') {
        check(state)
        const current = cookie && mac('key:' + cookie)
        check(
          !state.room.keys.some(
            (k) =>
              (k === current || browsers[k] === browser) &&
              !(done && k === key),
          ),
          'Ce navigateur a déjà une place. Utilise « Retrouver ma table ».',
        )
      }
      const game = state?.room.g
      const rev = game?.rev
      const finished = game?.phase === 'won'
      const returning = game?.substitutes?.includes(
        state?.room.keys.indexOf(key) ?? -1,
      )
      let room, result
      try {
        room = state?.room ?? createRoom(cmd, now, key)
        if ((op !== 'join' && !observer) || done)
          check(room.keys.includes(key), 'Session introuvable')
        // A duplicate must never drive an AI turn or toggle readiness.
        const effective = done ? 'poll' : op
        check(operation(effective))
        if (done) {
          room.next = Infinity
          // Do not simulate a second launch when another participant has returned.
          if (!room.g) {
            const i = room.keys.indexOf(key)
            return {
              token,
              body: {
                code: invitation,
                watchCode,
                waiting: true,
                me: i,
                n: room.n,
                humans: room.humans,
                seats: room.ids,
                bots: room.bots,
                ready: room.ready,
                absent: room.seen.flatMap((t, j) =>
                  now - t > 15000 ? [j] : [],
                ),
              },
            }
          }
        }
        result = updateRoom(room, { ...cmd, op: effective, code, key }, now, {
          token: () => key,
          pick,
        })
      } catch (err) {
        if (err instanceof Invalid) throw err
        if (err instanceof Error && err.constructor === Error)
          throw new Invalid(err.message)
        throw err
      }
      const timeline = room.g?.timeline ?? []
      const frames = timeline.filter((f) => f.rev >= (state?.frames ?? 0))
      const total = (state?.frames ?? 0) + frames.length
      if (room.g?.timeline) room.g.timeline = timeline.slice(-60)
      const { key: unused, ...reply } = result
      const body: typeof reply & { watchCode?: string; frames?: number } = reply
      body.code = observer ? watchCode : invitation
      if (!observer && !body.left) body.watchCode = watchCode
      if (body.view?.phase === 'won') body.frames = total
      if (!observer && !done) {
        if (op === 'poll' && finished) return { body }
        // A poll can start a game, reclaim a seat or advance a bot. Commit
        // those transitions normally. Otherwise only persist the heartbeat.
        if (op === 'poll' && !returning && rev === room.g?.rev) {
          if (
            !(await store.touch(code, version, {
              seen: room.seen,
              last: room.last,
            }))
          )
            continue
          return { body, token }
        }
        if (browser) browsers[key] = browser
        for (const k of Object.keys(browsers))
          if (!room.keys.includes(k)) delete browsers[k]
        const next = { room, browsers, version: version + 1, frames: total }
        if (
          !(await store.save(
            code,
            version,
            next,
            op === 'poll' ? null : id,
            receipt,
            frames,
          ))
        )
          continue
      }
      return { body, token: observer || finished ? undefined : token }
    }
    throw Error('conflit')
  }
}
