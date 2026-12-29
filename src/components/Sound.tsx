import { integers } from '../../engine/validation.mts'
import { landscapes } from './landscapes.ts'
import { useEffect, useRef, useState } from 'react'
import { Volume2, VolumeX } from 'lucide-react'
import type { View } from '../../engine/rules.mts'
import { load, save } from '../session/storage.ts'

const chords = [
  [146.83, 220, 293.66, 349.23, 440, 523.25],
  [130.81, 196, 261.63, 329.63, 392, 493.88],
  [116.54, 174.61, 233.08, 293.66, 349.23, 440],
  [110, 164.81, 220, 277.18, 329.63, 392],
]
class Orchestra {
  context = new AudioContext()
  bus() {
    const node = this.context.createGain()
    node.connect(this.context.destination)
    return node
  }
  music = this.bus()
  effects = this.bus()
  ambience = this.bus()
  note(
    bus: GainNode,
    hz: number,
    delay: number,
    len: number,
    level: number,
    type: OscillatorType = 'sine',
  ) {
    const ctx = this.context,
      osc = ctx.createOscillator(),
      env = ctx.createGain(),
      t = ctx.currentTime + delay
    osc.type = type
    osc.frequency.value = hz
    env.gain.setValueAtTime(0.0001, t)
    env.gain.exponentialRampToValueAtTime(level, t + Math.min(0.04, len / 3))
    env.gain.exponentialRampToValueAtTime(0.0001, t + len)
    osc.connect(env).connect(bus)
    osc.start(t)
    osc.stop(t + len + 0.01)
  }
  phrase(i: number) {
    const chord = chords[i % 4]
    this.note(this.music, chord[0], 0, 5, 0.25)
    const pattern = i % 2 ? [2, 3, 4, 3, 5, 4, 3, 1] : [1, 2, 4, 3, 5, 3, 4, 2]
    pattern.forEach((pitch, j) =>
      this.note(this.music, chord[pitch], j * 0.6, 2.1, 0.15, 'triangle'),
    )
  }
  sound(v: View, speed: number) {
    const m = v.move
    if (
      m?.kind === 'roll' ||
      m?.kind === 'reroll' ||
      m?.die != null ||
      m?.card === 40
    ) {
      // Deux impacts sur le feutre, puis les derniers rebonds.
      const dice = m.kind === 'roll' ? v.team.length * 2 : m.card === 40 ? 2 : 1
      for (let die = 0; die < dice; die++) {
        for (const [delay, gain] of [
          [0.4, 0.21],
          [0.64, 0.12],
          [0.76, 0.06],
        ]) {
          const at = (delay + [0, 0.064, 0.045, 0.095][die]) / speed
          this.note(this.effects, 142 + die * 25, at, 0.069, gain, 'triangle')
          this.note(this.effects, 630 + die * 47, at, 0.027, gain * 0.45)
        }
      }
      return
    }
    const notes =
      v.winner != null
        ? [293, 370, 440, 587, 740, 880]
        : m?.pacts
          ? [330, 494, 660]
          : m?.ultimate != null
            ? [196, 294, 392, 587]
            : m?.kind === 'work' || m?.kind === 'buy'
              ? [880, 1320]
              : m?.kind === 'card'
                ? [240, 120]
                : [390]
    notes.forEach((hz, i) =>
      this.note(
        this.effects,
        hz,
        (i * 0.11 + (m?.pacts?.length ? 0.84 : 0)) / speed,
        notes.length > 1 ? 0.4 : 0.13,
        0.18,
        'triangle',
      ),
    )
  }
}
export function Sound({
  view,
  speed = 1,
}: {
  view: View | null
  speed?: number
}) {
  const audio = useRef<Orchestra | null>(null)
  const [enabled, set] = useState(false),
    [vol, change] = useState(() => {
      const [music = 20, effects = 45, ambience = 33] =
        load('volume', integers) ?? []
      return [music, effects, ambience]
    })
  const [unavailable, fail] = useState(false)
  async function toggle() {
    try {
      const a = (audio.current ??= new Orchestra())
      if (enabled) {
        audio.current = null
        await a.context.close()
      } else await a.context.resume()
      set(!enabled)
    } catch {
      fail(true)
    }
  }
  useEffect(
    () => () => {
      void audio.current?.context.close()
    },
    [],
  )
  useEffect(() => {
    save('volume', vol)
    if (audio.current) {
      audio.current.music.gain.value = vol[0] / 100
      audio.current.effects.gain.value = vol[1] / 100
      audio.current.ambience.gain.value = vol[2] / 100
    }
  }, [vol, enabled])
  useEffect(() => {
    if (!enabled) return
    let i = 0
    const play = () => audio.current?.phrase(i++)
    play()
    const id = setInterval(play, 4800)
    return () => clearInterval(id)
  }, [enabled])
  const land = view?.c?.t
  useEffect(() => {
    const a = audio.current
    if (!enabled || land == null || !a) return
    const scene = a.context.createGain()
    scene.connect(a.ambience)
    const play = () =>
      landscapes[land].voices.forEach((voice) => a.note(scene, ...voice))
    play()
    const timer = setInterval(play, 4800)
    return () => {
      clearInterval(timer)
      if (a.context.state === 'closed') return
      scene.gain.setValueAtTime(1, a.context.currentTime)
      scene.gain.exponentialRampToValueAtTime(
        0.0001,
        a.context.currentTime + 0.18,
      )
      setTimeout(() => scene.disconnect(), 230)
    }
  }, [enabled, land])
  useEffect(() => {
    if (view && audio.current?.context.state === 'running')
      audio.current.sound(view, speed)
  }, [view])
  return (
    <details className="sound">
      <summary>
        {enabled ? <Volume2 size={16} /> : <VolumeX size={16} />} Son
      </summary>
      <section className="box">
        <button className="fill" onClick={toggle}>
          {enabled ? 'Couper le son' : 'Activer le son'}
        </button>
        {unavailable && <p>Audio indisponible sur ce navigateur.</p>}
        {land != null && <small>{landscapes[land].name}</small>}
        {['Musique', 'Effets', 'Ambiance'].map((name, i) => (
          <label key={name}>
            {name} · {vol[i]} %
            <input
              type="range"
              min={0}
              max={100}
              value={vol[i]}
              onChange={(e) =>
                change(vol.map((n, j) => (j === i ? +e.target.value : n)))
              }
            />
          </label>
        ))}
      </section>
    </details>
  )
}
