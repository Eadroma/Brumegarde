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
export function redisStore(url, token) {
  if (!token || !url || new URL(url).protocol !== 'https:') throw Error()
  async function run(...args) {
    const response = await fetch(url, {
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
    const { result, error } = await response.json()
    if (error || result == null) throw Error()
    return result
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
      const snapshot = JSON.parse(state)
      if (snapshot && presence) {
        snapshot.version = Number(version)
        Object.assign(snapshot.room, JSON.parse(presence))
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
      if (id) fields.push('id:' + id, receipt)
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
      return (await run('HMGET', 'brume:18:' + code, ...fields)).map((value) =>
        JSON.parse(value),
      )
    },
  }
}
