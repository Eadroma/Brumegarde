import {
  gameState,
  record,
  replay,
  integers,
  strings,
  visibleBoard,
} from '../../engine/validation.mts'
import { completeReplay, finalResult } from '../statistics/results.mts'
import { writeResult } from '../statistics/database.ts'
import { archive } from '../statistics/records.ts'
import { useEffect, useRef, useState } from 'react'
import * as Game from '../../engine/rules.mts'
import { load, save, stale, newSolo, type Config } from './storage.ts'

type Credentials = { code: string; key?: string }
type Reply = Credentials & {
  n?: number
  watchCode?: string
  frames?: number
  waiting?: boolean
  bots?: number[]
  humans?: number
  me?: number
  ready?: boolean[]
  seats?: number[]
  absent?: number[]
  substitutes?: number[]
  canReplace?: boolean
  left?: boolean
  urls?: string[]
  view?: Game.View
  offline?: boolean
  error?: string
}
type Command = import('../../engine/table.mts').Command['op']
function credentialsValue(x: unknown): x is Credentials {
  return (
    record(x) &&
    typeof x.code === 'string' &&
    (x.key === undefined || typeof x.key === 'string')
  )
}
function replyValue(x: unknown): x is Reply {
  return (
    record(x) &&
    (x.view === undefined || visibleBoard(x.view)) &&
    (x.frames === undefined || Number.isSafeInteger(x.frames)) &&
    ['seats', 'bots', 'absent', 'substitutes'].every(
      (k) => x[k] === undefined || integers(x[k]),
    ) &&
    (x.ready === undefined ||
      (Array.isArray(x.ready) &&
        x.ready.every((v) => typeof v === 'boolean'))) &&
    (x.urls === undefined || strings(x.urls)) &&
    credentialsValue(x)
  )
}
function reservationValue(x: unknown): x is Reservation {
  return (
    record(x) &&
    (x.op === 'create' || x.op === 'join') &&
    typeof x.requestId === 'string' &&
    typeof x.browser === 'string' &&
    typeof x.until === 'number' &&
    record(x.params) &&
    Object.values(x.params).every(
      (p) => typeof p === 'string' || typeof p === 'number' || integers(p),
    )
  )
}
const secure = location.protocol === 'https:'
export const network = location.protocol.startsWith('http')
// LAN seats are independent per tab. Keep the existing shared record for
// older clients and for reopening the last table after closing the tab.
const lanSeat = 'brume18-lan-seat'
function savedSeat(): Credentials | null {
  if (!secure && network) {
    try {
      const raw = sessionStorage.getItem(lanSeat)
      if (raw !== null) {
        const value: unknown = JSON.parse(raw)
        return credentialsValue(value) ? value : null
      }
    } catch {
      return null
    }
  }
  return load('session', credentialsValue)
}
function rememberSeat(seat: Credentials | null, previous?: Credentials | null) {
  if (!secure && network) {
    try {
      sessionStorage.setItem(lanSeat, JSON.stringify(seat))
    } catch {
      return false
    }
    if (!seat && load('session', credentialsValue)?.key !== previous?.key)
      return true
  }
  save('session', seat)
  return true
}
type Params = Record<string, string | number | number[]>
type Reservation = {
  op: 'create' | 'join'
  params: Params
  requestId: string
  browser: string
  until: number
}
const pendingKey = 'brume18-reservation'
class StorageError extends Error {}
// Serialize identity creation across tabs, including browsers without Web Locks.
// Keep the original localStorage identifier for existing users.
async function browserIdentity(): Promise<string> {
  const name = 'brume18-browser'
  const existing = localStorage.getItem(name)
  if (existing) return existing
  // Web Locks cannot guarantee that another tab sees the localStorage write.
  // Read and create the identity in one shared IndexedDB transaction.
  return new Promise((resolve, reject) => {
    const open = indexedDB.open(name, 1)
    open.onupgradeneeded = () => open.result.createObjectStore('identity')
    open.onerror = open.onblocked = () => reject(new StorageError())
    open.onsuccess = () => {
      const db = open.result
      const tx = db.transaction('identity', 'readwrite')
      const store = tx.objectStore('identity')
      const request = store.get('id')
      let id: string
      request.onsuccess = () => {
        id = request.result || localStorage.getItem(name) || crypto.randomUUID()
        store.put(id, 'id')
        localStorage.setItem(name, id)
      }
      tx.oncomplete = () => resolve(id)
      tx.onabort = () => reject(new StorageError())
      db.close()
    }
  })
}
function storage<T>(run: () => T): T {
  try {
    return run()
  } catch {
    throw new StorageError()
  }
}
const storageMessage =
  'Stockage du navigateur indisponible. Autorise le stockage de ce site ou utilise un autre navigateur. Le solo reste disponible.'
