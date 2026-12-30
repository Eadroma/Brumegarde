import { gameState, integers, record } from './validation.mts'
export { record, integers } from './validation.mts'
import * as G from './rules.mts'
import type { GameState } from './rules.mts'
import { completeRoster, validateBots } from './roster.mts'
import { checkProfiles, defaults } from './profiles.mts'

export interface Command {
  op:
    | 'create'
    | 'join'
    | 'ready'
    | 'poll'
    | 'move'
    | 'watch'
    | 'replace'
    | 'leave'
    | 'release'
  code: string
  hero: number
  n: number
  humans?: number
  bots?: number[]
  profiles?: number[]
  key: string
  index: number
  rev: number
}
export interface Room {
  saved?: number
  n: number
  humans?: number
  bots?: number[]
  profiles?: number[]
  ids: number[]
  keys: string[]
  seen: number[]
  ready?: boolean[]
  last: number
  next?: number
  g?: GameState
}
type Random = { token: () => string; pick: (n: number) => number }
function valid(
  value: unknown,
  message = 'Salon ou session introuvable',
): asserts value {
  if (!value) throw Error(message)
}
function checkHero(h: number) {
  valid(Number.isInteger(h) && h >= 0 && h < 6, 'Choisis un monstre')
}
export function createRoom(
  {
    n,
    hero,
    humans,
    bots = [],
    profiles = defaults,
  }: Pick<Command, 'hero' | 'n' | 'humans' | 'bots' | 'profiles'>,
  now: number,
  key: string,
): Room {
  checkHero(hero)
  const count = humans ?? 2
  valid(
    Number.isInteger(count) &&
      count >= 1 &&
      count <= n &&
      [3, 4, 5, 6].includes(n),
    'Table indisponible',
  )
  validateBots(n, hero, count, bots)
  checkProfiles(profiles)
  return {
    n,
    humans: count,
    bots: [...bots],
    profiles: [...profiles],
    ids: [hero],
    keys: [key],
    seen: [now],
    last: now,
    ready: humans === undefined ? undefined : [false],
  }
}
export function updateRoom(r: Room, cmd: Command, now: number, random: Random) {
  const { op, code, hero, rev, index } = cmd
  let key = cmd.key
  const count = r.humans ?? 2
  if (r.g && op !== 'watch')
    valid(['poll', 'move', 'replace'].includes(op), 'Salon fermé')
  const absent = (j: number) => now - r.seen[j] > 15000
  const missing = () =>
    r.keys
      .map((_, j) => j)
      .filter((j) => absent(j) && !r.g?.substitutes?.includes(j))
  if (op === 'watch') {
    valid(r.g, 'Attends le début de la partie.')
    return { code, offline: !!missing().length, view: G.view(r.g, -1) }
  }
  if (op === 'join') {
    checkHero(hero)
    valid(!r.g && r.keys.length < count, 'Cette table est déjà complète')
    valid(
      !r.ids.includes(hero),
      'Ce monstre est déjà pris, choisis-en un autre',
    )
    valid(
      !r.bots?.includes(hero),
      'Ce personnage est réservé à un robot. Choisis-en un autre.',
    )
    key = random.token()
    r.keys.push(key)
    r.ids.push(hero)
    r.ready?.push(false)
  }
  const i = r.keys.indexOf(key)
  valid(i >= 0)
  if (op === 'leave' || op === 'release') {
    const seat = op === 'leave' ? i : index
    valid(
      !r.g &&
        seat > 0 &&
        (op === 'leave' || (i === 0 && missing().includes(seat))),
      'Place indisponible',
    )
    for (const list of [r.ids, r.keys, r.seen, r.ready]) list?.splice(seat, 1)
    if (op === 'leave') return { code, left: true }
  }
  if (op === 'ready') {
    valid(!r.g && r.ready, 'Salon fermé')
    r.ready[i] = !r.ready[i]
  }
  r.last = r.seen[i] = now
  if (!r.g) {
    valid(
      ['join', 'ready', 'poll', 'create', 'release'].includes(op),
      'La partie n’a pas commencé',
    )
    if (r.keys.length < count || r.ready?.some((x) => !x) || missing().length)
      return {
        code,
        key,
        waiting: true,
        bots: r.bots ?? [],
        n: r.n,
        hero: r.ids[0],
        seats: [...r.ids],
        ready: r.ready?.slice(),
        humans: count,
        me: i,
        absent: missing(),
      }
    r.ids = completeRoster(r.n, r.ids, r.bots ?? [], random.pick)
    r.g = G.create(r.ids, count, random.pick(2 ** 32))
    r.g.profiles = r.profiles ?? defaults
    r.next = now + 1800
  }
  const g = r.g
  // The original token always reclaims its seat. A substitute never receives that token.
  if (g.substitutes?.includes(i))
    g.substitutes = g.substitutes.filter((j) => j !== i)
  const leader = r.keys.findIndex((_, j) => !absent(j))
  if (op === 'replace') {
    valid(
      g.phase !== 'won' && i === leader && missing().includes(index),
      'Remplacement impossible',
    )
    ;(g.substitutes ??= []).push(index)
    r.next = now + 1800
  }
  const offline = missing().length > 0
  if (op === 'move') {
    valid(!offline, 'En attente de reconnexion')
    valid(
      rev === g.rev ||
        (g.phase === 'pact' &&
          g.pacts.some((x) => x != null) &&
          rev === g.rev - 1 &&
          G.choices(g, i).length),
      'La table a évolué, réessaie',
    )
    G.step(g, i, index)
    r.next = now + G.delay(g)
  } else if (!offline && now >= (r.next ?? 0)) {
    const actor = G.actor(g)
    if (actor >= count || g.substitutes?.includes(actor)) {
      G.bot(g)
      r.next = now + G.delay(g)
    }
  }
  const view = G.view(g, i)
  return {
    code,
    key,
    offline,
    view,
    absent: missing(),
    canReplace: leader === i,
    substitutes: g.substitutes ?? [],
  }
}

