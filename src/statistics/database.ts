import type { Result } from './results.mts'

const store = 'parties'
function transaction<T>(
  mode: IDBTransactionMode,
  run: (s: IDBObjectStore) => IDBRequest<T>,
) {
  return new Promise<T>((resolve, reject) => {
    const request = indexedDB.open('brume18-statistiques', 1)
    request.onupgradeneeded = () => request.result.createObjectStore(store)
    request.onerror = () => reject(request.error)
    request.onsuccess = () => {
      const db = request.result
      try {
        const tx = db.transaction(store, mode)
        tx.onabort = () => reject(tx.error)
        const op = run(tx.objectStore(store))
        tx.oncomplete = () => resolve(op.result)
      } catch (error) {
        reject(error)
      } finally {
        db.close()
      }
    }
  })
}

// Les anciennes parties sans identifiant gardent leur clé [mode, début].
// Un marqueur null conserve seulement la clé de chaque bilan effacé.
export async function readResults(): Promise<Result[]> {
  const rows = await transaction('readonly', (s) =>
    s.getAll(IDBKeyRange.lowerBound([])),
  )
  return rows.filter(Boolean)
}
const eventName = 'brume-results'
function notify() {
  window.dispatchEvent(new Event(eventName))
  if (typeof BroadcastChannel !== 'undefined') {
    const channel = new BroadcastChannel(eventName)
    channel.postMessage(null)
    channel.close()
  }
}
export function subscribe(refresh: () => void) {
  const channel =
    typeof BroadcastChannel !== 'undefined'
      ? new BroadcastChannel(eventName)
      : null
  if (channel) channel.onmessage = refresh
  window.addEventListener(eventName, refresh)
  return () => {
    channel?.close()
    window.removeEventListener(eventName, refresh)
  }
}
export async function clearResults() {
  await transaction('readwrite', (s) => {
    s.delete('effacement')
    const scan = s.openCursor(IDBKeyRange.lowerBound([]))
    scan.onsuccess = () => {
      const cursor = scan.result
      if (!cursor) return
      if (cursor.value !== null) cursor.update(null)
      cursor.continue()
    }
    return scan
  })
  notify()
}
export async function writeResult(row: Result) {
  try {
    await insert(row)
  } finally {
    if (pending === row.id) trackReplay()
  }
}
async function insert(row: Result) {
  const key = [row.mode, row.id]
  const existing = await transaction('readwrite', (s) => {
    const check = s.get(key)
    check.onsuccess = () => {
      if (check.result === undefined) s.add(row, key)
    }
    return check
  })
  if (existing === undefined) notify()
}

// La chronique reçoit la vue provisoire avant l’ouverture des statistiques.
// L’état reste propre à cet onglet jusqu’à la fin de la transaction.
let pending: Result['id'] | undefined
export function trackReplay(id?: Result['id']) {
  if (id === pending) return
  pending = id
  window.dispatchEvent(new Event('brume-replay'))
}
export const waitingForReplay = () => pending !== undefined
export function subscribeReplay(refresh: () => void) {
  window.addEventListener('brume-replay', refresh)
  return () => window.removeEventListener('brume-replay', refresh)
}
