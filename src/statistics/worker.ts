import { next, type Report } from '../../engine/simulation.mts'
// Un lot à la fois pour interrompre une série entre deux comparaisons.
self.onmessage = ({ data: r }: MessageEvent<Report>) => {
  const start = performance.now()
  do {
    next(r)
  } while (r.attempts < r.config.runs && performance.now() - start < 100)
  self.postMessage(r)
}
