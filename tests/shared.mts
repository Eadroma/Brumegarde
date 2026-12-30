import { randomUUID, randomBytes } from 'node:crypto'
import { tables } from '../cloud/table.mts'
import type { Store, Snapshot } from '../cloud/store.mts'
import type { Frame } from '../engine/history.mts'
export function setup() {
  let now = 100000,
    state: Snapshot | null = null,
    conflicts = 0
  const receipts = new Map<string, string>(),
    history: Frame[] = []
  const store: Store = {
    async limit() {
      return 1
    },
    async read(_code, id) {
      return [structuredClone(state), receipts.get(id) ?? null]
    },
    async history(_code, offset, count) {
      return history.slice(offset, offset + count)
    },
    async touch(_code, version, presence) {
      const snapshot = structuredClone(state)
      if (!snapshot) throw Error()
      if (snapshot.version !== version) {
        conflicts++
        return 0
      }
      snapshot.version++
      Object.assign(snapshot.room, presence)
      state = snapshot
      return 1
    },
    async save(_code, version, next, id, receipt, frames) {
      if (version !== (state ? state.version : 0)) {
        conflicts++
        return 0
      }
      state = structuredClone(next)
      if (id && receipt) receipts.set(id, receipt)
      for (const f of frames) history[f.rev] = f
      return 1
    },
  }
  const secret = randomBytes(32).toString('hex')
  const simulatedProof = randomBytes(32).toString('hex')
  const instance = () => {
    const run = tables(
      store,
      secret,
      () => now,
      (n) => 234 % n,
    )
    return (
      cmd: unknown,
      cookie: string | undefined,
      ip: string | undefined,
      proof = simulatedProof,
    ) => run(cmd, cookie, ip, proof)
  }
  const identities: string[] = []
  const clients: string[] = [],
    ops = [instance(), instance()]
  let code: string | undefined
  type Body = Awaited<ReturnType<(typeof ops)[number]>>['body']
  type Session = Exclude<Body, { frames: Frame[] }> & {
    view?: import('../engine/model.mts').View
    offline?: boolean
    key?: never
  }
  async function send(
    i: number,
    op: 'history',
    extra?: object,
  ): Promise<{ frames: Frame[] }>
  async function send(i: number, op: string, extra?: object): Promise<Session>
  async function send(i: number, op: string, extra = {}) {
    const cmd = {
      op,
      requestId: randomUUID(),
      ...(op !== 'create' ? { code } : {}),
      ...(['create', 'join'].includes(op)
        ? { browser: (identities[i] ??= randomUUID()) }
        : {}),
      ...extra,
    }
    const result = await ops[i % 2](cmd, clients[i], 'local')
    if (op === 'create') code = result.body.code
    if (result.token) clients[i] = result.token
    return result.body
  }
  async function start(humans: number, n = 6) {
    await send(0, 'create', { n, hero: 0, humans })
    for (let i = 1; i < humans; i++) await send(i, 'join', { hero: i })
    for (let i = 0; i < humans; i++) await send(i, 'ready')
  }
  return {
    start,
    send,
    clients,
    ops,
    store,
    tick: (ms: number) => (now += ms),
    read: () => {
      if (!state) throw Error()
      return structuredClone(state)
    },
    conflicts: () => conflicts,
  }
}
