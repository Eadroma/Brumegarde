import { type Room, record, isRoom, integers } from '../engine/table.mts'
import type { Frame } from '../engine/history.mts'
export interface Snapshot {
  room: Room
  version: number
  frames: number
  browsers: Record<string, string>
}
export interface Store {
  limit(id: string): Promise<number>
  read(code: string, id: string): Promise<[Snapshot | null, string | null]>
  history(code: string, offset: number, count: number): Promise<Frame[]>
  touch(
    code: string,
    version: number,
    presence: Pick<Room, 'seen' | 'last'>,
  ): Promise<number>
  save(
    code: string,
    version: number,
    state: Snapshot,
    id: string | null,
    receipt: string | null,
    frames: Frame[],
  ): Promise<number>
}
function snapshotValue(x: unknown): x is Snapshot {
  return (
    record(x) &&
    isRoom(x.room) &&
    Number.isSafeInteger(x.version) &&
    Number.isSafeInteger(x.frames) &&
    record(x.browsers) &&
    Object.values(x.browsers).every((b) => typeof b === 'string')
  )
}
function frameValue(x: unknown): x is Frame {
  return (
    record(x) &&
    Number.isSafeInteger(x.rev) &&
    Array.isArray(x.party) &&
    integers(x.stock) &&
    Array.isArray(x.market)
  )
}
// One Redis hash per room. Compare the room version, not just the game's revision.
// State, receipts and the public replay are committed by a single HSET.
const commit = `
local v = redis.call('HGET',KEYS[1],'v') or '0'
if v ~= ARGV[1] then return 0 end
redis.call('HSET',KEYS[1],unpack(ARGV,2))
redis.call('EXPIRE',KEYS[1],43200)
return 1`
const quota = `
local n = redis.call('INCR',KEYS[1])
if n == 1 then redis.call('EXPIRE',KEYS[1],60) end
return n`
export function redisStore(
  url: string | undefined,
  token: string | undefined,
): Store {
  if (!token || !url || new URL(url).protocol !== 'https:') throw Error()
  const endpoint = url
  async function run(op: 'EVAL', ...args: (string | number)[]): Promise<number>
  async function run(op: 'HMGET', ...args: string[]): Promise<(string | null)[]>
  async function run(...args: (string | number)[]) {
    const response = await fetch(endpoint, {
      method: 'POST',
      redirect: 'error',
      signal: AbortSignal.timeout(3000),
      headers: {
        authorization: 'Bearer ' + token,
        'content-type': 'application/json',
      },
      body: JSON.stringify(args),
    })
    if (!response.ok) throw Error()
    const payload: unknown = await response.json()
    if (!record(payload) || payload.error) throw Error()
    const result = payload.result
    if (
      args[0] === 'EVAL' &&
      typeof result === 'number' &&
      Number.isSafeInteger(result)
    )
      return result
    if (
      args[0] === 'HMGET' &&
      Array.isArray(result) &&
      result.length === args.length - 2 &&
      result.every((v) => v === null || typeof v === 'string')
    )
      return result
    throw Error('Réponse Redis invalide')
  }
  return {
    limit: (id) => run('EVAL', quota, 1, 'brume:quota:' + id),
    async read(code, id) {
      const [state, receipt, version, presence] = await run(
        'HMGET',
        'brume:18:' + code,
        'state',
        'id:' + id,
        'v',
        'presence',
      )
      if (state === null) return [null, receipt]
      const snapshot: unknown = JSON.parse(state)
      if (!snapshotValue(snapshot)) throw Error('Table invalide')
      if (snapshot && presence) {
        snapshot.version = Number(version)
        const update: unknown = JSON.parse(presence)
        if (
          !Number.isSafeInteger(snapshot.version) ||
          !record(update) ||
          !integers(update.seen) ||
          typeof update.last !== 'number'
        )
          throw Error()
        snapshot.room.last = update.last
        snapshot.room.seen = update.seen
      }
      return [snapshot, receipt]
    },
    async touch(code, version, presence) {
      return run(
        'EVAL',
        commit,
        1,
        'brume:18:' + code,
        String(version),
        'v',
        String(version + 1),
        'presence',
        JSON.stringify(presence),
      )
    },
    async save(code, version, state, id, receipt, frames) {
      const fields = [
        'v',
        String(version + 1),
        'state',
        JSON.stringify(state),
        'presence',
        '',
      ]
      if (id && receipt) fields.push('id:' + id, receipt)
      for (const frame of frames)
        fields.push('f:' + frame.rev, JSON.stringify(frame))
      return run(
        'EVAL',
        commit,
        1,
        'brume:18:' + code,
        String(version),
        ...fields,
      )
    },
    async history(code, offset, count) {
      const fields = Array.from(
        { length: count },
        (_, i) => 'f:' + (offset + i),
      )
      return (await run('HMGET', 'brume:18:' + code, ...fields)).map(
        (value) => {
          if (!value) throw Error()
          const frame: unknown = JSON.parse(value)
          if (!frameValue(frame)) throw Error()
          return frame
        },
      )
    },
  }
}
