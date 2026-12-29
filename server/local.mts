import { sourcePath, checkedFile } from '../scripts/delivery.mts'
import * as crypto from 'node:crypto'
import * as fs from 'node:fs'
import * as http from 'node:http'
import * as os from 'node:os'
import {
  type Room,
  record,
  isRoom,
  operation,
  command,
  createRoom,
  updateRoom,
} from '../engine/table.mts'

const rooms = new Map<string, Room>()
let directory: string | null = null
const lifetime = 12 * 3600000
function persist(code: string, r: Room) {
  if (!directory) return
  const file = directory + '/' + code + '.json'
  try {
    fs.writeFileSync(file + '.tmp', JSON.stringify(r), { mode: 0o600 })
    fs.renameSync(file + '.tmp', file)
  } catch (e) {
    throw Error('Sauvegarde indisponible')
  }
}
function restore(dir: string | null, now = Date.now()) {
  directory = dir
  rooms.clear()
  if (!dir) return
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 })
  for (let name of fs.readdirSync(dir)) {
    if (!/^[A-F0-9]{8}\.json$/.test(name)) continue
    try {
      const file = dir + '/' + name
      const r: unknown = JSON.parse(fs.readFileSync(file, 'utf8'))
      if (!isRoom(r)) throw Error('Sauvegarde invalide')
      if (now - r.last > lifetime) {
        fs.unlinkSync(file)
        continue
      }
      r.seen = r.keys.map(() => 0)
      rooms.set(name.slice(0, 8), r)
    } catch (e) {
      console.error('Lecture impossible', name, String(e))
    }
  }
}
function cleanup() {
  for (let [code, r] of rooms)
    if (Date.now() - r.last > lifetime) {
      rooms.delete(code)
      if (directory)
        fs.rmSync(directory + '/' + code + '.json', { force: true })
    }
}
function valid(ok: unknown, msg = 'Salon ou session introuvable'): asserts ok {
  if (!ok) throw Error(msg)
}
function token() {
  return crypto.randomBytes(24).toString('hex')
}
function addresses(port: number) {
  let interfaces
  try {
    interfaces = os.networkInterfaces()
  } catch {
    return []
  }
  return Object.values(interfaces)
    .flatMap((x) => x ?? [])
    .filter((x) => x.family === 'IPv4' && !x.internal)
    .map((x) => 'http://' + x.address + ':' + port)
}
function api(input: unknown, now = Date.now()) {
  valid(record(input) && operation(input.op), 'Requête invalide')
  let cmd = command(input, input.op)
  const { op } = cmd
  let { code } = cmd
  let original
  if (op === 'create') {
    valid(rooms.size < 100, 'Table indisponible')
    do {
      code = crypto.randomBytes(4).toString('hex').toUpperCase()
    } while (rooms.has(code))
    const key = token()
    original = createRoom(cmd, now, key)
    cmd = { ...cmd, code, key }
  }
  original ??= rooms.get(code)
  valid(original)
  // Historical frames are immutable. Copy only their list on long games.
  const r: Room =
    op === 'watch'
      ? original
      : structuredClone({
          ...original,
          g: original.g && { ...original.g, timeline: undefined },
        })
  if (op !== 'watch' && r.g && original.g?.timeline)
    r.g.timeline = original.g.timeline.slice()
  const rev = r.g?.rev,
    substitutes = r.g?.substitutes?.length
  const result = updateRoom(r, cmd, now, {
    token,
    pick: (size) => crypto.randomInt(size),
  })
  if (
    op !== 'watch' &&
    (op !== 'poll' ||
      rev !== r.g?.rev ||
      substitutes !== r.g?.substitutes?.length ||
      now - (r.saved ?? 0) > 60000)
  ) {
    r.saved = now
    persist(code, r)
  }
  if (op !== 'watch') rooms.set(code, r)
  return result
}
type RequestData = {
  url?: string
  method?: string
  headers?: http.IncomingHttpHeaders
  socket?: { localPort?: number }
  [Symbol.asyncIterator]?: () => AsyncIterator<string | Buffer>
}
async function handler(
  req: RequestData,
  res: {
    writeHead(status: number, headers: Record<string, string>): void
    end(body: string | Buffer): void
  },
) {
  const send = (
    status: number,
    body: string | Buffer,
    type = 'application/json',
  ) => {
    res.writeHead(status, {
      'Content-Type': type + '; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy':
        "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'",
    })
    res.end(body)
  }
  try {
    let path = (req.url ?? '').split('?')[0]
    if (req.method === 'GET') {
      if (path === '/') path = '/index.html'
      if (
        ![
          '/index.html',
          '/favicon.svg',
          '/favicon.ico',
          '/apple-touch-icon.png',
          '/LICENSE.txt',
          '/THIRD-PARTY.txt',
          '/cartes/table/tapis.png',
          '/cartes/table/territoires.png',
          '/dist/app.js',
          '/dist/lab.js',
          '/dist/app.css',
          '/Cartes.html',
          '/Regles.html',
        ].includes(path) &&
        !/^\/cartes\/v18\/(?:memo|(?:plateau|fiche)-[24])\.svg$/.test(path) &&
        !/^\/cartes\/v17\/(hero-00[0-5]\.png|(?:fiche-[0-5]|memo)\.jpg)$/.test(
          path,
        ) &&
        !/^\/cartes\/v16\/[ade][0-9]{1,2}\.jpg$/.test(path)
      )
        return send(404, '', 'text/plain')
      return send(
        200,
        fs.readFileSync(
          checkedFile(sourcePath(path.slice(1)), import.meta.dirname + '/..'),
        ),
        path.endsWith('.ico')
          ? 'image/x-icon'
          : path.endsWith('.svg')
            ? 'image/svg+xml'
            : path.endsWith('.png')
              ? 'image/png'
              : path.endsWith('.jpg')
                ? 'image/jpeg'
                : path.endsWith('.html')
                  ? 'text/html'
                  : path.endsWith('.txt')
                    ? 'text/plain'
                    : path.endsWith('.css')
                      ? 'text/css'
                      : 'text/javascript',
      )
    }
    valid(
      path === '/table' &&
        req.method === 'POST' &&
        req.headers?.['content-type'] === 'application/json',
      'Requête invalide',
    )
    if (req.headers?.origin)
      valid(
        req.headers.origin === 'http://' + req.headers.host,
        'Origine incompatible',
      )
    let data = ''
    const stream = req[Symbol.asyncIterator]?.()
    valid(stream)
    for await (let chunk of { [Symbol.asyncIterator]: () => stream }) {
      data += chunk
      valid(data.length < 4096, 'Requête trop longue')
    }
    let result = api(JSON.parse(data))
    if (result.waiting)
      Object.assign(result, { urls: addresses(req.socket?.localPort ?? 8787) })
    send(200, JSON.stringify(result))
  } catch (err) {
    send(
      400,
      JSON.stringify({
        error: err instanceof Error ? err.message : 'Requête invalide',
      }),
    )
  }
}
if (import.meta.main) {
  restore(import.meta.dirname + '/..' + '/.parties-v18')
  let port = Number(process.env.PORT || 8787)
  http.createServer(handler).listen(port, '0.0.0.0', () => {
    console.log(
      'Brumegarde — sur ce PC http://localhost:' +
        port +
        '\nSur le même réseau privé ' +
        addresses(port).join(' ou ') +
        '\nGarde cette fenêtre ouverte pendant la partie. Ctrl+C pour fermer.',
    )
  })
  setInterval(cleanup, 600000).unref()
}
export { api, handler, restore, addresses }
