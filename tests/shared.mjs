import { randomUUID, randomBytes } from 'node:crypto'
import { tables } from '../cloud/table.mjs'
export function setup() {
  let now = 100000,
    state,
    conflicts = 0
  const receipts = new Map(),
    history = []
  const store = {
    async limit() {
      return 1
    },
    async read(code, id) {
      return [state && JSON.parse(state), receipts.get(id)]
    },
    async history(code, offset, count) {
      return history.slice(offset, offset + count)
    },
    async touch(code, version, presence) {
      const snapshot = JSON.parse(state)
      if (snapshot.version !== version) {
        conflicts++
        return 0
      }
      snapshot.version++
      Object.assign(snapshot.room, presence)
      state = JSON.stringify(snapshot)
      return 1
    },
    async save(code, version, next, id, receipt, frames) {
      if (version !== (state ? JSON.parse(state).version : 0)) {
        conflicts++
        return 0
      }
      state = JSON.stringify(next)
      if (id) receipts.set(id, receipt)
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
    return (cmd, cookie, ip, proof = simulatedProof) =>
      run(cmd, cookie, ip, proof)
  }
  const identities = []
  const clients = [],
    ops = [instance(), instance()]
  let code
  async function send(i, op, extra = {}) {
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
  async function start(humans, n = 6) {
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
    tick: (ms) => (now += ms),
    read: () => JSON.parse(state),
    conflicts: () => conflicts,
  }
}