export function isRoom(value: unknown): value is Room {
  if (
    !record(value) ||
    !Number.isSafeInteger(value.last) ||
    typeof value.n !== 'number' ||
    ![3, 4, 5, 6].includes(value.n) ||
    (value.humans !== undefined &&
      (typeof value.humans !== 'number' ||
        !Number.isInteger(value.humans) ||
        value.humans < 1 ||
        value.humans > value.n)) ||
    (value.next !== undefined && !Number.isSafeInteger(value.next)) ||
    (value.saved !== undefined && !Number.isSafeInteger(value.saved)) ||
    !integers(value.ids) ||
    !integers(value.seen) ||
    !Array.isArray(value.keys) ||
    !value.keys.every((k) => typeof k === 'string') ||
    value.keys.length === 0 ||
    value.keys.length > (value.humans ?? 2) ||
    value.ids.length !== (value.g ? value.n : value.keys.length) ||
    new Set(value.ids).size !== value.ids.length ||
    value.ids.some((h) => h < 0 || h >= 6) ||
    value.keys.length !== value.seen.length
  )
    return false
  if (
    value.ready !== undefined &&
    (!Array.isArray(value.ready) ||
      value.ready.length !== value.keys.length ||
      !value.ready.every((b) => typeof b === 'boolean'))
  )
    return false
  // Après le lancement, ids contient aussi les héros réservés aux robots.
  try {
    const bots = value.bots === undefined ? [] : value.bots
    validateBots(value.n, value.ids[0], value.humans ?? 2, bots)
    if (value.ids.slice(0, value.keys.length).some((id) => bots.includes(id)))
      return false
    if (value.profiles !== undefined) checkProfiles(value.profiles)
  } catch {
    return false
  }
  const g = value.g
  return g === undefined || (gameState(g) && g.ps.length === value.n)
}
export function operation(op: unknown): op is Command['op'] {
  return (
    typeof op === 'string' &&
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
    ].includes(op)
  )
}
// Les champs absents ne sont pas utilisés par cette opération.
export function command(
  data: Record<string, unknown>,
  op: Command['op'],
): Command {
  const { code, key, profiles, bots, humans } = data
  const integer = (name: string) => {
    const v = data[name]
    valid(
      v === undefined || (typeof v === 'number' && Number.isSafeInteger(v)),
      'Requête invalide',
    )
    const mandatory =
      (name === 'n' && op === 'create') ||
      (name === 'hero' && (op === 'create' || op === 'join')) ||
      (name === 'index' && ['release', 'move', 'replace'].includes(op)) ||
      (name === 'rev' && op === 'move')
    valid(!mandatory || v !== undefined, 'Requête invalide')
    return v ?? 0
  }
  valid(
    (profiles === undefined || integers(profiles)) &&
      (bots === undefined || integers(bots)) &&
      (humans === undefined || typeof humans === 'number'),
    'Requête invalide',
  )
  return {
    op,
    code: typeof code === 'string' ? code : '',
    key: typeof key === 'string' ? key : '',
    hero: integer('hero'),
    n: integer('n'),
    index: integer('index'),
    rev: integer('rev'),
    humans,
    bots,
    profiles,
  }
}