export function useTable() {
  const [view, setView] = useState<Game.View | null>(null)
  const [session, setSession] = useState<Reply | null>(null)
  const [speed, setSpeed] = useState(1),
    [paused, setPaused] = useState(false)
  const [error, setError] = useState(''),
    [busy, setBusy] = useState(false)
  const observing = useRef(false)
  const solo = useRef<Game.GameState | null>(null)
  const credentials = useRef<Credentials | null>(null)
  const controller = useRef<AbortController | null>(null)
  const poll = useRef<number | undefined>(undefined)
  useEffect(() => {
    if (!view || !completeReplay(view)) return
    if (!save('replay', view.timeline))
      setError(
        'Stockage local plein. La relecture reste disponible sur cet écran.',
      )
    const row = finalResult(view, solo.current ? 'Solo' : 'Réseau')
    if (row)
      void writeResult(row).catch(() =>
        setError('Statistiques non enregistrées. Stockage local indisponible.'),
      )
    if (!archive(view))
      setError('Carnet non enregistré. Vérifie le stockage local.')
  }, [view])
  function cancel() {
    clearTimeout(poll.current)
    controller.current?.abort()
    controller.current = null
  }
  useEffect(() => {
    if (secure)
      try {
        const data = sessionStorage.getItem(pendingKey)
        if (data) {
          const r: unknown = JSON.parse(data)
          if (reservationValue(r) && r.until > Date.now())
            void send(r.op, r.params, r.requestId, 0, r)
          else {
            sessionStorage.removeItem(pendingKey)
            setError(
              'Réservation expirée. Retrouve ta table ou demande à l’hôte de libérer ta place.',
            )
          }
        }
      } catch {
        setError(storageMessage)
      }
    return cancel
  }, [])
  function home() {
    cancel()
    setBusy(false)
    observing.current = false
    solo.current = null
    credentials.current = null
    setSession(null)
    setView(null)
    setPaused(false)
    setError('')
  }
  function publish(g: Game.GameState) {
    solo.current = g
    if (!observing.current && !save('solo', g))
      setError('Sauvegarde locale indisponible.')
    // Isoler la vue des mutations du moteur entre deux rendus.
    setView(structuredClone(Game.view(g, observing.current ? -1 : 0)))
  }
  function start(hero: number, n: number, c: Config, bots: number[] = []) {
    try {
      const g = newSolo(hero, n, c, false, bots)
      home()
      save('config', c)
      publish(g)
    } catch (e) {
      setError(String(e))
    }
  }
  function watch(n: number, c: Config) {
    try {
      const g = newSolo(0, n, c, true)
      home()
      observing.current = true
      Game.observe(g)
      publish(g)
    } catch (e) {
      setError(String(e))
    }
  }
  function resume() {
    const g = load('solo', gameState)
    if (g) {
      home()
      publish(g)
    }
  }
  function advance(g: Game.GameState, index?: number) {
    if (solo.current !== g || g.rev !== view?.rev) return
    if (!observing.current && stale(g)) {
      home()
      setError(
        'La sauvegarde a changé dans un autre onglet. Reprends la partie.',
      )
      return
    }
    if (index == null) Game.bot(g)
    else Game.step(g, 0, index)
    publish(g)
  }
  useEffect(() => {
    const g = solo.current
    if (
      !g ||
      !view ||
      view.actor < (observing.current ? 0 : 1) ||
      paused ||
      view.options.length
    )
      return
    const id = setTimeout(() => advance(g), Game.delay(g) / speed)
    return () => clearTimeout(id)
  }, [view, speed, paused])
  async function send(
    op: Command,
    params: Params = {},
    requestId: string | undefined = secure ? crypto.randomUUID() : undefined,
    attempt = 0,
    reservation?: Reservation,
  ) {
    cancel()
    const c = new AbortController()
    controller.current = c
    const id = setTimeout(() => c.abort(), 7500)
    if (op !== 'poll' && !(op === 'watch' && credentials.current)) setBusy(true)
    let retry = true
    let repeat = false
    try {
      if (
        secure &&
        requestId &&
        (op === 'create' || op === 'join') &&
        !reservation
      ) {
        const browser = await browserIdentity().catch(() => {
          throw new StorageError()
        })
        const preparation = await fetch('/table', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ op: 'prepare', requestId }),
          signal: c.signal,
        })
        const proof: unknown = await preparation.json()
        if (!preparation.ok || !record(proof) || proof.prepared !== true)
          throw Error()
        if (controller.current !== c) return
        reservation = {
          op,
          params,
          browser,
          requestId,
          until: Date.now() + 590000,
        }
        storage(() =>
          sessionStorage.setItem(pendingKey, JSON.stringify(reservation)),
        )
      }
      const response = await fetch('/table', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          op,
          ...credentials.current,
          ...params,
          requestId,
          browser: reservation?.browser,
        }),
        signal: c.signal,
      })
      if (response.status >= 500) throw Error()
      const payload: unknown = await response.json()
      let result: Reply
      if (record(payload) && typeof payload.error === 'string')
        result = { code: '', error: payload.error }
      else if (replyValue(payload)) result = payload
      else throw Error('Réponse de table invalide')
      if (controller.current !== c) return
      if (reservation && (response.ok || response.status === 400)) {
        if (response.ok && result.code) save('session', { code: result.code })
        storage(() => sessionStorage.removeItem(pendingKey))
      }
      if (result.error) {
        if (op === 'poll' && result.error.includes('introuvable')) {
          rememberSeat(null, credentials.current)
          home()
        }
        setError(result.error)
        return
      }
      if (result.left) {
        rememberSeat(null, credentials.current)
        home()
        return
      }
      const { key, code } = result
      if (result.frames && result.view?.phase === 'won') {
        clearTimeout(id)
        // Show the winner immediately, even if loading the full replay fails.
        setView({ ...result.view, timeline: undefined })
        setBusy(false)
        const frames: NonNullable<Game.View['timeline']> = []
        while (frames.length < result.frames) {
          const page = await fetch('/table', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              op: 'history',
              code,
              offset: frames.length,
            }),
            signal: AbortSignal.any([c.signal, AbortSignal.timeout(7500)]),
          })
          const part: unknown = await page.json()
          if (
            !page.ok ||
            !record(part) ||
            !replay(part.frames) ||
            !part.frames.length ||
            part.frames.length > 60 ||
            part.frames.length + frames.length > result.frames
          )
            throw Error()
          frames.push(...part.frames)
        }
        if (controller.current !== c) return
        result.view = { ...result.view, timeline: frames }
      }
      credentials.current = { key, code }
      const remembered =
        op === 'poll' || op === 'watch' || rememberSeat({ key, code })
      if (!remembered)
        setError(
          'Autorise le stockage de cet onglet pour retrouver ta place après actualisation.',
        )
      else if (op !== 'poll' || secure || savedSeat()?.key === key) setError('')
      const { view: nextView, ...status } = result
      setSession((prev) =>
        JSON.stringify(prev) === JSON.stringify(status) ? prev : status,
      )
      if (nextView)
        setView((old) =>
          old?.rev === nextView.rev &&
          old.matchId === nextView.matchId &&
          old.started === nextView.started &&
          old.timeline?.length === nextView.timeline?.length &&
          old.ps.every((p, i) => p.bot === nextView.ps[i].bot)
            ? old
            : nextView,
        )
      retry = result.view?.phase !== 'won'
    } catch (error) {
      if (error instanceof StorageError) {
        if (controller.current === c) setError(storageMessage)
        return
      }
      repeat = secure && !['poll', 'watch'].includes(op) && attempt < 2
      if (controller.current === c)
        setError(
          reservation && !repeat
            ? 'Réponse manquante. Recharge cet onglet sous dix minutes pour reprendre la réservation.'
            : 'Serveur inaccessible. Vérifie la connexion à la table.',
        )
    } finally {
      clearTimeout(id)
      if (controller.current === c) {
        setBusy(repeat)
        controller.current = null
        if (repeat)
          poll.current = window.setTimeout(
            () => send(op, params, requestId, attempt + 1, reservation),
            1000 * (attempt + 1),
          )
        else if (credentials.current && retry)
          poll.current = window.setTimeout(
            () => send(op === 'watch' ? 'watch' : 'poll'),
            secure ? (document.hidden ? 4000 : 1200) : 480,
          )
      }
    }
  }
  function restore() {
    const seat = savedSeat()
    if (!seat) return
    if (!secure) rememberSeat(seat)
    credentials.current = seat
    void send('poll')
  }
  function choose(index: number) {
    if (!view || paused || session?.offline || busy) return
    if (
      view.options[index].kind === 'retire' &&
      !confirm('Défausser définitivement cet équipement ?')
    )
      return
    if (solo.current) advance(solo.current, index)
    else void send('move', { index, rev: view.rev })
  }
  return {
    view,
    session,
    speed,
    setSpeed,
    paused,
    setPaused,
    error,
    setError,
    busy,
    home,
    start,
    watch,
    resume,
    send,
    canRestore: !view && !session && !!savedSeat(),
    restore,
    choose,
    isSolo: !!solo.current,
    seed: solo.current?.initial,
  }
}
export type Table = ReturnType<typeof useTable>
