import { reportValue } from '../../engine/validation.mts'
import { useEffect, useRef, useState } from 'react'
import {
  blank,
  next,
  type Config,
  type Report,
} from '../../engine/simulation.mts'
import { load, save } from '../session/storage.ts'
const key = 'simulations-18'
export function useSimulations() {
  const [fallback, setFallback] = useState(false)
  const [error, warn] = useState('')
  const [history, remember] = useState(
    () =>
      load(
        key,
        (x): x is Report[] => Array.isArray(x) && x.every(reportValue),
      ) || [],
  )
  const [report, display] = useState<Report | undefined>(history[0])
  const [status, set] = useState<'running' | 'paused' | 'idle'>('idle')
  const current = useRef<Report | null>(null)
  function start(c: Config) {
    warn('')
    current.current = blank(c)
    display(structuredClone(current.current))
    set('running')
  }
  function finish() {
    const r = current.current
    if (!r) return
    current.current = null
    set('idle')
    r.stopped = r.attempts < r.config.runs
    display(r)
    if (r.attempts) {
      const list = [r, ...history].slice(0, 6)
      remember(list)
      if (!save(key, list))
        warn('Stockage local plein. Exporte ce bilan avant de fermer la page.')
    }
  }
  useEffect(() => {
    const r = current.current
    if (status !== 'running' || !r) return
    if (
      !fallback &&
      location.protocol.startsWith('http') &&
      typeof Worker !== 'undefined'
    ) {
      try {
        const worker = new Worker('./dist/lab.js')
        worker.onerror = () => {
          worker.terminate()
          setFallback(true)
        }
        worker.onmessage = ({ data }: MessageEvent<Report>) => {
          if (!current.current) return
          current.current = data
          display(data)
          if (data.attempts === data.config.runs) finish()
          else worker.postMessage(data)
        }
        worker.postMessage(r)
        return () => worker.terminate()
      } catch {
        setFallback(true)
        return
      }
    }
    let timer: number,
      last = 0
    function tick() {
      if (!r || current.current !== r) return
      const start = performance.now()
      do {
        next(r)
      } while (r.attempts < r.config.runs && performance.now() - start < 10)
      if (r.attempts === r.config.runs) {
        finish()
        return
      }
      if (start - last > 160) {
        display(structuredClone(r))
        last = start
      }
      timer = window.setTimeout(tick, 10)
    }
    timer = window.setTimeout(tick, 10)
    return () => clearTimeout(timer)
  }, [status, fallback])
  return {
    history,
    error,
    report,
    status,
    start,
    finish,
    display,
    toggle: () => {
      if (current.current) display(structuredClone(current.current))
      set(status === 'running' ? 'paused' : 'running')
    },
  }
}
