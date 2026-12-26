import { randomBytes } from 'node:crypto'
import { redisStore } from '../cloud/store.mjs'
import { tables, Invalid } from '../cloud/table.mjs'

export function endpoint(service, origin) {
  return async function handler(req, res) {
    res.setHeader('Cache-Control', 'private, no-store')
    res.setHeader('Content-Type', 'application/json; charset=utf-8')
    res.setHeader('X-Content-Type-Options', 'nosniff')
    function send(status, body) {
      res.statusCode = status
      res.end(JSON.stringify(body))
    }
    try {
      if (
        !origin ||
        !origin.startsWith('https://') ||
        req.headers.origin !== origin ||
        req.method !== 'POST' ||
        !/^application\/json(?:;|$)/i.test(req.headers['content-type'] ?? '')
      )
        return send(403, { error: 'Requête refusée' })
      let cmd = req.body
      if (cmd === undefined) {
        const chunks = []
        let size = 0
        for await (const part of req) {
          size += Buffer.byteLength(part)
          if (size > 4096) throw new Invalid('Commande trop longue')
          chunks.push(Buffer.from(part))
        }
        cmd = Buffer.concat(chunks).toString()
      }
      if (Buffer.byteLength(JSON.stringify(cmd)) > 4096)
        throw new Invalid('Commande trop longue')
      if (typeof cmd === 'string') cmd = JSON.parse(cmd)
      let proof
      if (['prepare', 'create', 'join'].includes(cmd?.op)) {
        if (
          typeof cmd.requestId !== 'string' ||
          !/^[a-f0-9-]{36}$/.test(cmd.requestId)
        )
          throw new Invalid('Commande invalide')
        const prefix = '__Host-reservation-' + cmd.requestId + '='
        proof = req.headers.cookie
          ?.split(/;\s*/)
          .find((x) => x.startsWith(prefix))
          ?.slice(prefix.length)
        if (cmd.op === 'prepare') {
          if (!proof)
            res.setHeader(
              'Set-Cookie',
              prefix +
                randomBytes(32).toString('hex') +
                '; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=600',
            )
          return send(200, { prepared: true })
        }
        if (!proof || !/^[a-f0-9]{64}$/.test(proof))
          throw new Invalid(
            'Preuve de réservation absente ou expirée. Autorise les cookies puis réessaie.',
          )
      }
      const code = typeof cmd?.code === 'string' ? cmd.code.split('-')[0] : ''
      const name = '__Host-brume-' + code + '='
      const cookie = req.headers.cookie
        ?.split(/;\s*/)
        .find((x) => x.startsWith(name))
        ?.slice(name.length)
      const ip =
        req.headers['x-vercel-forwarded-for']?.split(',')[0] ||
        req.socket.remoteAddress
      const { body, token } = await service(cmd, cookie, ip, proof)
      // Replaying an accepted join with the seat already installed needs
      // no Set-Cookie. A refused join never reaches this point.
      if (token && !(cmd.op === 'join' && cookie === token))
        res.setHeader(
          'Set-Cookie',
          '__Host-brume-' +
            body.code.split('-')[0] +
            '=' +
            (body.left ? '' : token) +
            '; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=' +
            (body.left ? 0 : 43200),
        )
      send(200, body)
    } catch (error) {
      if (error instanceof Invalid || error instanceof SyntaxError)
        return send(400, {
          error: error instanceof Invalid ? error.message : 'JSON invalide',
        })
      send(503, { error: 'Service temporairement indisponible' })
    }
  }
}
export default function handle(req, res) {
  const env = process.env
  return endpoint(
    (...args) =>
      tables(
        redisStore(
          env.UPSTASH_REDIS_REST_URL ?? env.KV_REST_API_URL,
          env.UPSTASH_REDIS_REST_TOKEN ?? env.KV_REST_API_TOKEN,
        ),
        env.TABLE_SECRET,
      )(...args),
    env.TABLE_ORIGIN,
  )(req, res)
}
