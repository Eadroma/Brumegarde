'use strict'
const http = require('node:http'),
  fs = require('node:fs'),
  os = require('node:os'),
  crypto = require('node:crypto')
const { createRoom, updateRoom } = require('./engine/table.mts')
const rooms = new Map()
let directory = null
const lifetime = 12 * 3600000
function persist(code, r) {
  if (!directory) return
  const file = directory + '/' + code + '.json'
  try {
    fs.writeFileSync(file + '.tmp', JSON.stringify(r), { mode: 0o600 })
    fs.renameSync(file + '.tmp', file)
  } catch (e) {
    throw Error('Sauvegarde indisponible')
  }
}
function restore(dir, now = Date.now()) {
  directory = dir
  rooms.clear()
  if (!dir) return
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 })
  for (let name of fs.readdirSync(dir)) {
    if (!/^[A-F0-9]{8}\.json$/.test(name)) continue
    try {
      const file = dir + '/' + name
      const r = JSON.parse(fs.readFileSync(file, 'utf8'))
      if (now - r.last > lifetime) {
        fs.unlinkSync(file)
        continue
      }
      r.seen = r.keys.map(() => 0)
      rooms.set(name.slice(0, 8), r)
    } catch (e) {
      console.error('Lecture impossible', name, e.message)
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
function valid(ok, msg = 'Salon ou session introuvable') {
  if (!ok) throw Error(msg)
}
function token() {
  return crypto.randomBytes(24).toString('hex')
}
function addresses(port) {
  let interfaces
  try {
    interfaces = os.networkInterfaces()
  } catch {
    return []
  }
  return Object.values(interfaces)
    .flat()
    .filter((x) => x.family === 'IPv4' && !x.internal)
    .map((x) => 'http://' + x.address + ':' + port)
}
function api(cmd, now = Date.now()) {
  const { op } = cmd
  let { code } = cmd
  valid(
    [
      'create',
      'join',
      'ready',
      'release',
      'leave',
      'poll',
      'move',
      'watch',
      'replace',
    ].includes(op),
    'Requête invalide',
  )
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
  const r =
    op === 'watch'
      ? original
      : structuredClone({
          ...original,
          g: original.g && { ...original.g, timeline: undefined },
        })
  if (op !== 'watch' && original.g?.timeline)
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
async function handler(req, res) {
  const send = (status, body, type = 'application/json') => {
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
    let path = req.url.split('?')[0]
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
        fs.readFileSync(__dirname + path),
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
        req.headers['content-type'] === 'application/json',
      'Requête invalide',
    )
    if (req.headers.origin)
      valid(
        req.headers.origin === 'http://' + req.headers.host,
        'Origine incompatible',
      )
    let data = ''
    for await (let chunk of req) {
      data += chunk
      valid(data.length < 4096, 'Requête trop longue')
    }
    let result = api(JSON.parse(data))
    if (result.waiting) result.urls = addresses(req.socket.localPort)
    send(200, JSON.stringify(result))
  } catch (err) {
    send(400, JSON.stringify({ error: err.message }))
  }
}
if (require.main === module) {
  restore(__dirname + '/.parties-v18')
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
module.exports = { api, handler, restore, addresses }
